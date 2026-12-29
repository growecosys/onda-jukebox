// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @notice One shared FIFO queue. Track keys are resolved by the external player.
contract Jukebox is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Entry {
        bytes32 track;
        address requester;
        uint256 previous;
        uint256 next;
    }
    struct Playlist {
        address creator;
        string name;
        bytes32[] tracks;
    }

    IERC20 public immutable token;
    address public immutable treasury;
    uint256 public immutable songFee;
    uint256 public immutable playlistFee;
    uint256 public immutable removalFee;
    uint256 public constant MAX_TRACKS = 20;
    address public player;
    bool public paused;
    uint256 public head;
    uint256 public tail;
    uint256 public nowPlaying;
    uint256 public pending;
    uint256 public lastEntry;
    uint256 public lastPlaylist;
    mapping(uint256 => Entry) public entries;
    mapping(uint256 => Playlist) private lists;

    error InvalidInput();
    error Unavailable();
    error WrongPlayer();
    error InexactPayment();

    event PlayerChanged(address indexed player);
    event PauseChanged(bool paused);
    event Paid(address indexed payer, uint256 amount);
    event PlaylistCreated(uint256 indexed id, address indexed creator, string name);
    event PlaylistQueued(uint256 indexed id, uint256 firstEntry, uint256 lastEntry);
    event Queued(uint256 indexed id, bytes32 indexed track, address indexed requester);
    event Removed(uint256 indexed id, address indexed by);
    event Started(uint256 indexed id);
    event Finished(uint256 indexed id, bool played);

    constructor(IERC20 asset, address receiver, address operator,
        uint256 perSong, uint256 perPlaylist, uint256 perRemoval) Ownable(msg.sender) {
        if (address(asset).code.length == 0 || receiver == address(0) ||
            receiver == address(this) || perSong == 0 || perPlaylist == 0 ||
            perRemoval == 0 || perSong > (type(uint256).max - perPlaylist) / MAX_TRACKS)
            revert InvalidInput();
        token = asset;
        treasury = receiver;
        songFee = perSong;
        playlistFee = perPlaylist;
        removalFee = perRemoval;
        setPlayer(operator);
    }

    function setPlayer(address operator) public onlyOwner {
        if (operator == address(0)) revert InvalidInput();
        player = operator;
        emit PlayerChanged(operator);
    }

    /// @dev Pausing stops purchases, while the player can drain paid requests.
    function setPaused(bool value) external onlyOwner {
        paused = value;
        emit PauseChanged(value);
    }

    function addSong(bytes32 track) external nonReentrant returns (uint256) {
        _append(track);
        _pay(songFee);
        return lastEntry;
    }

    /// @notice Save an immutable public list and optionally enqueue it atomically.
    function createPlaylist(string calldata name, bytes32[] calldata tracks, bool enqueue)
        external nonReentrant returns (uint256 id) {
        if (bytes(name).length == 0 || bytes(name).length > 80 ||
            tracks.length == 0 || tracks.length > MAX_TRACKS) revert InvalidInput();
        id = ++lastPlaylist;
        Playlist storage list = lists[id];
        list.creator = msg.sender;
        list.name = name;
        for (uint256 i; i < tracks.length; ++i) {
            if (tracks[i] == bytes32(0)) revert InvalidInput();
            list.tracks.push(tracks[i]);
        }
        emit PlaylistCreated(id, msg.sender, name);
        if (enqueue) _enqueue(id);
        _pay(playlistFee + (enqueue ? tracks.length * songFee : 0));
    }

    function getPlaylist(uint256 id) external view returns (Playlist memory) {
        if (lists[id].creator == address(0)) revert InvalidInput();
        return lists[id];
    }

    function queuePlaylist(uint256 id) external nonReentrant {
        _enqueue(id);
        _pay(lists[id].tracks.length * songFee);
    }

    function _enqueue(uint256 id) private {
        bytes32[] storage tracks = lists[id].tracks;
        if (tracks.length == 0) revert InvalidInput();
        uint256 first = lastEntry + 1;
        for (uint256 i; i < tracks.length; ++i) _append(tracks[i]);
        emit PlaylistQueued(id, first, lastEntry);
    }

    function _append(bytes32 track) private {
        if (track == bytes32(0)) revert InvalidInput();
        uint256 id = ++lastEntry;
        entries[id] = Entry(track, msg.sender, tail, 0);
        if (tail == 0) head = id;
        else entries[tail].next = id;
        tail = id;
        ++pending;
        emit Queued(id, track, msg.sender);
    }

    function removeSong(uint256 id) external nonReentrant {
        if (entries[id].requester == address(0) || id == nowPlaying) revert Unavailable();
        _unlink(id);
        delete entries[id];
        _pay(removalFee);
        emit Removed(id, msg.sender);
    }

    function _unlink(uint256 id) private {
        Entry storage item = entries[id];
        uint256 a = item.previous;
        uint256 b = item.next;
        if (a == 0) head = b;
        else entries[a].next = b;
        if (b == 0) tail = a;
        else entries[b].previous = a;
        item.previous = 0;
        item.next = 0;
        --pending;
    }

    /// @notice Expected IDs prevent stale player commands affecting a different song.
    function start(uint256 id) external nonReentrant {
        if (msg.sender != player) revert WrongPlayer();
        if (id == 0 || head != id || nowPlaying != 0) revert Unavailable();
        _unlink(id);
        nowPlaying = id;
        emit Started(id);
    }

    function finish(uint256 id, bool played) external nonReentrant {
        if (msg.sender != player) revert WrongPlayer();
        if (id == 0 || nowPlaying != id) revert Unavailable();
        nowPlaying = 0;
        delete entries[id];
        emit Finished(id, played);
    }

    function _pay(uint256 amount) private {
        if (paused || msg.sender == treasury) revert Unavailable();
        uint256 beforeBalance = token.balanceOf(treasury);
        token.safeTransferFrom(msg.sender, treasury, amount);
        if (token.balanceOf(treasury) != beforeBalance + amount) revert InexactPayment();
        emit Paid(msg.sender, amount);
    }
}

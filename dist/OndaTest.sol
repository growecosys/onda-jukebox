// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
/// @notice Valueless Sepolia test credits. Anyone can mint. Never use in production.
contract OndaTest is ERC20 {
    address public immutable collector;
    constructor() ERC20("Onda Test","ONDA") {
        require(block.chainid == 11155111);
        collector = msg.sender;
        _mint(msg.sender,1000 ether);
    }
    function faucet() external { _mint(msg.sender,100 ether); }
    function collect() external {
        require(msg.sender == collector);
        _transfer(address(this),collector,balanceOf(address(this)));
    }
}

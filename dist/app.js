import {BrowserProvider,Contract,ContractFactory,parseUnits,formatUnits,encodeBytes32String,decodeBytes32String,getAddress,ZeroAddress,ZeroHash,solidityPackedKeccak256,AbiCoder} from './ethers.min.js'
const $=id=>document.getElementById(id), esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),short=x=>x.slice(0,6)+'…'+x.slice(-4)
const icons={wallet:'M20 8V5H3v15h18V8H3m18 4h-6v4h6',plus:'M12 4v16M4 12h16',play:'M7 4v16l13-8Z',skip:'M5 5v14l11-7Z M19 5v14',refresh:'M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 16-1M20 15a8.5 8.5 0 0 1-16 1',music:'M3 5h13M3 10h9M3 15h5M17 18V7l5 1M17 18a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0'}
function icon(i){return '<svg width="20" height="20" viewBox="0 0 24 24" fill="'+(['play','skip'].includes(i)?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="'+icons[i]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
const songs=[['0DiWol3AO6WpXZgp0goxAV','One More Time','Daft Punk'],['0VjIjW4GlUZAMYd2vXMi3b','Blinding Lights','The Weeknd'],['6JV2JOEocMgcZxYSZelKcc',"CAN’T STOP THE FEELING!",'Justin Timberlake'],['2tpWsVSb9UEmDRxAl1zhX1','Counting Stars','OneRepublic'],['4u7EnebtmKWzUH433cf5Qv','Bohemian Rhapsody','Queen'],['32OlwWuMpZ6b0aN2RZOeMS','Uptown Funk','Mark Ronson ft. Bruno Mars'],['62PaSfnXSMyLshYJrlTuL3','Hello','Adele'],['698ItKASDavgwZ3WjaWjtz','Faded','Alan Walker']]

const palettes=[['#9b89fc','#262364','#ffb8dc'],['#ff633a','#48202e','#ffda69'],['#a9dacf','#13625c','#fcf0a6'],['#ed98c5','#762c66','#fc512c']]
function art(n){
let [a,b,c]=palettes[n%4],repeat=(k,f)=>Array.from({length:k},(_,i)=>f(i)).join('')
return '<svg viewBox="0 0 300 155" preserveAspectRatio="xMidYMid slice"><rect width="300" height="155" fill="'+a+'"/><g fill="'+b+'">'+[
repeat(16,i=>'<ellipse cx="150" cy="78" rx="117" ry="'+(10+i*1.4)+'" transform="rotate('+i*11+' 150 78)" stroke="'+b+'" stroke-width="3" fill="none"/>')+'<circle cx="150" cy="78" r="28" fill="'+c+'"/>',
'<circle fill="'+c+'" cx="150" cy="70" r="51"/>'+repeat(12,i=>'<path d="M0 '+(10+i*12)+' Q150 '+(180+i*3)+' 300 '+(20+i*12)+'" stroke="'+b+'" stroke-width="7" fill="none"/>'),
repeat(14,i=>'<ellipse cx="150" cy="26" rx="17" ry="54" transform="rotate('+i*360/14+' 150 78)"/>')+'<circle fill="'+c+'" cx="150" cy="78" r="33"/>',
repeat(15,i=>'<path d="M'+(i*27-115)+' 0q100 40 60 77t60 78" stroke="'+b+'" stroke-width="14" fill="none"/>')+'<path d="M150 8Q150 78 226 78Q150 78 150 148Q150 78 74 78Q150 78 150 8" fill="'+c+'"/>'][n%4]+'</g></svg>'
}
let page=0
function cards(){$('cards').innerHTML=songs.slice(page,page+4).map(([id,t,a],i)=>`<button class="card" data-add="${id}"><div class="art">${art(i+page/4)}<b>+</b></div><h3>${esc(t)}</h3><div class="sub">${a}</div></button>`).join('')}
$('prev').onclick=$('next').onclick=()=>{page=4-page;cards()};cards()
const net=await fetch("./network.json").then(r=>r.json())
const [J,T]=await Promise.all(['Jukebox','OndaTest'].map(n=>fetch('./'+n+'.json').then(r=>r.json())))
let signer,provider,raw,account,box,token,unit='ONDA',dec=18,fees=['1','2','3'].map(v=>parseUnits(v,18)),player,treasury,owner,paused=false,busy=false,timer,refreshing=false
const local=JSON.parse(localStorage.ondaSpotifyLocal||'{"queue":[],"lists":[],"now":null,"seq":0}')
let queue=local.queue,now=local.now,lists=local.lists,total=queue.length,balance=0n,listCount=0
const fmt=x=>formatUnits(x,dec).replace(/\.0$/,'')+' '+unit,fee=i=>esc(fmt(fees[i])),action=(id,t,c='outline')=>`<button id="${id}" class="${c}">${esc(t)}</button>`
function modal(title,html){$('caption').textContent=title;$('body').innerHTML=html;$('message').textContent='';$('dialog').showModal()}
function notice(t){if($('dialog').open)$('message').textContent=t;else{clearTimeout(timer);$('toast').textContent=t;timer=setTimeout(()=>$('toast').textContent='',6500)}}
const error=e=>notice(e.code==='ACTION_REJECTED'||e.code===4001?'Solicitação cancelada na carteira.':(e.shortMessage||e.message||String(e)).slice(0,240))
$('close').onclick=()=>{if(!busy)$('dialog').close()}
$('dialog').oncancel=e=>{if(busy)e.preventDefault()}
async function work(fn){if(busy)return;busy=true;try{await fn()}catch(e){error(e)}finally{busy=false}}
function on(id,fn){$(id).onclick=()=>work(fn)}
function check(v,msg){if(!v)throw Error(msg);return v}
const valid=id=>/^[A-Za-z0-9]{22}$/.test(id)
function spotify(s){
 s=s.trim()
 if(s.startsWith('spotify:track:'))s=s.slice(14)
 if(valid(s))return s
 try{const u=new URL(s),m=u.pathname.match(/^\/(?:intl-[a-zA-Z-]+\/|embed\/)?track\/([a-zA-Z0-9]{22})\/?$/)
 if(u.protocol==='https:'&&u.hostname==='open.spotify.com'&&m)return m[1]}catch{}
 throw Error('Cole o link de uma música em open.spotify.com/track/… ou uma URI spotify:track:.')
}
const encode=id=>encodeBytes32String('sp:'+id)
function decode(key){try{let s=decodeBytes32String(key);if(s.startsWith('sp:')&&valid(s.slice(3)))return s.slice(3)}catch{}return ''}
const title=id=>songs.find(s=>s[0]===id)?.[1]||(id?'Spotify · '+short(id):'Formato antigo ou incompatível')
let media=''
function watch(id){
 if(media===id)return
 media=id;$('video').replaceChildren();$('cover').hidden=!!id
 if(!id)return
 const frame=document.createElement('iframe')
 frame.title='Spotify';frame.setAttribute('allow','autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture')
 frame.src='https://open.spotify.com/embed/track/'+id+'?utm_source=generator&theme=0'
 $('video').append(frame)
}
function render(){
$('count').textContent=total;$('mode').textContent=box?(paused?'Pausada':'Sepolia · '+short(box.target)):'Modo local'
$('wallet').lastChild.textContent=account?short(account):'Conectar carteira'
$('prices').innerHTML=`<span>Adicionar <b>${fee(0)}</b></span><span>Retirar <b>${fee(2)}</b></span>`
$('details').textContent=box?'Saldo de teste · '+fmt(balance)+' · '+(player===account?'Operador':'Participante'):'Modo local · Sem cobranças ou transações'
$('deploy').textContent=box?'Ver contratos':'Configurar Sepolia'
$('queue').innerHTML='<div class="scroll">'+(queue.length?queue.map((q,i)=>`<div class="row item"><span class="sub">${i+1}</span><div class="info"><h3>${esc(title(q.id))}</h3><div class="sub">${q.by?short(q.by):'Local'}</div></div><button data-remove="${q.n}" aria-label="Retirar faixa ${i+1}">×</button></div>`).join('')+(total>queue.length?'<p>Mostrando as primeiras 30 faixas.</p>':''):`<div class="empty"><span>${icon('music')}</span><h3>A fila está vazia</h3><p>Cole um link do Spotify ou escolha uma música da seleção da casa.</p></div>`)+'</div>'
$('title').textContent=now?title(now.id):queue.length?'Tocar '+title(queue[0].id):'Nenhuma música tocando'
$('status').textContent=now?'NO SPOTIFY':queue.length?'A SEGUIR':'AGUARDANDO'
$('end').style.visibility=now?'visible':'hidden';watch(now?.id||'')
$('play').hidden=!!now
$('external').hidden=!now?.id
if(now?.id)$('external').href='https://open.spotify.com/track/'+now.id
$('mode').textContent=box?(paused?'Pausada':'Sepolia · '+short(box.target)):account?'Vincular sala':'Modo local'
}
function save(){Object.assign(local,{queue,now,lists});localStorage.ondaSpotifyLocal=JSON.stringify(local);total=queue.length;render()}
render()
const wallets=new Map()
function discover(){
 window.dispatchEvent(new Event('eip6963:requestProvider'))
 for(const w of window.ethereum?.providers||[window.ethereum]){
 if(!w?.request||wallets.has(w))continue
 wallets.set(w,w.isRabby?'Rabby':w.isCoinbaseWallet?'Coinbase Wallet':w.isMetaMask?'MetaMask':'Carteira do navegador')
 }}
window.addEventListener('eip6963:announceProvider',e=>{
 const w=e.detail?.provider;if(w?.request)wallets.set(w,e.detail.info?.name||'Carteira')
})
discover()
async function network(){
 check(BigInt(await raw.request({method:'eth_chainId'}))===11155111n,'Selecione Ethereum Sepolia na carteira.')
 check((await raw.request({method:'eth_accounts'}))[0]?.toLowerCase()===account.toLowerCase(),'A conta mudou. Reconecte a carteira.')
}
function timeout(p){let handle;return Promise.race([p,new Promise((_,reject)=>handle=setTimeout(()=>reject(Error('Sem resposta. Abra a carteira, verifique as solicitações pendentes e tente novamente.')),45000))]).finally(()=>clearTimeout(handle))}
async function connect(w){
 notice('Confirme a conexão na carteira.')
 const req=(method,params=[])=>timeout(w.request({method,params}))
 try{
 const addresses=await req('eth_requestAccounts')
 check(addresses?.length,'Desbloqueie a carteira e escolha uma conta.')
 if(BigInt(await req('eth_chainId'))!==11155111n){
 notice('Autorize a troca para Sepolia.')
 try{await req('wallet_switchEthereumChain',[{chainId:'0xaa36a7'}])}catch(e){if(e.code===4001)throw e;throw Error('Ative as redes de teste na carteira, selecione Ethereum Sepolia e tente de novo.')}}
 raw=w;provider=new BrowserProvider(w,undefined,{cacheTimeout:-1})
 signer=await timeout(provider.getSigner(addresses[0]));account=signer.address
 await network()
 }catch(e){account=null;if(e.code===-32002)throw Error('Já há uma solicitação pendente. Abra a carteira para confirmar.');throw e}
 w.on?.('accountsChanged',xs=>{if(xs[0]?.toLowerCase()!==account.toLowerCase())location.reload()})
 w.on?.('chainChanged',id=>{if(BigInt(id)!==11155111n)location.reload()})
 render()
 const requested=new URLSearchParams(location.search).get('box'),last=localStorage.ondaBox
 if(requested&&requested!==last){setup();$('existing').value=requested;notice('Confira o endereço e selecione Vincular sala.');return}
 if(last){try{await attach(last)}catch(e){setup();error(e);return}}
 setup()
}
function choose(){
 if(account)return setup()
 discover()
 const choices=[...wallets.entries()]
 const target='https://link.metamask.io/dapp/'+location.host+location.pathname+(location.search?'?'+new URLSearchParams(location.search).toString():'')
 modal('Conectar carteira',choices.map(([,name],i)=>action('w'+i,name,'lime')).join('')+
 (choices.length?'':'<p>Nenhuma carteira detectada. No celular, abra o site pelo navegador da carteira.</p>')+
 '<a class="link '+(choices.length?'':'lime')+'" href="'+esc(target)+'">Abrir no MetaMask</a>'+
 action('copy','Copiar link para outra carteira')+action('retry','Buscar carteiras')+
 '<p class="sub">Ethereum Sepolia · Conectar é grátis. O site privado exige a mesma conta do ChatGPT.</p>')
 $('copy').onclick=()=>copy(location.href);$('retry').onclick=choose
 choices.forEach(([w],i)=>on('w'+i,()=>connect(w)))
}
async function copy(t){try{await navigator.clipboard.writeText(t);notice('Copiado.')}catch{notice(t)}}
function address(s){let a=getAddress(s.trim());check(a!==ZeroAddress,'Endereço zero inválido.');return a}
async function tokenInfo(a){let t=new Contract(a,T.abi,signer);let [d,s]=await Promise.all([t.decimals(),t.symbol()]);return {t,d:Number(d),s}}
async function attach(addr){
await network();let j=new Contract(address(addr),J.abi,signer)
let [a,f,p,r,tr,op,o]=await Promise.all([j.token(),j.songFee(),j.playlistFee(),j.removalFee(),j.treasury(),j.player(),j.owner()])
await verify(j.target,'Jukebox')
await verify(a,'OndaTest')
let {t,d,s}=await tokenInfo(a);localStorage.ondaToken=a
box=j;token=t;dec=d;unit=s;fees=[f,p,r];treasury=tr;player=op;owner=o
localStorage.ondaBox=j.target;history.replaceState(null,'','?box='+j.target);queue=[];lists=[];now=null;total=0;render();await sync()
}
async function sync(){
if(!box)return render()
if(refreshing)return
refreshing=true
try{
const j=box;let blockTag=await provider.getBlockNumber(),opt={blockTag}
let [h,n,num,bal,stop,op,cnt]=await Promise.all([j.head(opt),j.nowPlaying(opt),j.pending(opt),token.balanceOf(account,opt),j.paused(opt),j.player(opt),j.lastPlaylist(opt)])
async function entry(n){let q=await j.entries(n,opt);return {n:String(n),by:q.requester,id:decode(q.track),next:q.next}}
let rows=[],current=n?await entry(n):null
while(h&&rows.length<30){let q=await entry(h);rows.push(q);h=q.next}
if(j!==box)return
queue=rows;now=current;total=Number(num);balance=bal;paused=stop;player=op;listCount=Number(cnt);render()
}finally{refreshing=false}}
setInterval(()=>{if(box&&!busy&&!document.hidden&&!$('dialog').open)sync().catch(error)},20000)
async function send(fn,label){
await network();notice(label+' · Confirme na carteira.')
let tx=await fn();let link='https://sepolia.etherscan.io/tx/'+tx.hash
localStorage.ondaTx=link
$('message').innerHTML='Aguardando confirmação. <a rel="noopener" target="_blank" href="'+link+'">Ver transação</a>'
let receipt=await tx.wait();check(receipt.status===1,'A transação falhou.');return receipt}
async function deploy(artifact,args){
let factory=new ContractFactory(artifact.abi,artifact.bytecode,signer)
let req=await factory.getDeployTransaction(...args);req.chainId=11155111
let receipt=await send(()=>signer.sendTransaction(req),'Deploy na Sepolia')
return address(receipt.contractAddress)}
const scan=(a,label)=>`<a target="_blank" rel="noopener" href="https://sepolia.etherscan.io/address/${a}">${label} · ${a}</a>`
async function verify(addr,type){
 const {code,refs}=net[type]
 let actual=(await provider.getCode(addr)).slice(2).toLowerCase()
 check(actual.length,'Nenhum contrato nesse endereço na Sepolia.')
 for(const {start,length} of refs)actual=actual.slice(0,2*start)+'0'.repeat(2*length)+actual.slice(2*(start+length))
 check(actual===code,type==='Jukebox'?'Contrato incompatível. Informe a Jukebox, não o token.':'Esta versão do Spotify usa apenas o token de teste OndaTest.')
}
const schema='address jukebox,address testToken,uint16 roomVersion'
const schemaId=solidityPackedKeccak256(['string','address','bool'],[schema,ZeroAddress,true])
const abi=AbiCoder.defaultAbiCoder(),types=['address','address','uint16']
async function services(){
 await network()
 const eas=new Contract(net.EAS.address,net.EAS.abi,signer)
 check(await eas.getSchemaRegistry()===net.SchemaRegistry.address,'Registro EAS divergente.')
 return [eas,new Contract(net.SchemaRegistry.address,net.SchemaRegistry.abi,signer)]
}
function attestationLink(){
 const uid=localStorage.getItem('room:'+box.target)
 return /^0x[a-f0-9]{64}$/i.test(uid)?'<a target="_blank" rel="noopener" href="https://sepolia.easscan.org/attestation/view/'+uid+'">Último UID EAS · '+uid+'</a>'+action('copyUid','Copiar UID da sala'):''
}
async function attestRoom(){
 check(owner===account,'Apenas o proprietário da sala pode atestar.')
 const [eas,registry]=await services()
 if((await registry.getSchema(schemaId)).uid===ZeroHash)await send(()=>registry.register(schema,ZeroAddress,true),'Registrar esquema EAS')
 const data=abi.encode(types,[box.target,token.target,1])
 const receipt=await send(()=>eas.attest({schema:schemaId,data:{recipient:box.target,expirationTime:0,revocable:true,refUID:ZeroHash,data,value:0}}),'Atestar sala pública na Sepolia')
 const event=receipt.logs.filter(l=>l.address===net.EAS.address).map(l=>eas.interface.parseLog(l)).find(e=>e?.name==='Attested')
 check(event?.args?.uid,'Consulte o UID na última transação.')
 await resolveRoom(event.args.uid)
 setup();notice('Sala atestada. O UID pode ser usado em outro navegador.')
}
async function resolveRoom(uid){
 const [eas]=await services(),a=await eas.getAttestation(uid)
 check(a.schema===schemaId&&a.revocationTime===0n&&(!a.expirationTime||a.expirationTime>BigInt(Math.floor(Date.now()/1000))),'Atestação incompatível, expirada ou revogada.')
 const [room,asset,version]=abi.decode(types,a.data)
 check(version===1n&&a.recipient===room,'Dados da sala inválidos.')
 const j=new Contract(room,J.abi,signer)
 check(await j.owner()===a.attester&&await j.token()===asset,'O proprietário ou token não confere.')
 await attach(room)
 localStorage.setItem('room:'+room,uid)
}

function setup(){
if(!account)return choose()
let test=localStorage.ondaToken||'';if(!/^0x[a-f0-9]{40}$/i.test(test))test=''
modal('Contratos na Sepolia',`<p>Carteira conectada · ${short(account)}<br>${box?'Sala vinculada':'Nenhuma sala vinculada. Use o endereço da Jukebox ou o UID do EAS.'}</p>`+(box?`
${scan(box.target,'Jukebox')}${scan(token.target,'Token')}<p>Saldo · ${esc(fmt(balance))}<br>Operador · ${player}<br>Tesouraria · ${treasury}</p>
${action('share','Copiar link da sala')}
${owner===account?'<details><summary>Atestar sala no EAS</summary><p>Publica o vínculo entre a sala, o ONDA e sua carteira. O registro é público e opcional. A primeira vez pode exigir duas transações na Sepolia.</p>'+action('attest','Registrar vínculo no EAS')+'</details>':''}
${attestationLink()}${(token.target===test||unit==='ONDA'&&token.target===treasury)?action('mint','Receber 100 ONDA de teste'):''}
${owner===account?action('pause',paused?'Retomar compras':'Pausar compras')+'<label>Novo operador<input id="newOp" value="'+player+'"></label>'+action('change','Alterar operador'):''}
${action('leave','Voltar ao modo local')}`:'')+`
<details ${box?'':'open'}><summary>Vincular sala existente</summary><label>Contrato Jukebox ou UID da atestação<input id="existing" placeholder="0x…" autocapitalize="off"></label>${action('load','Vincular sala','lime')}<p>O site consulta o token e as tarifas diretamente na Jukebox.</p></details>
<details ${box?'':'open'}><summary>Criar sala de teste</summary>
<p>1. Crie 1.000 ONDA sem valor real ou use um contrato OndaTest existente.</p>
${test?scan(test,'ONDA'):''}${action('test','Deploy do token de teste')}
<p>2. Defina as tarifas fixas da Jukebox.</p>
<label>Token ERC-20<input id="asset" placeholder="0x…" value="${esc(test)}"></label>
<label>Tesouraria<input id="vault" placeholder="0x…" value="${esc(test)}"></label>
<p>Para testar sozinho, mantenha o próprio contrato ONDA como tesouraria. Use somente créditos de teste.</p>
<label>Operador do player<input id="operator" value="${account}"></label>
<div class="row">${['Música','Playlist','Retirada'].map((n,i)=>`<label>${n}<input id="f${i}" value="${i+1}" inputmode="decimal"></label>`).join('')}</div>
${action('create','Deploy da Jukebox','lime')}</details>
<p><a href="Jukebox.sol" download>Jukebox.sol</a> · <a href="OndaTest.sol" download>OndaTest.sol</a></p>
${localStorage.ondaTx?.match(/^https:\/\/sepolia\.etherscan\.io\/tx\/0x[a-f0-9]+$/i)?'<a target="_blank" href="'+localStorage.ondaTx+'">Última transação</a>':''}
${action('disconnect','Desconectar do site')}`)
$('disconnect').onclick=()=>location.reload()
on('test',async()=>{let a=await deploy(T,[]);localStorage.ondaToken=a;setup();notice('Token criado. Confira as tarifas e faça o deploy da Jukebox.')})
on('create',async()=>{
let a=address($('asset').value),v=address($('vault').value),op=address($('operator').value)
await verify(a,'OndaTest')
check(v!==account,'Escolha outra tesouraria para poder fazer pedidos.')
let {d}=await tokenInfo(a),f=[0,1,2].map(i=>parseUnits($('f'+i).value.trim().replace(',','.'),d))
check(f.every(x=>x>0n),'As tarifas devem ser positivas.')
let addr=await deploy(J,[a,v,op,...f]);localStorage.ondaBox=addr;await attach(addr);setup();notice('Jukebox implantada e ativa. Feche para adicionar uma música.')})
on('load',async()=>{let v=$('existing').value.trim();if(/^0x[a-f0-9]{64}$/i.test(v))await resolveRoom(v);else await attach(v);setup();notice('Sala vinculada na Sepolia.')})
if($('attest'))on('attest',attestRoom)
if($('copyUid'))$('copyUid').onclick=()=>copy(localStorage.getItem('room:'+box.target))
if(box){
$('share').onclick=()=>copy(location.href)
$('leave').onclick=()=>{localStorage.removeItem('ondaBox');location.href=location.pathname}
if($('mint'))on('mint',async()=>{await send(()=>token.faucet(),'Receber ONDA');await sync();setup()})
if($('pause')){
on('pause',async()=>{await send(()=>box.setPaused(!paused),'Atualizar pausa');await sync();setup()})
on('change',async()=>{await send(()=>box.setPlayer(address($('newOp').value)),'Alterar operador');await sync();setup()})}
}}
$('wallet').onclick=choose
$('setup').onclick=$('mode').onclick=$('deploy').onclick=setup
on('refresh',async()=>{await sync();notice('Fila atualizada.')})
async function pay(cost,fn,simulate){
if(!box){simulate();save();$('dialog').close();notice('Salvo no modo local.');return}
check(!paused,'Compras pausadas.');check(account!==treasury,'A tesouraria não pode fazer pedidos.')
check(await token.balanceOf(account)>=cost,'Saldo insuficiente de '+unit)
if(await token.allowance(account,box.target)<cost)await send(()=>token.approve(box.target,cost),'Autorizar '+fmt(cost))
await send(fn,'Simular com '+fmt(cost));await sync();$('dialog').close();notice('Confirmado na Sepolia.')}
const scope=()=>box?`<p>Contrato · ${box.target}<br>Saldo · ${esc(fmt(balance))}. Simulação com ONDA sem valor real. A carteira pode solicitar aprovação e gás de teste.</p>`:'<p>Simulação local, sem gasto de tokens. Para usar a Sepolia, abra Contratos.</p>'
function add(id=''){
modal('Adicionar música',`<label>Link do Spotify<input id="url" placeholder="https://open.spotify.com/track/…" value="${id?'https://open.spotify.com/track/'+id:''}"></label><div id="preview"></div><p>Uso pessoal. A reprodução pode se limitar a uma prévia. O pedido na fila não libera acesso à música.</p>${scope()}${action('buy',box?'Simular com '+fmt(fees[0]):'Adicionar à fila','lime')}`)
function preview(){try{let v=spotify($('url').value);$('preview').innerHTML='<a target="_blank" rel="noopener" href="https://open.spotify.com/track/'+v+'">Conferir no Spotify · '+esc(title(v))+'</a>'}catch{$('preview').innerHTML=''}}
$('url').oninput=preview;preview()
on('buy',()=>{let v=spotify($('url').value);return pay(fees[0],()=>box.addSong(encode(v)),()=>queue.push({id:v,n:++local.seq}))})}
$('add').onclick=()=>add()
function remove(n){let q=queue.find(x=>String(x.n)===n);if(!q)return
modal('Retirar da fila?',`<p>${esc(title(q.id))} · Pedido #${n}</p>${scope()}${action('remove',box?'Retirar por '+fmt(fees[2]):'Retirar música','lime')}`)
on('remove',()=>pay(fees[2],()=>box.removeSong(n),()=>queue.splice(queue.indexOf(q),1)))}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b||busy)return;if(b.dataset.add)add(b.dataset.add);if(b.dataset.remove)remove(b.dataset.remove)})
function playlist(){
modal('Criar playlist',`<label>Nome<input id="name" maxlength="80"></label><label>Um link do Spotify por linha, até 20 faixas<textarea id="urls" placeholder="https://open.spotify.com/track/…"></textarea></label>${scope()}${action('save',box?'Salvar por '+fmt(fees[1]):'Salvar playlist','lime')}${action('both','Salvar e enfileirar')}`)
const tracks=()=>$('urls').value.split('\n').filter(s=>s.trim())
$('urls').oninput=()=>{$('both').textContent='Salvar e enfileirar'+(box?' · '+fmt(fees[1]+fees[0]*BigInt(tracks().length)):'')}
for(let both of [true,false])on(both?'both':'save',()=>{
let name=$('name').value.trim(),ids=tracks().map(spotify)
check(name&&new TextEncoder().encode(name).length<=80&&ids.length&&ids.length<=20,'Preencha o nome (até 80 bytes) e inclua de 1 a 20 faixas.')
return pay(fees[1]+(both?BigInt(ids.length)*fees[0]:0n),()=>box.createPlaylist(name,ids.map(encode),both),()=>{lists.unshift({name,ids});if(both)append(ids)})})}
function append(ids){ids.forEach(id=>queue.push({id,n:++local.seq}))}
async function library(start=listCount){
modal('Playlists',action('new','Criar playlist','lime')+'<p>Carregando…</p>');$('new').onclick=playlist
if(box)lists=await Promise.all(Array.from({length:Math.min(start,10)},async(_,i)=>{let n=start-i,l=await box.getPlaylist(n);return {n,name:l.name,ids:l.tracks.map(decode)}}))
if($('caption').textContent!=='Playlists')return
$('body').innerHTML=action('new',box?'Criar playlist · '+fmt(fees[1]):'Criar playlist','lime')+(lists.map((l,i)=>`<div class="row item"><div class="info"><h3>${esc(l.name)}</h3><p>${l.ids.length} faixa(s)</p></div>${action('list'+i,'Abrir')}</div>`).join('')||'<p>Nenhuma playlist salva nesta sala.</p>')+(box&&start>10?action('older','Ver anteriores'):'')
$('new').onclick=playlist
if($('older'))on('older',()=>library(start-10))
lists.forEach(({ids,name,n},i)=>$('list'+i).onclick=()=>{
let cost=BigInt(ids.length)*fees[0]
modal(name,ids.map(id=>'<p>'+esc(title(id))+'</p>').join('')+scope()+action('enqueue',box?'Enfileirar por '+fmt(cost):'Enfileirar','lime'))
on('enqueue',()=>{check(ids.every(Boolean),'Esta playlist contém faixas incompatíveis.');return pay(cost,()=>box.queuePlaylist(n),()=>append(ids))})})}
on('lists',()=>library())
$('home').onclick=()=>window.scrollTo({top:0,behavior:'smooth'})
function operate(start,ok){
if(!box){if(start)now=queue.shift();else now=null;save();return}
if(account!==player)return notice('Somente o operador '+short(player)+' pode controlar a fila.')
let q=start?queue[0]:now
modal(start?'Iniciar reprodução':'Encerrar reprodução','<p>'+esc(title(q.id))+' · Pedido #'+q.n+'</p><p>Confirme esta operação na Sepolia. A carteira usará ETH de teste para o gás.</p>'+action('confirm',start?'Iniciar faixa':'Marcar como reproduzida','lime')+(start?'':action('failed','Registrar falha de reprodução')))
function run(success){return async()=>{await send(()=>start?box.start(q.n):box.finish(q.n,success),'Atualizar player');await sync();$('dialog').close()}}
on('confirm',run(true));if(!start)on('failed',run(false))}
function finish(ok){if(now)operate(false,ok)}
$('play').onclick=()=>{if(!queue.length)return add();operate(true)}
$('end').onclick=()=>finish(true)

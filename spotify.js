'use strict';
// PKCE public client. Secret values are never read from the parsed configuration.
(() => {
const el=id=>document.getElementById(id);
const KEYS={client:'lm.spotify.client',flow:'lm.spotify.flow',session:'lm.spotify.session'};
const SCOPES=['playlist-read-private','playlist-read-collaborative'];
const local=location.protocol==='http:'&&location.hostname==='127.0.0.1';
const base=local?location.origin+'/':new URL('./',location.href).href;
const redirect=local?location.origin+'/callback':new URL('index.html',base).href;
let session=null, pageRows=[], nextURL=null, currentMode='', currentTitle='', busy=false, generation=0;
const read=(storage,k)=>{try{return JSON.parse(storage.getItem(k)||'null')}catch{return null}};
const storeJSON=(storage,k,v)=>storage.setItem(k,JSON.stringify(v));
const msg=(s,bad=false)=>{el('spStatus').textContent=s;el('spStatus').style.color=bad?'var(--cy-error)':'var(--cy-muted)'};
const validID=id=>/^[a-f0-9]{32}$/i.test(id||'');
const spotifyID=id=>/^[a-zA-Z0-9]{22}$/.test(id||'');
function parseEnv(text){
 const result={client:'',redirect:'',scope:''};
 const aliases={SPOTIFY_CLIENT_ID:'client',SPOTIPY_CLIENT_ID:'client',CLIENT_ID:'client',SPOTIFY_ID:'client',SPOTIFY_REDIRECT_URI:'redirect',SPOTIPY_REDIRECT_URI:'redirect',REDIRECT_URI:'redirect',SPOTIFY_SCOPE:'scope',SPOTIPY_SCOPE:'scope',SCOPE:'scope',SCOPES:'scope',SPOTIFY_SCOPES:'scope'};
 for(const line of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
   const m=line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
   if(!m||!Object.hasOwn(aliases,m[1].toUpperCase()))continue;
   let v=m[2];if(v.startsWith('"')||v.startsWith("'")){const end=v.indexOf(v[0],1);if(end<0)continue;v=v.slice(1,end)}else v=v.replace(/\s+#.*$/,'').trim();
   result[aliases[m[1].toUpperCase()]]=v;
 }
 return result;
}
const b64=data=>btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
async function challenge(verifier){return b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))}
function stateUI(){
 const active=!!session?.access_token;
 el('spBadge').textContent=active?'Connesso · sola lettura':'Non connesso';
 for(const id of ['spPlaylists','spSearch','spLogout'])el(id).disabled=!active||busy;
 el('spConnect').disabled=busy;el('spEnv').disabled=busy;el('spClient').disabled=busy;
 el('spImportAll').disabled=busy||!pageRows.some(x=>x.kind!=='artist');
 el('spCSV').disabled=busy||!pageRows.length;
 el('spMore').hidden=!nextURL;el('spMore').disabled=busy||!active;
}
function resetResults(){pageRows=[];nextURL=null;currentTitle='';currentMode='';draw()}
function disconnect(){generation++;session=null;sessionStorage.removeItem(KEYS.session);sessionStorage.removeItem(KEYS.flow);resetResults();stateUI()}
function configure(){
 const id=el('spClient').value.trim();
 if(!validID(id))throw Error('Client ID non valido: controlla spo.env o il Dashboard.');
 if(session&&session.client!==id)disconnect();
 localStorage.setItem(KEYS.client,id);return id;
}
async function connect(){
 if(!crypto.subtle||!(location.protocol==='https:'||local))throw Error('Apri la PWA via HTTPS oppure http://127.0.0.1 sul PC.');
 const client=configure(),verifier=random(),state=random();
 const codeChallenge=await challenge(verifier);
 storeJSON(sessionStorage,KEYS.flow,{state,verifier,client,redirect,time:Date.now()});
 const u=new URL('https://accounts.spotify.com/authorize');
 u.search=new URLSearchParams({client_id:client,response_type:'code',redirect_uri:redirect,scope:SCOPES.join(' '),state,code_challenge_method:'S256',code_challenge:codeChallenge});
 location.assign(u.href);
}
async function tokenRequest(params,client,previous){
 const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...params,client_id:client}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(!r.ok)throw Error('Autenticazione Spotify non riuscita (HTTP '+r.status+'). Controlla Client ID, Redirect URI e permessi.');
 const d=await r.json();if(!d.access_token)throw Error('Risposta Spotify incompleta.');
 return {client,access_token:d.access_token,refresh_token:d.refresh_token||previous?.refresh_token||'',expires:Date.now()+Number(d.expires_in||3600)*1000,scope:d.scope||previous?.scope||''};
}
function setSession(s){session=s;storeJSON(sessionStorage,KEYS.session,s);stateUI()}
async function handleCallback(){
 const u=new URL(location.href),code=u.searchParams.get('code'),error=u.searchParams.get('error');
 if(!code&&!error)return;
 const flow=read(sessionStorage,KEYS.flow);
 sessionStorage.removeItem(KEYS.flow);
 history.replaceState(null,'',base);
 if(!flow||flow.redirect!==redirect||!u.searchParams.get('state')||u.searchParams.get('state')!==flow.state||Date.now()-flow.time>15*60*1000)throw Error('Sessione di accesso non valida o scaduta. Riprova.');
 if(error)throw Error('Accesso non autorizzato o annullato.');
 const result=await tokenRequest({grant_type:'authorization_code',code,redirect_uri:flow.redirect,code_verifier:flow.verifier},flow.client);
 localStorage.setItem(KEYS.client,flow.client);el('spClient').value=flow.client;setSession(result);
 const granted=result.scope.split(/\s+/);
 const missing=SCOPES.filter(x=>!granted.includes(x));
 msg(missing.length?'Accesso riuscito. Permessi mancanti: '+missing.join(', '):'Accesso riuscito. Seleziona Le mie playlist.');
}
async function ensureToken(force=false){
 if(!session)throw Error('Connetti prima Spotify.');
 if(!force&&session.expires>Date.now()+60000)return session.access_token;
 if(!session.refresh_token){disconnect();throw Error('Sessione scaduta. Connetti di nuovo Spotify.')}
 const previous=session,gen=generation;
 try{const updated=await tokenRequest({grant_type:'refresh_token',refresh_token:previous.refresh_token},previous.client,previous);if(gen!==generation)throw Error('Sessione terminata.');setSession(updated);return updated.access_token}catch(e){if(gen===generation)disconnect();throw e}
}
function apiURL(path){
 const u=new URL(path,'https://api.spotify.com/v1/');
 if(u.origin!=='https://api.spotify.com'||!u.pathname.startsWith('/v1/')||u.username||u.password)throw Error('Indirizzo API non valido.');
 return u.href;
}
async function api(path,retry=true){
 const token=await ensureToken();
 const r=await fetch(apiURL(path),{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
 if(r.status===401&&retry){await ensureToken(true);return api(path,false)}
 if(r.status===403)throw Error('Accesso negato (403): controlla Premium, utenti autorizzati, permessi e livello API nel Dashboard.');
 if(r.status===429)throw Error('Limite Spotify raggiunto. Attendi '+(r.headers.get('Retry-After')||'alcuni')+' secondi.');
 if(!r.ok)throw Error('Spotify API: HTTP '+r.status);
 return r.json();
}
function imageURL(raw){try{const u=new URL(raw);return u.protocol==='https:'&&['i.scdn.co','mosaic.scdn.co','image-cdn-ak.spotifycdn.com','image-cdn-fa.spotifycdn.com','image-cdn-ak.spotifycdn.com'].includes(u.hostname)?u.href:''}catch{return ''}}
function normal(item,kind){
 if(!item||!spotifyID(item.id)||!['track','album','artist','playlist'].includes(kind))return null;
 const url='https://open.spotify.com/'+kind+'/'+item.id;
 const images=item.album?.images||item.images||[];
 return {kind,id:item.id,url,title:String(item.name||'Senza titolo'),artist:(item.artists||[]).map(x=>x.name).filter(Boolean).join(', ')||item.owner?.display_name||'',album:item.album?.name||'',cover:imageURL(images[0]?.url)};
}
function pages(data,mode){const container=mode.startsWith('search:')?data[mode.slice(7)+'s']:data;const arr=container?.items||[];let results;if(mode==='playlists')results=arr.map(x=>normal(x,'playlist'));else if(mode==='tracks')results=arr.filter(x=>!x?.is_local).map(x=>x?.item||x?.track).filter(x=>x?.type==='track'&&!x.is_local).map(x=>normal(x,'track'));else results=arr.map(x=>normal(x,mode.slice(7)));return {rows:results.filter(Boolean),next:container?.next||null}}
function draw(){
 const target=el('spResults');target.replaceChildren();el('spResultTitle').textContent=currentTitle?(currentTitle+' · '+pageRows.length):'';
 el('spSource').hidden=!pageRows.length;
 for(const row of pageRows){
  const node=document.createElement('article');node.className='spRecord';
  if(row.cover){const link=document.createElement('a');link.href=row.url;link.target='_blank';link.rel='noopener noreferrer';const img=document.createElement('img');img.src=row.cover;img.alt='Copertina: '+row.title;img.loading='lazy';img.referrerPolicy='no-referrer';link.append(img);node.append(link)}
  const info=document.createElement('div');info.className='trackInfo';const a=document.createElement('a');a.textContent=row.title;a.href=row.url;a.target='_blank';a.rel='noopener noreferrer';const small=document.createElement('small');small.textContent=[row.artist,row.album].filter(Boolean).join(' · ');info.append(a,small);node.append(info);
  const actions=document.createElement('div');actions.className='trackActions';
  function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>run(fn);actions.append(b)}
  if(row.kind==='playlist')button('Vedi brani',()=>loadPage('playlists/'+row.id+'/items?limit=20','tracks',row.title));
  if(row.kind!=='artist')button('Salva link',()=>saveRows([row]));
  node.append(actions);target.append(node);
 }
 stateUI();
}
async function loadPage(path,mode,title,append=false){
 const response=await api(path),result=pages(response,mode);
 currentMode=mode;currentTitle=title;pageRows=append?pageRows.concat(result.rows):result.rows;nextURL=result.next;
 draw();msg(pageRows.length?'Risultati caricati.':'Nessun risultato accessibile.');
}
async function saveRows(rows){
 if(!db)throw Error('Archivio locale non pronto.');
 let n=0;for(const row of rows){const p=spotifyURL(row.url);if(!p)continue;const existing=await tx('readonly',s=>s.get(p.id));if(existing)continue;await save({...p,type:'spotify',title:row.title,artist:row.artist,album:row.album,created:Date.now()});n++}
 await refresh();msg(n+' riferimenti salvati; gli eventuali duplicati sono stati ignorati.');
}
function csvCell(value){let s=String(value??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function exportCSV(){const rows=[['Tipo','Titolo','Artista','Album','Link Spotify'],...pageRows.map(x=>[x.kind,x.title,x.artist,x.album,x.url])];download(new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'LolloMusic-Spotify.csv');msg('CSV generato.')}
async function run(fn){if(busy)return;busy=true;stateUI();msg('Operazione in corso…');try{await fn()}catch(e){msg(e.message||'Operazione non riuscita',true)}finally{busy=false;stateUI()}}
el('spRedirect').value=redirect;el('spClient').value=localStorage.getItem(KEYS.client)||'';
session=read(sessionStorage,KEYS.session);if(session&&session.client!==el('spClient').value)disconnect();
el('spClient').onchange=()=>{try{configure();msg('Client ID salvato localmente.')}catch(e){msg(e.message,true)}};
el('spEnv').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>64*1024)throw Error('File .env troppo grande.');const parsed=parseEnv(await f.text());if(!validID(parsed.client))throw Error('Client ID mancante o non valido in spo.env.');el('spClient').value=parsed.client;configure();el('spImport').textContent='Client ID importato. Secret ignorato. '+(parsed.redirect&&parsed.redirect!==redirect?'URI del file diverso: registra quello mostrato oppure avvia sulla porta corretta.':'URI coerente con questa installazione.');msg('Configurazione importata. Puoi connetterti.')}catch(err){msg(err.message,true)}finally{e.target.value=''}};
el('spCopy').onclick=async()=>{try{await navigator.clipboard.writeText(redirect);msg('URI copiato.')}catch{el('spRedirect').select();msg('Selezionato: copia manualmente l’indirizzo.')}};
el('spConnect').onclick=()=>run(connect);el('spLogout').onclick=()=>{disconnect();msg('Disconnesso. I riferimenti locali restano nella libreria.')};
el('spPlaylists').onclick=()=>run(()=>loadPage('me/playlists?limit=50','playlists','Le mie playlist'));
el('spSearchForm').onsubmit=e=>{e.preventDefault();const q=el('spQuery').value.trim(),kind=el('spKind').value;if(q)run(()=>loadPage('search?'+new URLSearchParams({q,type:kind,limit:'10'}),'search:'+kind,'Ricerca: '+q))};
el('spMore').onclick=()=>run(()=>loadPage(nextURL,currentMode,currentTitle,true));
el('spImportAll').onclick=()=>run(()=>saveRows(pageRows));el('spCSV').onclick=()=>run(exportCSV);
stateUI();
if(new URL(location.href).searchParams.has('code')||new URL(location.href).searchParams.has('error'))run(handleCallback);
})();

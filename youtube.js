'use strict';
// YouTube Data API public search only; no media streams or downloads.
function youtubeVideoURL(raw){
 try{const u=new URL(String(raw).trim());if(u.protocol!=='https:'||u.port||u.username||u.password)return null;
 let id='';if(u.hostname==='youtu.be')id=u.pathname.slice(1);
 else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(u.hostname)){
  if(u.pathname==='/watch')id=u.searchParams.get('v')||'';
  else if(/^\/(shorts|live)\//.test(u.pathname))id=u.pathname.split('/')[2];
 }
 return /^[A-Za-z0-9_-]{11}$/.test(id)?'https://www.youtube.com/watch?v='+id:null;
 }catch{return null}
}
function youtubeSearchParams(title,artist,key,onlyCC=true){
 const params=new URLSearchParams({part:'snippet',type:'video',maxResults:'5',q:[title,artist].filter(Boolean).join(' ').slice(0,400),key});
 if(onlyCC)params.set('videoLicense','creativeCommon');
 return params;
}
const ytCCStorage='lollomusic.youtube.onlyCC';
function ytLoadCC(){try{return localStorage.getItem(ytCCStorage)!=='false'}catch{return true}}
function ytSaveCC(checked){try{localStorage.setItem(ytCCStorage,String(checked))}catch{}}
function ytUpdateFilter(){
 $('ytFilterHint').textContent=$('ytCC').checked?'Ricerca API: solo Creative Commons dichiarata.':'Ricerca API: tutti i video. Verifica la licenza prima di usare i contenuti.';
}
$('ytCC').checked=ytLoadCC();
$('ytCC').onchange=()=>{ytSaveCC($('ytCC').checked);ytResults.clear();ytUpdateFilter();ytRender();ytMsg('Filtro aggiornato. Avvia una nuova ricerca.')};
ytUpdateFilter();
let ytIds=[],ytIndex=0,ytSelected=new Set(),ytResults=new Map(),ytBusy=false,ytAbort=null;
const ytPageSize=10;
const ytMsg=s=>$('ytStatus').textContent=s;
function ytCurrent(){return ytIds.map(id=>entries.find(e=>e.id===id)).filter(Boolean)}
function openYouTube(rows){
 if(ytBusy)return;ytIds=[...new Set(rows.map(e=>e.id))];ytIndex=0;ytSelected.clear();ytResults.clear();ytMsg('');ytRender();if(!$('youtubeDialog').open)$('youtubeDialog').showModal()
}
function ytLink(url,label){const a=document.createElement('a');a.href=url;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';return a}
function ytText(tag,value,cls){const t=document.createElement(tag);t.textContent=value;if(cls)t.className=cls;return t}
async function ytAssociate(id,raw){
 const url=youtubeVideoURL(raw);if(!url){ytMsg('Link video non valido.');return}
 if(!confirm('Salvare questo video come riferimento? Verifica autore, licenza e corrispondenza. Nessun audio verrà scaricato.'))return;
 const e=entries.find(x=>x.id===id);if(!e)return;try{await save({...e,youtubeLink:url});await refresh();ytRender();ytMsg('Riferimento YouTube salvato.')}catch{ytMsg('Impossibile salvare il riferimento.')}
}
async function ytRemove(id){
 const e=entries.find(x=>x.id===id);if(!e)return;
 try{await save({...e,youtubeLink:''});await refresh();ytRender();ytMsg('Associazione rimossa.')}catch{ytMsg('Impossibile rimuovere l’associazione.')}
}
function ytRender(){
 const rows=ytCurrent(),list=$('youtubeLinks');list.replaceChildren();const max=Math.max(0,Math.ceil(rows.length/ytPageSize)-1);ytIndex=Math.min(ytIndex,max);
 $('ytPage').textContent='Pagina '+(ytIndex+1)+' / '+(max+1)+' · '+rows.length+' brani · '+ytSelected.size+' selezionati';
 $('ytPrev').disabled=ytBusy||ytIndex===0;$('ytNext').disabled=ytBusy||ytIndex===max;$('ytSelectAll').disabled=ytBusy;$('ytBatch').disabled=ytBusy;$('ytStop').disabled=!ytBusy;$('ytKey').disabled=ytBusy;$('ytCC').disabled=ytBusy;
 for(const e of rows.slice(ytIndex*ytPageSize,(ytIndex+1)*ytPageSize)){
  const row=document.createElement('article');row.className='ytRow';const top=document.createElement('div');top.className='ytTop';const check=document.createElement('input');check.type='checkbox';check.checked=ytSelected.has(e.id);check.disabled=ytBusy;check.setAttribute('aria-label','Seleziona '+e.title);check.onchange=()=>{check.checked?ytSelected.add(e.id):ytSelected.delete(e.id);$('ytPage').textContent='Pagina '+(ytIndex+1)+' / '+(max+1)+' · '+rows.length+' brani · '+ytSelected.size+' selezionati'};
  top.append(check,ytText('strong',[e.title,e.artist].filter(Boolean).join(' · ')));
  const controls=document.createElement('div');controls.className='trackActions';const search=btn($('ytCC').checked?'Cerca CC':'Cerca video',()=>ytRun([e.id]));search.disabled=ytBusy;controls.append(search,youtubeSearchLink(e,'Ricerca manuale'));
  if(e.youtubeLink&&youtubeVideoURL(e.youtubeLink)){controls.append(ytLink(youtubeVideoURL(e.youtubeLink),'Video associato'),btn('Disassocia',()=>ytRemove(e.id)));if(e.type!=='audio'){const inp=document.createElement('input');inp.type='file';inp.accept='audio/*,video/mp4,video/webm,.mp4,.webm,.flac,.wav,.mp3,.ogg,.m4a';inp.hidden=true;inp.onchange=async()=>{if(!inp.files.length)return;if(!confirm('Confermi di avere ottenuto legittimamente il file e di avere i diritti necessari?')){inp.value='';return}try{await importAudio([...inp.files],e);ytMsg($('status').textContent)}catch{ytMsg('Importazione fallita.')}finally{inp.value=''}};controls.append(inp,btn('Importa file locale',()=>inp.click()))}}
  const manual=document.createElement('form');manual.className='ytManual';const url=document.createElement('input');url.type='url';url.placeholder='Incolla URL video YouTube';url.setAttribute('aria-label','Link video per '+e.title);url.required=true;const add=document.createElement('button');add.type='submit';add.textContent='Associa';manual.append(url,add);manual.onsubmit=ev=>{ev.preventDefault();ytAssociate(e.id,url.value)};
  row.append(top,controls,manual);
  const state=ytResults.get(e.id);
  if(state){const area=document.createElement('div');area.className='ytCandidates';if(state.error)area.append(ytText('p',state.error,'small muted'));else if(!state.items.length)area.append(ytText('p',state.onlyCC?'Nessun risultato Creative Commons. Prova a disattivare il filtro.':'Nessun risultato. Controlla la ricerca manuale.','small muted'));else for(const item of state.items){
    const c=document.createElement('div');c.className='ytCandidate';const desc=document.createElement('div');desc.append(ytText('strong',item.title),ytText('small',item.channel+(state.onlyCC?' · CC dichiarata':' · Licenza da verificare'),'muted'));
    const controls=document.createElement('div');controls.className='trackActions';controls.append(ytLink(item.url,'Apri e verifica'),btn('Associa',()=>ytAssociate(e.id,item.url),'primary'));c.append(desc,controls);area.append(c)
  }row.append(area)}
  list.append(row)
 }
 if(!rows.length)list.append(ytText('p','Nessun brano visibile. Importa un CSV o salva i riferimenti Spotify.','muted'))
}
async function ytSearch(e,key,signal,onlyCC=true){
 const params=youtubeSearchParams(e.title,e.artist,key,onlyCC);
 const res=await fetch('https://www.googleapis.com/youtube/v3/search?'+params,{signal,referrerPolicy:'strict-origin-when-cross-origin',cache:'no-store'});
 if(!res.ok){let reason='';try{reason=(await res.json()).error?.errors?.[0]?.reason||''}catch{};throw Error('API YouTube HTTP '+res.status+(reason?' ('+reason+')':'')+'. Verifica chiave, restrizioni e quota.')}
 const j=await res.json();return (j.items||[]).flatMap(r=>{const url=youtubeVideoURL('https://www.youtube.com/watch?v='+(r.id?.videoId||''));return url?[{url,title:String(r.snippet?.title||'Video'),channel:String(r.snippet?.channelTitle||'Canale')}]:[]})
}
async function ytRun(ids){
 if(ytBusy)return;const key=$('ytKey').value.trim();if(!key){ytMsg('Inserisci la tua API key oppure usa Ricerca manuale.');return}if(!ids.length){ytMsg('Seleziona almeno un brano.');return}if(ids.length>10){ytMsg('Seleziona al massimo 10 brani per ricerca.');return}
 const onlyCC=$('ytCC').checked;ytBusy=true;ytAbort=new AbortController();ytRender();let count=0;try{for(const id of ids){if(ytAbort.signal.aborted)break;const e=entries.find(x=>x.id===id);if(!e)continue;ytMsg('Ricerca '+(count+1)+'/'+ids.length+': '+e.title);try{const items=await ytSearch(e,key,ytAbort.signal,onlyCC);ytResults.set(id,{items,onlyCC});count++;ytRender()}catch(err){if(!ytAbort.signal.aborted){ytResults.set(id,{error:err.message==='Failed to fetch'?'YouTube non raggiungibile.':err.message,items:[]});ytMsg('Ricerca interrotta. '+ytResults.get(id).error);return}break}}ytMsg(ytAbort.signal.aborted?'Ricerca fermata.':'Ricerca completata: '+count+' brani. Verifica e associa i risultati.')}finally{ytBusy=false;ytAbort=null;ytRender()}
}
function ytCSVCell(v){let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
$('ytBatch').onclick=()=>ytRun([...ytSelected]);
$('ytStop').onclick=()=>ytAbort?.abort();
$('ytPrev').onclick=()=>{ytIndex--;ytRender()};
$('ytNext').onclick=()=>{ytIndex++;ytRender()};
$('ytSelectAll').onclick=()=>{const page=ytCurrent().slice(ytIndex*ytPageSize,(ytIndex+1)*ytPageSize);const all=page.every(e=>ytSelected.has(e.id));for(const e of page)all?ytSelected.delete(e.id):ytSelected.add(e.id);ytRender()};
$('ytExport').onclick=()=>{const rows=ytCurrent().filter(e=>youtubeVideoURL(e.youtubeLink));if(!rows.length){ytMsg('Nessuna associazione da esportare.');return}const csv=[['Tipo','Titolo','Artista','Album','Link Spotify','Link YouTube'],...rows.map(e=>[e.type==='audio'?'audio':'track',e.title,e.artist,e.album,e.type==='spotify'?e.url:e.spotifyLink,e.youtubeLink])].map(r=>r.map(ytCSVCell).join(';')).join('\r\n');download(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}),'LolloMusic-YouTube.csv');ytMsg(rows.length+' associazioni esportate.')};
$('youtubeDialog').addEventListener('close',()=>{ytAbort?.abort();$('ytKey').value='';ytResults.clear()});

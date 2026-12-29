'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const version=document.querySelector('meta[name="app-version"]').content;
 $('appVersion').textContent='v'+version;$('installedVersion').textContent=version;
 const status=msg=>$('updateStatus').textContent=msg;
 const supports='serviceWorker'in navigator;
 let registration=null,checking=false,interacted=false,applying=false,reloading=false;
 const hadController=supports&&!!navigator.serviceWorker.controller;
 const authReturn=['code','state','error'].some(k=>new URLSearchParams(location.search).has(k));
 const start=Date.now();
 for(const event of ['pointerdown','keydown','input','change','touchstart']){
  window.addEventListener(event,()=>{interacted=true},{capture:true,passive:true});
 }
 function safeAuto(){return !interacted&&!authReturn&&document.visibilityState==='visible'&&Date.now()-start<15000}
 function newer(a,b){
  if(!/^\d+\.\d+\.\d+$/.test(a)||!/^\d+\.\d+\.\d+$/.test(b))return false;
  const x=a.split('.').map(Number),y=b.split('.').map(Number);
  for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i]}return false;
 }
 function reload(){
  if(reloading)return;reloading=true;status('Aggiornamento installato. Riavvio…');location.reload();
 }
 function readyToActivate(){
  if(!registration?.waiting||applying)return;
  status('Aggiornamento scaricato. Pronto per l’installazione.');
  $('applyUpdate').hidden=false;
  if(safeAuto())apply(false);
 }
 function apply(manual){
  if(applying)return;
  if(!registration?.waiting){if(manual)reload();return}
  if(!manual&&!safeAuto())return;
  applying=true;
  $('applyUpdate').hidden=true;status('Installazione aggiornamento…');
  registration.waiting.postMessage({type:'ACTIVATE_UPDATE'});
 }
 function watch(worker){
  if(!worker)return;
  status(hadController?'Scaricamento aggiornamento…':'Preparazione app offline…');
  const onState=()=>{
   if(worker.state==='installed'){
    if(registration.active||navigator.serviceWorker.controller)readyToActivate();
    else status('App pronta per l’uso offline.');
   }else if(worker.state==='redundant'&&!applying)status('Download non completato. Riprova il controllo.');
  };
  worker.addEventListener('statechange',onState);onState();
 }
 async function check(){
  if(checking)return;
  if(!navigator.onLine){status('Offline. Controllo al ritorno della connessione.');return}
  if(!supports){status('Aggiornamento automatico non supportato da questo browser.');return}
  checking=true;$('checkUpdate').disabled=true;status('Controllo aggiornamenti…');
  let available=false,manifestOK=false;
  try{
   if(!registration){
    registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
    registration.addEventListener('updatefound',()=>watch(registration.installing));
    if(registration.installing)watch(registration.installing);
   }
   if(registration.waiting){readyToActivate();return}
   try{
    const response=await fetch('./version.json',{cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(response.ok){const release=await response.json();manifestOK=typeof release.version==='string'&&/^\d+\.\d+\.\d+$/.test(release.version);available=manifestOK&&newer(release.version,version)}
   }catch{}
   await registration.update();
   if(registration.waiting){readyToActivate();return}
   if(registration.installing){status(available?'Nuova versione: download in corso…':'Preparazione file offline…');return}
   if(applying)return;
   status(available?'Nuova versione pubblicata. Riprova tra poco se il download non parte.':manifestOK?'Nessun aggiornamento disponibile.':'Verifica release non disponibile. Riprova.');
  }catch{status('Controllo non riuscito. Riprova quando sei online.')}
  finally{checking=false;$('checkUpdate').disabled=false}
 }
 $('checkUpdate').onclick=check;$('applyUpdate').onclick=()=>apply(true);
 if(supports){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
   // Initial registration needs no reload; reload only after an update.
   if(!hadController&&!applying){status('App pronta per l’uso offline.');return}
   if(applying||safeAuto())reload();
   else{status('Nuova versione attiva. Ricarica quando hai terminato.');$('applyUpdate').hidden=false;}
  });
 }
 window.addEventListener('online',check);
 check();
})();

// Download a complete release into its own cache, activate only on request
// (or naturally once previous clients have closed).
const VERSION='1.3.2';
const PREFIX='lollomusic-pwa:'+self.registration.scope+':';
const CACHE=PREFIX+VERSION;
const ASSETS=['./','./index.html','./style.css','./app.js','./spotify.js','./youtube.js','./update.js','./manifest.webmanifest','./assets/cyberpunk-theme.css','./assets/icon-192.png','./assets/icon-512.png','./assets/lollo-logo.png','./README.txt'];
const urls=new Set(ASSETS.map(a=>new URL(a,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const manifest=await fetch(new URL('version.json',self.registration.scope),{cache:'no-store'});
 if(!manifest.ok||(await manifest.json()).version!==VERSION)throw Error('Release not ready');
 const cache=await caches.open(CACHE);
 try{await cache.addAll(ASSETS.map(a=>new Request(new URL(a,self.registration.scope),{cache:'reload'})));}
 catch(error){await caches.delete(CACHE);throw error}
})()));
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope)||u.href.includes('/api/')||u.searchParams.has('code')||u.searchParams.has('state')||u.searchParams.has('error'))return;
 // Never cache the release marker or worker: every check must reach the host.
 if(u.pathname.endsWith('/version.json')||u.pathname.endsWith('/sw.js'))return;
 if(urls.has(u.href)){
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(req))||fetch(req)));
  return;
 }
 if(req.mode==='navigate'){event.respondWith(fetch(req).catch(()=>caches.open(CACHE).then(c=>c.match(new URL('index.html',self.registration.scope)))));}
});

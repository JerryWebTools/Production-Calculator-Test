/* Offline cache for this GitHub Pages app, scoped to the current repository. */
const CACHE='production-calculator-v25-test-build-64-standardization-v1';
const FILES=['./','./index.html','./app.js','./icons.js','./production-details.js','./quick-notes.js','./styles.css','./brain.js','./brain.css','./manifest.webmanifest','./version.json','./assets/js-studio.png','./assets/prod-calc-qr.png','./assets/prod-calc-test-180.png','./assets/prod-calc-test-192.png','./assets/prod-calc-test-512.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('production-calculator-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const request=event.request;
 const url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||
    url.searchParams.has('refresh_check')||url.searchParams.has('update_check'))return;

 // Versioned assets for this release already have a verified install-time copy.
 // New release tags still go to the network when an older worker controls a tab.
 const cache=caches.open(CACHE);
 const releaseAsset= url.searchParams.get('v')==='89-test-build64';
 const deadline=new AbortController();
 const timeout=setTimeout(()=>deadline.abort(),4000);
 const response=(async()=>{
  try{
   if(releaseAsset){
    const installed=await (await cache).match(request,{ignoreSearch:true});
    if(installed)return installed;
   }
   const result=await fetch(request,{signal:deadline.signal});
   if(result.ok)await (await cache).put(request,result.clone()).catch(()=>{});
   return result;
  }catch{
   const stored=await cache;
   return (await stored.match(request,{ignoreSearch:true}))||
    (request.mode==='navigate'?await stored.match('./index.html'):Response.error());
  }finally{
   clearTimeout(timeout);
  }
 })();
 event.respondWith(response);

});

self.addEventListener('message',event=>{if(event.data&&event.data.type==='SKIP_WAITING')self.skipWaiting();});

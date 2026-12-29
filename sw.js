const C='nature-v068', ASSETS=['./','./index.html','./manifest.json','./icon.svg','./photo-export.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(ASSETS.map(p=>new Request(p,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==C&&/^nature-v\d+$/.test(k))await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{let u=new URL(e.request.url);if(u.origin!==location.origin||e.request.method!=='GET')return;e.respondWith(fetch(e.request).catch(async()=>{let c=await caches.open(C);return (await c.match(e.request))||(e.request.mode==='navigate'?await c.match('./index.html'):undefined)||Response.error()}))});

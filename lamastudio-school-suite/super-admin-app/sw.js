'use strict';
// Network-only private PWA. Never persist authenticated data, responses or credentials.
const PREFIX='lama-super-admin-shell-';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith(PREFIX)).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>{
  if(req.mode!=='navigate')return Response.error();
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LAMA Super Admin · Offline</title><body style="background:#071e1a;color:#fff;font:16px system-ui;padding:24px"><h1 style="color:#f3cc75">LAMA Super Admin</h1><p>You are offline. Reconnect to the internet and reopen the app to sign in. No private records are stored offline.</p><p><a style="color:#f3cc75" href="./index.html">Try again</a></p></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
 }));
});

// Only handle the Studio entry document. No customer assets or private data are cached.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()))
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()))
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url)
  if (event.request.mode !== "navigate" || url.origin !== self.location.origin || url.pathname !== "/admin/studio.html") return
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KP Beat Store</title><body style="background:#0c110e;color:#eee;font:16px system-ui;padding:10%"><h1>Senior Man KP – Beat Store</h1><p>Reconnect to see your orders and messages</p><a style="color:#e6c275" href="/admin/studio.html">Try again</a></body></html>',
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  )))
})
self.addEventListener("push", event => {
  let message = {}
  try { message = event.data.json() } catch {}
  event.waitUntil(self.registration.showNotification(message.title || "KP Beat Store", {
    body: message.body || "Open Senior Man KP – Beat Store for details",
    icon: "/media/kp-round-v3-192.png", tag: message.id || "studio", data: { order: message.order, messageId: message.messageId }
  }))
})
self.addEventListener("notificationclick", event => {
  event.notification.close()
  const order = event.notification.data && event.notification.data.order
  const messageId = event.notification.data && event.notification.data.messageId
  const target = new URL("/admin/studio.html", self.location.origin)
  if (order && /^[a-z0-9-]{1,64}$/i.test(order)) target.searchParams.set("order", order)
  if (messageId && /^[0-9a-f-]{36}$/i.test(messageId)) target.hash = "message/" + messageId
  event.waitUntil(self.clients.matchAll({ type: "window" }).then(async windows => {
    const app = windows.find(client => new URL(client.url).pathname === target.pathname)
    if (app && app.navigate) {
      const opened = await app.navigate(target.href)
      if (opened) return opened.focus()
    }
    return self.clients.openWindow(target.href)
  }))
})

/* Newsora service worker: shows location alerts sent by the server (Web Push). It does not cache or intercept pages. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  const title = typeof d.title === "string" && d.title ? d.title.slice(0, 120) : "Newsora alert";
  e.waitUntil(self.registration.showNotification(title, {
    body: typeof d.body === "string" ? d.body.slice(0, 240) : "",
    tag: typeof d.tag === "string" ? d.tag.slice(0, 200) : undefined,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: typeof d.url === "string" ? d.url : "/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // Only ever open pages on this site.
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
    for (const w of wins) if ("focus" in w) return w.focus();
    return self.clients.openWindow(url.href);
  }));
});

/**
 * GearSprint Admin Dashboard — Service Worker.
 * Handles offline caching and real-time Web Push notifications for admin devices.
 */
const CACHE_VERSION = "events-gearsprint-admin-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)),
        ),
      ),
  );
  self.clients.claim();
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Events",
    body: "New event registration received",
    data: { url: "/events" },
  };

  try {
    if (event.data) {
      payload = event.data.json();
    }
  } catch {
    payload = {
      title: "Events",
      body: event.data?.text() ?? "New event registration received",
      data: { url: "/events" },
    };
  }

  const title = payload.title || "GearSprint";
  const options = {
    body: payload.body || "New update available",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    vibrate: [200, 100, 200],
    data: payload.data || { url: "/events" },
    actions: [{ action: "open", title: "View Event" }],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/events";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate?.(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    }),
  );
});

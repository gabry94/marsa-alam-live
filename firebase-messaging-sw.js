/* Service worker delle notifiche push (Firebase Cloud Messaging) */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyDADSLyWEKacqG9ZOBFhqSiLKVQNh4g3Iw',
  authDomain: 'travel-with-family-and-friends.firebaseapp.com',
  projectId: 'travel-with-family-and-friends',
  messagingSenderId: '608137274712',
  appId: '1:608137274712:web:8ce0b0326fbe2a40a4712d',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(payload => {
  const d = payload.data || {};
  const tab = d.tag === 'chat' ? '#chat' : (d.tag === 'post' || d.tag === 'comment') ? '#feed' : '';
  return self.registration.showNotification(d.title || 'Marsa Alam 2026', {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/badge-96.png',
    tag: d.tag || 'ma',
    renotify: true,
    data: { link: (d.link || self.registration.scope) + tab },
  });
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.link) || self.registration.scope;
  e.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if (c.url.startsWith(self.registration.scope)) { await c.focus(); c.navigate && c.navigate(url); return; } }
    await clients.openWindow(url);
  })());
});

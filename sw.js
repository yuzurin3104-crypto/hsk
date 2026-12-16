// Bản cài như app (PWA). Đổi số phiên bản khi sửa trang để máy người dùng lấy bản mới.
const C = "hsk14-v33";
const CORE = ["./", "index.html", "style.css", "app.js", "words.json", "grammar.json", "sentences.json", "reading.json", "radicals.json", "examples.json", "extra.json", "hanviet.json", "manifest.json", "icon192.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(CORE))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (/googleapis\.com$|firebaseapp\.com$/.test(u.hostname)) return; // đăng nhập và đồng bộ: luôn đi mạng, không cất
  const keep = res => { if (res.ok || res.type === "opaque") { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return res; };
  // Dữ liệu nét chữ và thư viện ngoài: lấy từ bộ nhớ trước. Trang, CSS, JS, từ vựng: lấy mạng trước để luôn mới.
  if (/strokes\d\.json$/.test(u.pathname) || u.origin !== location.origin)
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(keep)));
  else
    e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(e.request)));
});

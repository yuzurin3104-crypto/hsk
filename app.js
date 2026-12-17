/* Ôn tiếng Trung HSK1–4 — toàn bộ logic trang. Xem CLAUDE.md để biết cấu trúc. */
"use strict";
(function () {

/* ---------- Tiện ích ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shuf = a => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.random() * (k + 1) | 0; [a[k], a[j]] = [a[j], a[k]]; } return a; };
const pad = n => String(n).padStart(2, "0");
const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const parse = s => new Date(s + "T00:00:00");
const today = () => iso(new Date());
const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const WDL = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];
const fmt = d => WD[d.getDay()] + " " + pad(d.getDate()) + "/" + pad(d.getMonth() + 1);
const fmtLong = d => WDL[d.getDay()] + ", " + d.getDate() + "/" + (d.getMonth() + 1);
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2400); }

/* ---------- Trạng thái lưu trong trình duyệt (giữ nguyên key để không mất tiến độ cũ) ---------- */
const KEY = "hsk14";
const S = { std: "n", goal: 3, start: "2026-12-13", end: "2027-01-11", done: {}, known: {}, weak: {}, qmode: "hv", steps: {}, log: {}, wrote: {}, srs: {}, read: {}, mine: {}, xp: 0, assess: [], exams: [], gsrs: {}, wrongq: [], mywords: {}, memo: {}, unk: {}, voice: "", dgoal: 50, cc: "zh", tc: true, rate: 0.8 };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
["done", "known", "weak", "steps", "log", "wrote", "srs", "read", "mine", "gsrs", "mywords", "memo"].forEach(k => { if (!S[k] || typeof S[k] !== "object") S[k] = {}; });
if (!Array.isArray(S.assess)) S.assess = [];
if (!Array.isArray(S.wrongq)) S.wrongq = [];
// Trạng thái đồng bộ tài khoản Google (xem phần Đăng nhập). _t là lúc sửa tiến độ gần nhất, để biết bản nào mới hơn.
const SYNC = { user: null, t: 0, busy: false, err: "" };
function save() {
  S._t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  if (SYNC.user) { clearTimeout(SYNC.h); SYNC.h = setTimeout(() => push().catch(() => { SYNC.err = "Chưa đồng bộ được, thử lại sau."; }), 3000); }
}

/* ---------- Biểu tượng ---------- */
const svg = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const ICON = {
  cal: svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  cards: svg('<rect x="7" y="3" width="13" height="17" rx="3"/><path d="M4 7v11a3 3 0 0 0 3 3h8"/>'),
  check: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
  pen: svg('<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="m14 7 3 3"/>'),
  list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".8"/><circle cx="4.5" cy="12" r=".8"/><circle cx="4.5" cy="18" r=".8"/>'),
  book: svg('<path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5z"/><path d="M12 6v14"/>'),
  link: svg('<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>'),
  read: svg('<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  sound: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  fire: svg('<path d="M12 21c4 0 7-3 7-7 0-4-3-6-4-9-1 2-2 3-3.5 3.5C11 6 10 4 9 3c0 3-4 5-4 11 0 4 3 7 7 7z"/>'),
  pen2: svg('<path d="M4 20l4-1L19 8l-3-3L5 16z"/>')
};
const TABS = [["plan", "Lộ trình", "cal"], ["flashcard", "Thẻ từ", "cards"], ["quiz", "Kiểm tra", "check"], ["write", "Tập viết", "pen"], ["words", "Từ vựng", "list"], ["read", "Đọc", "read"], ["grammar", "Ngữ pháp", "book"], ["sources", "Nguồn", "link"]];
const TITLE = { plan: "Lộ trình", flashcard: "Thẻ từ", quiz: "Kiểm tra", write: "Tập viết", words: "Từ vựng", read: "Đọc & nghe", grammar: "Ngữ pháp", sources: "Nguồn tham khảo" };

/* ---------- Dữ liệu ---------- */
let XT = { confuse: [], measure: [], pic: {}, essay: [], ill: {} };
// Hình minh họa: emoji của câu hỏi tranh, rồi tới bảng minh họa. Từ trừu tượng không có hình.
const picOf = h => XT.pic[h] || XT.ill[h] || "";
const picTag = (h, cls) => picOf(h) ? `<span class="${cls || "wemo"}" aria-hidden="true">${picOf(h)}</span>` : "";
let W = null, G = null, ST = null, RD = {}, RAD = { n: {}, c: {}, d: {} }, EX = {}, HV = {}, tab = "plan", EV = null, BYH = null;
// words.json: { n: [HSK1..4], o: [HSK1..4] }, mỗi từ = [chữ Hán, pinyin, nghĩa Việt, nghĩa Anh]
const lvl = n => W[S.std][n - 1];
const GOALS = { 3: "Ôn HSK1–3 (chuẩn bị lên HSK4)", 5: "Học trước từ mới HSK4", 4: "Ôn cả HSK1–4 (sắp thi HSK4)" };
const levels = () => S.goal == 5 ? [4] : [1, 2, 3, 4].slice(0, S.goal);
const all = () => levels().reduce((a, l) => a.concat(lvl(l)), []);
const everything = () => EV || (EV = [1, 2, 3, 4].reduce((a, l) => a.concat(lvl(l)), []));
const byH = h => { if (!BYH) { BYH = {}; everything().forEach(w => { if (!BYH[w[0]]) BYH[w[0]] = w; }); Object.keys(S.mywords).forEach(h => { if (!BYH[h]) BYH[h] = [h, S.mywords[h][0], S.mywords[h][1], ""]; }); } return BYH[h]; };
const levelOf = h => { for (const l of [1, 2, 3, 4]) if (lvl(l).some(w => w[0] === h)) return l; return 4; };
function resetCache() { EV = null; BYH = null; }
function dropLists() { V.deck = V.quiz = V.wl = null; }

/* ---------- Thanh điệu ---------- */
const TONES = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", "ü": "ǖǘǚǜ" };
const TM = {}; Object.keys(TONES).forEach(v => [...TONES[v]].forEach((c, k) => { TM[c] = k + 1; TM[c.toUpperCase()] = k + 1; }));
const toneOf = s => { for (const c of s) if (TM[c]) return TM[c]; return 5; };
const pyHTML = py => S.tc ? py.split(/\s+/).map(s => `<span class="t${toneOf(s)}">${esc(s)}</span>`).join(" ") : esc(py);
function hzHTML(h, py) { const c = [...h], t = py.split(/\s+/).map(toneOf); if (!S.tc || c.length !== t.length) return esc(h); return c.map((x, k) => `<span class="t${t[k]}">${esc(x)}</span>`).join(""); }
function toneVariants(p) {
  const out = new Set(), ch = [...p];
  ch.forEach((c, k) => { for (const v of Object.keys(TONES)) { const t = TONES[v] + v, idx = t.indexOf(c); if (idx >= 0 && idx < 4) for (let z = 0; z < 5; z++) if (z !== idx) { const cc = ch.slice(); cc[k] = t[z]; out.add(cc.join("")); } } });
  return shuf([...out]).filter(x => x !== p);
}

/* ---------- Phát âm ---------- */
let zhVoice = null, ZV = [];
// Giọng tự nhiên (Natural/Online, Google, Xiaoxiao…) lên trước; giọng robot cũ (Huihui, Kangkang) xuống cuối.
const vScore = x => (/natural|neural|online/i.test(x.name) ? 8 : 0) + (/google/i.test(x.name) ? 4 : 0) + (/xiaoxiao|xiaoyi|yunxi|yunjian|tingting|lili|meijia|yaoyao|yu-shu/i.test(x.name) ? 2 : 0) + (/zh[-_]CN/i.test(x.lang) ? 1 : 0) - (/huihui|kangkang/i.test(x.name) ? 3 : 0);
function pickVoice() {
  try {
    const v = speechSynthesis.getVoices();
    ZV = v.filter(x => /^(zh|cmn)/i.test(x.lang) && !/HK|TW|yue/i.test(x.lang)).sort((a, b) => vScore(b) - vScore(a));
    zhVoice = ZV.filter(x => x.name === S.voice)[0] || ZV[0] || null;
    const b = $("#voice"); b.hidden = !(v.length && !zhVoice);
    b.textContent = "Máy này chưa có giọng đọc tiếng Trung nên nút nghe có thể không kêu. Thêm giọng Trung (Quan Thoại) trong phần cài đặt ngôn ngữ hoặc giọng nói của máy.";
  } catch (e) {}
}
try { speechSynthesis.onvoiceschanged = pickVoice; setTimeout(pickVoice, 900); } catch (e) {}
function say(t) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "zh-CN"; if (zhVoice) u.voice = zhVoice; u.rate = +S.rate || .8; speechSynthesis.speak(u); } catch (e) {} }

/* ---------- Ghi nhận học tập ---------- */
const weakList = () => Object.keys(S.weak).map(byH).filter(Boolean).sort((a, b) => S.weak[b[0]] - S.weak[a[0]]);
/* Ôn ngắt quãng: S.srs[chữ] = [bậc, ngày cần ôn]. Trả lời đúng khi đến hạn thì lên bậc, sai thì về bậc đầu. */
const GAP = [1, 3, 7, 14, 30, 60];
const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
function schedule(h, ok) {
  const c = S.srs[h];
  if (!ok) S.srs[h] = [0, addDays(1)];
  else if (!c) S.srs[h] = [0, addDays(GAP[0])];
  else if (c[1] <= today()) { const b = Math.min(c[0] + 1, GAP.length - 1); S.srs[h] = [b, addDays(GAP[b])]; }
}
// Từ đã thuộc từ trước khi có lịch ôn (chưa có S.srs) cũng tính là đến hạn.
const dueList = () => { const t = today(), seen = {}; return everything().filter(w => { const h = w[0], c = S.srs[h]; if (seen[h]) return false; seen[h] = 1; return c ? c[1] <= t : !!S.known[h]; }).sort((a, b) => (S.srs[a[0]] || ["", ""])[1].localeCompare((S.srs[b[0]] || ["", ""])[1])); };
// Nhật ký theo ngày: h = từ (1 nhớ, 0 còn sai, tính lần sau cùng), wr = chữ đã viết, r = bài đọc và điểm.
function note(k, key, v) { const L = S.log[today()] || (S.log[today()] = { c: 0, q: 0, ok: 0, w: 0 }); (L[k] || (L[k] = {}))[key] = v; }
const markBad = h => { S.weak[h] = (S.weak[h] || 0) + 1; delete S.known[h]; (S.unk || (S.unk = {}))[h] = Date.now(); schedule(h, false); note("h", h, 0); };
const markGood = h => { if (S.weak[h]) { S.weak[h]--; if (!S.weak[h]) delete S.weak[h]; } schedule(h, true); note("h", h, 1); };
function logAct(k, n) { const L = S.log[today()] || (S.log[today()] = { c: 0, q: 0, ok: 0, w: 0 }); L[k] = (L[k] || 0) + (n == null ? 1 : n); }
function streak() {
  const has = d => { const L = S.log[iso(d)]; return L && (L.c || L.q || L.w); };
  const d = new Date(); let n = 0; if (!has(d)) d.setDate(d.getDate() - 1);
  while (has(d)) { n++; d.setDate(d.getDate() - 1); } return n;
}
function accuracy7() { let q = 0, ok = 0; const d = new Date(); for (let k = 0; k < 7; k++) { const L = S.log[iso(d)]; if (L) { q += L.q || 0; ok += L.ok || 0; } d.setDate(d.getDate() - 1); } return q ? Math.round(ok / q * 100) : null; }
// Kết quả từng kỹ năng theo ngày: log[ngày].sk = { kỹ năng: [đúng, tổng] }.
function skillLog(k, ok) { if (!k) return; const L = S.log[today()] || (S.log[today()] = { c: 0, q: 0, ok: 0, w: 0 }), m = L.sk || (L.sk = {}), p = m[k] || (m[k] = [0, 0]); p[1]++; if (ok) p[0]++; }
const modeSkill = m => m === "py" ? "t" : m === "listen" || m === "hear" ? "l" : m === "fill" || m === "order" || m === "mock" ? "g" : "v";
const qSkill = q => q.k === "speak" ? "s" : q.k === "essay" ? "w" : q.k === "dict" ? "l" : q.k === "fill" || q.k === "order" ? "g" : q.k === "type" ? "v"
  : q.k === "choice" ? (V.ex && (V.ex.part === "pair" || V.ex.part === "tone") ? "t" : q.say ? "l" : "g") : q.audio ? "l" : q.k === "passage" ? "r" : "v";
// Học ở tab nào cũng được tính cho ngày hôm nay trên lộ trình.
const todayPlan = () => { const t = today(); return plan().some(p => iso(p.date) === t) ? t : null; };
const todayN = k => (S.log[today()] || {})[k] || 0;
function step(day, k) {
  if (!day) return; const s = S.steps[day] || (S.steps[day] = {});
  if (s[k]) return; s[k] = 1;
  if (s.c && s.t && s.w && !S.done[day]) { S.done[day] = true; toast("Hoàn thành cả ngày! 🎉"); }
  save();
}

/* ---------- Lộ trình ---------- */
const NAME = { new: "Học từ mới", review: "Ôn cả tuần", final: "Tổng ôn" };
function plan() {
  const n = Math.max(7, Math.min(180, Math.round((parse(S.end) - parse(S.start)) / 864e5) + 1));
  const kind = []; for (let d = 0; d < n; d++) kind.push(d >= n - 4 ? "final" : d % 7 === 6 ? "review" : "new");
  const words = all(), slots = kind.filter(k => k === "new").length; let used = 0, s = 0, week = [];
  const gram = levels().reduce((a, l) => a.concat(G[l].map(g => [l, g])), []);
  return kind.map((k, d) => {
    const date = parse(S.start); date.setDate(date.getDate() + d);
    const p = { d, date, k, list: [], g: null };
    if (k === "new") { const to = Math.round((s + 1) * words.length / slots); p.list = words.slice(used, to); p.g = gram[Math.floor(s * gram.length / slots)]; used = to; s++; week = week.concat(p.list); }
    else if (k === "review") { p.list = week; week = []; }
    else { const part = d - (n - 4); const left = words.filter(w => !S.known[w[0]]); p.list = part === 3 ? (left.length ? left : words) : words.filter((_, j) => j % 3 === part); }
    return p;
  });
}
const withWeak = list => { const h = new Set(list.map(w => w[0])); return list.concat(weakList().filter(w => !h.has(w[0])).slice(0, 10)); };

/* ---------- Trạng thái màn hình (không lưu) ---------- */
const V = { open: {}, gx: {}, gord: {}, rq: {}, ord: [], lv: 1, src: "lv", deck: null, dTitle: "", dDay: null, dIdx: null, i: 0, sk: 0, su: 0, quiz: null, q: "", filter: "all", wl: null, wTitle: "", wDay: null, wi: 0, sel: null, resetArm: 0, setOpen: false };

/* ---------- Khung chung ---------- */
function renderNav() {
  $("#nav").innerHTML = TABS.map(t => `<a href="#${t[0]}" class="${tab === t[0] ? "on" : ""}"${tab === t[0] ? ' aria-current="page"' : ""}>${ICON[t[2]]}<span>${t[1]}</span></a>`).join("");
}
function renderTop() {
  const st = streak();
  $("#top").innerHTML = `<div class="brand m-only"><span class="logo">汉</span><b>${TITLE[tab]}</b></div><h1 class="d-only">${TITLE[tab]}</h1>
  <div class="chips"><span class="chip fire" title="Số ngày học liên tiếp">${ICON.fire}${st} ngày</span><span class="chip">${S.std === "n" ? "HSK 3.0" : "HSK 2.0"}</span></div>`;
}
function lvBar() {
  const wl = weakList().length;
  return `<div class="seg">${[1, 2, 3, 4].map(l => `<button class="${V.src === "lv" && V.lv === l ? "on" : ""}" data-act="lv" data-v="${l}">HSK${l}</button>`).join("")}${wl ? `<button class="weak ${V.src === "weak" ? "on" : ""}" data-act="weakset">Hay sai · ${wl}</button>` : ""}</div>`;
}
function ring(frac, label, sub) {
  const C = 2 * Math.PI * 19, f = Math.max(0, Math.min(1, frac));
  return `<svg class="ring" viewBox="0 0 44 44" role="img" aria-label="${esc(label)} ${esc(sub)}"><circle cx="22" cy="22" r="19" fill="none" stroke-width="4" class="rb"/><circle cx="22" cy="22" r="19" fill="none" stroke-width="4" stroke-linecap="round" class="rf" stroke-dasharray="${(f * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 22 22)"/><text x="22" y="22" text-anchor="middle">${esc(label)}</text><text x="22" y="30" text-anchor="middle" class="rs">${esc(sub)}</text></svg>`;
}
const sayBtn = (t, label) => `<button class="${label ? "btn ghost" : "icon-btn"}" data-act="say" data-t="${esc(t)}" aria-label="Nghe">${ICON.sound}${label ? " " + label : ""}</button>`;

/* ---------- Cảnh điện ảnh (vẽ bằng SVG, không dùng ảnh ngoài) ---------- */
const IDIOMS = [
  ["学无止境", "xué wú zhǐ jìng", "Học vô chỉ cảnh", "Việc học không có điểm dừng"],
  ["熟能生巧", "shú néng shēng qiǎo", "Thục năng sinh xảo", "Quen tay hay việc"],
  ["有志者事竟成", "yǒu zhì zhě shì jìng chéng", "Hữu chí giả sự cánh thành", "Có chí thì nên"],
  ["温故知新", "wēn gù zhī xīn", "Ôn cố tri tân", "Ôn cũ để biết mới"],
  ["水滴石穿", "shuǐ dī shí chuān", "Thủy tích thạch xuyên", "Nước chảy đá mòn"],
  ["万事开头难", "wàn shì kāi tóu nán", "Vạn sự khai đầu nan", "Vạn sự khởi đầu nan"]
];
function scene() {
  const d = new Date(), q = IDIOMS[Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5) % IDIOMS.length];
  const bird = (x, y, s) => `<path d="M${x} ${y}q${5 * s} ${-5 * s} ${10 * s} 0q${5 * s} ${-5 * s} ${10 * s} 0"/>`;
  const lamp = x => `<g class="lamp"><path class="cord" d="M${x} 0v60"/><ellipse cx="${x}" cy="74" rx="12" ry="15"/><path class="cord" d="M${x} 89v10"/></g>`;
  return `<section class="scene">
  <svg viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s0"/><stop offset=".55" class="s1"/><stop offset="1" class="s2"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" class="g0"/><stop offset="1" class="g1"/></radialGradient></defs>
    <rect width="800" height="300" fill="url(#sky)"/>
    <g class="stars"><circle cx="90" cy="40" r="1.4"/><circle cx="180" cy="80" r="1"/><circle cx="300" cy="30" r="1.6"/><circle cx="420" cy="62" r="1"/><circle cx="660" cy="36" r="1.3"/><circle cx="740" cy="92" r="1"/></g>
    <g class="orb"><circle cx="560" cy="104" r="92" fill="url(#glow)"/><circle class="sun" cx="560" cy="104" r="34"/></g>
    <g class="birds">${bird(300, 90, 1)}${bird(336, 74, .7)}${bird(268, 112, .6)}</g>
    <path class="m1 drift" d="M-40 200L40 150 90 172 170 96 215 140 250 128 330 190 420 134 470 164 540 120 640 196 720 142 790 176 840 150V300H-40Z"/>
    <path class="mist a" d="M-200 188q120-24 240 0t240 0 240 0 240 0 240 0v26q-120 22-240 0t-240 0-240 0-240 0-240 0Z"/>
    <path class="m2 drift b" d="M-40 236L60 180 120 206 200 160 290 232 380 196 450 224 560 172 610 200 700 164 840 236V300H-40Z"/>
    <g class="pagoda"><path d="M641 196h38v-4l-6-2v-12h7l-9-7h-3v-12h6l-9-7h-1v-11h4l-8-9-8 9h4v11h-1l-9 7h6v12h-3l-9 7h7v12l-6 2Z"/></g>
    <path class="mist b" d="M-200 228q100-20 200 0t200 0 200 0 200 0 200 0 200 0v30H-200Z"/>
    <path class="m3" d="M-40 268Q80 220 190 254T420 250q90-34 180-6t240-22v78H-40Z"/>
    ${lamp(742)}${lamp(776)}
  </svg>
  <div class="s-title" aria-hidden="true"><span class="hz">${q[0]}</span><i class="seal">汉</i></div>
  <div class="s-cap"><div><span class="s-py">${q[1]}</span><b>${q[3]}</b><small>Hán Việt: ${q[2]}</small></div>${sayBtn(q[0])}</div>
</section>`;
}
const petals = () => `<div class="petals" aria-hidden="true">${Array.from({ length: 18 }, (_, k) => `<i style="left:${(k * 37 + 5) % 100}%;animation-delay:${(k % 6) * .25}s;animation-duration:${3 + (k % 4) * .6}s"></i>`).join("")}</div>`;

/* ---------- Màn: Lộ trình ---------- */
// Thẻ đầu trang: trả lời ngay "bây giờ làm gì", cho thấy đã làm được tới đâu.
function todayCard(P) {
  const t = today(), ti = P.findIndex(p => iso(p.date) === t), p = P[ti >= 0 ? ti : t < iso(P[0].date) ? 0 : P.length - 1];
  const st = S.steps[iso(p.date)] || {};
  const left = p.list.filter(w => !S.known[w[0]]).length;
  const steps = [["c", left ? "lesson" : "study", left ? "Học bài: 5 từ mới (còn " + left + ")" : "Ôn " + p.list.length + " thẻ từ"], ["t", "test", "Kiểm tra 20 câu"], ["w", "wday", "Tập viết"]];
  const n = steps.filter(x => st[x[0]]).length, next = steps.find(x => !st[x[0]]), run = streak();
  const week = [6, 5, 4, 3, 2, 1, 0].map(k => { const d = new Date(); d.setDate(d.getDate() - k); const L = S.log[iso(d)], on = L && (L.c || L.q || L.w);
    return `<i class="${on ? "on" : ""}${k ? "" : " now"}"><b>${on ? "✓" : ""}</b>${WD[d.getDay()]}</i>`; }).join("");
  return `<section class="card today-card">
    ${S.seen ? "" : `<div class="intro"><b>Bạn mới vào?</b> Mỗi ngày chỉ cần bấm nút đỏ bên dưới, làm đủ 3 bước là xong. Muốn biết mình yếu chỗ nào thì <button class="linklike" data-act="tab" data-v="quiz">làm bài đánh giá</button> trước. <button class="linklike" data-act="seen">Đã hiểu</button></div>`}
    <h3>${next ? "Việc hôm nay: bước " + (n + 1) + "/3" : "Xong việc hôm nay! 🎉"}</h3>
    <div class="bar"><i style="width:${Math.round(n / 3 * 100)}%"></i></div>
    ${next ? `<button class="btn primary big-go" data-act="${next[1]}" data-v="${p.d}">▶ ${next[2]}</button>`
      : `<p style="margin:10px 0">Bạn đã học ${run} ngày liên tiếp. Mai quay lại để giữ chuỗi nhé.</p><button class="btn ghost big-go" data-act="tab" data-v="read">Còn hứng? Đọc một bài ngắn</button>`}
    ${next ? `<p class="mu" style="font-size:13px;margin:8px 0 0">Học ở tab nào cũng được tính: lật 20 thẻ hoặc học xong 1 bài, làm 10 câu kiểm tra, viết 5 chữ.</p>` : ""}
    <div class="week">${week}</div>
    <p class="mu" style="margin:8px 0 0;font-size:14px">⭐ ${xpToday()}/${dgoal()} điểm hôm nay${xpToday() >= dgoal() ? " ✓" : ""}. ${run ? "Chuỗi " + run + " ngày. " : "Học hôm nay để bắt đầu chuỗi ngày. "}<button class="linklike" data-act="phone">Học trên điện thoại hoặc máy khác?</button></p>
  </section>`;
}
const SKN = { v: "Từ vựng", t: "Thanh điệu", l: "Nghe", r: "Đọc hiểu", g: "Ngữ pháp, đặt câu", w: "Viết chữ", s: "Nói" };
const SKA = {
  v: ["Ôn từ hay sai mỗi ngày, thẻ nào chưa nhớ thì học lại.", "greview", "", "Ôn từ cũ"],
  t: ["Nghe từ rồi đoán dấu thanh, bấm loa đọc nhại theo. Sau đó luyện Âm dễ nhầm.", "xset", "tone", "Nghe thanh điệu"],
  l: ["Nghe chép câu ngắn mỗi ngày. Có thể giảm tốc độ đọc trong Cài đặt.", "xset", "dict", "Nghe chép"],
  r: ["Đọc một bài ngắn mỗi ngày, gặp từ lạ thì bôi đen để tra.", "tab", "read", "Đọc bài"],
  g: ["Xem lại mẫu ngữ pháp và luyện phân biệt từ dễ nhầm.", "xset", "confuse", "Từ dễ nhầm"],
  w: ["Tập viết 5 chữ mỗi ngày, nhìn nét đỏ để viết đúng thứ tự.", "tab", "write", "Tập viết"],
  s: ["Nghe mẫu rồi bấm micro đọc to từng câu, đọc chậm và rõ.", "xset", "speak", "Nói theo"]
};
// Gộp kết quả theo kỹ năng trong n ngày gần nhất.
function skillStats(n) {
  const r = {}, d = new Date();
  for (let k = 0; k < n; k++) { const L = S.log[iso(d)]; if (L && L.sk) Object.keys(L.sk).forEach(x => { const p = r[x] || (r[x] = [0, 0]); p[0] += L.sk[x][0]; p[1] += L.sk[x][1]; }); d.setDate(d.getDate() - 1); }
  return r;
}
function adviceCard(P) {
  const st = skillStats(14), t = today(), keys = Object.keys(SKN);
  const rate = k => st[k] && st[k][1] >= 5 ? st[k][0] / st[k][1] : null;
  const rows = keys.map(k => { const r = rate(k); return `<div class="skr"><span>${SKN[k]}</span><div class="bar ${r === null ? "" : r < .6 ? "sk-lo" : r < .8 ? "sk-mid" : "sk-hi"}"><i style="width:${r === null ? 0 : Math.round(r * 100)}%"></i></div><small>${r === null ? (st[k] ? "chưa đủ" : "chưa luyện") : Math.round(r * 100) + "%"}</small></div>`; }).join("");
  const tips = [];
  const weak = keys.filter(k => rate(k) !== null && rate(k) < .75).sort((a, b) => rate(a) - rate(b));
  weak.slice(0, 2).forEach(k => tips.push(["<b>" + SKN[k] + " đang yếu (" + Math.round(rate(k) * 100) + "% đúng).</b> " + SKA[k][0], SKA[k]]));
  const none = keys.filter(k => !st[k]);
  if (none.length && none.length < keys.length) tips.push(["<b>Chưa luyện " + none.map(k => SKN[k]).join(", ") + " trong 2 tuần.</b> Thi HSK cần đều các kỹ năng.", SKA[none[0]]]);
  const late = P.filter(x => iso(x.date) < t && !S.done[iso(x.date)]).length;
  if (late) tips.push(["<b>Đang trễ " + late + " ngày trên lộ trình.</b> Mỗi ngày làm đủ 3 bước, hoặc đổi ngày kết thúc trong Cài đặt cho vừa sức.", null]);
  const due = P.filter(x => iso(x.date) <= t && x.k === "new").reduce((a, x) => a.concat(x.list), []), miss = due.filter(w => !S.known[w[0]]).length;
  if (miss >= 5) tips.push(["<b>Còn " + miss + " từ của các ngày đã qua chưa thuộc.</b> Học bù trước khi sang từ mới.", null]);
  const wk = Object.keys(S.weak).length; if (wk >= 15) tips.push(["<b>Có " + wk + " từ hay sai.</b> Ôn chúng trước, mỗi lượt 8 từ.", SKA.v]);
  if (S.wrongq.length >= 10) tips.push(["<b>Sổ câu sai có " + S.wrongq.length + " câu.</b> Làm lại cho tới khi đúng.", [0, "xset", "nb", "Sổ câu sai"]]);
  const gd = gramDue().length; if (gd) tips.push(["<b>" + gd + " mẫu ngữ pháp tới hạn ôn.</b>", [0, "xset", "gram", "Ôn ngữ pháp"]]);
  const ex = (S.exams || []).slice(-1)[0], day = P.findIndex(x => iso(x.date) === t);
  if (day >= 7 && (!ex || (parse(t) - parse(ex.d)) / 864e5 > 7)) tips.push(["<b>Hơn 1 tuần chưa thi thử.</b> Làm 1 đề để biết mình đang ở đâu.", [0, "tab", "quiz", "Thi thử"]]);
  const total = keys.reduce((a, k) => a + (st[k] ? st[k][1] : 0), 0);
  if (!total) return `<section class="card advice"><h3>Bạn đang yếu ở đâu?</h3><p class="mu">Chưa có dữ liệu. Học và làm bài vài hôm, app sẽ chấm từng kỹ năng và đưa lời khuyên ở đây.</p></section>`;
  return `<section class="card advice"><h3>Bạn đang yếu ở đâu?</h3><p class="mu" style="margin:4px 0 8px;font-size:14px">Tính từ ${total} câu và lượt luyện trong 14 ngày qua.</p>${rows}
    <h4>Lời khuyên</h4>${tips.length ? `<ul class="tips">${tips.slice(0, 4).map(x => `<li>${x[0]}${x[1] ? ` <button class="linklike" data-act="${x[1][1]}" data-v="${x[1][2]}">${x[1][3]} ›</button>` : ""}</li>`).join("")}</ul>` : '<p class="mu">Các kỹ năng đều ổn. Giữ nhịp mỗi ngày và thử đề thi thử.</p>'}</section>`;
}
function diaryCard() {
  const t = today(), d = V.hday || t, L = S.log[d] || {}, date = parse(d), h = L.h || {};
  const words = v => Object.keys(h).filter(k => h[k] === v).map(byH).filter(Boolean);
  const group = (name, list) => list.length ? `<div class="info"><b>${name} (${list.length})</b><div class="dchips">${list.map(w => `<button class="tok" data-act="say" data-t="${esc(w[0])}"><span class="hz">${esc(w[0])}</span> <small>${esc(w[2])}</small></button>`).join("")}</div><details><summary>Xem pinyin, Hán Việt</summary>${list.map(wordRow).join("")}</details></div>` : "";
  const st = S.steps[d] || {}, done = [["c", "học từ"], ["t", "kiểm tra"], ["w", "tập viết"]].filter(x => st[x[0]]).map(x => x[1]);
  const wr = Object.keys(L.wr || {}), rd = Object.keys(L.r || {});
  const tests = (S.exams || []).filter(x => x.d === d).map(x => `<div>Thi thử HSK${+x.lv}: <b>${+x.total}/${+x.max}</b> ${x.pass ? "✓ Đạt" : "✗ Chưa đạt"}</div>`)
    .concat((S.assess || []).filter(x => x.d === d).map(x => `<div>Đã làm bài đánh giá năng lực HSK${+x.lv}</div>`)).join("");
  const any = L.c || L.q || L.w || rd.length || tests || done.length;
  return `<section class="card diary"><div class="dnav"><button class="icon-btn" data-act="hday" data-v="-1" aria-label="Ngày trước">‹</button><h3>Đã học ${d === t ? "hôm nay" : "ngày " + date.getDate() + "/" + (date.getMonth() + 1)}</h3><button class="icon-btn" data-act="hday" data-v="1" aria-label="Ngày sau"${d >= t ? " disabled" : ""}>›</button></div>
  ${any ? `<div class="parts"><div><b>${Object.keys(h).length || "–"}</b><small>từ đã đụng tới</small></div><div><b>${L.q ? (L.ok || 0) + "/" + L.q : "–"}</b><small>câu đúng</small></div><div><b>${L.w || "–"}</b><small>chữ đã viết</small></div></div>
  ${done.length ? `<p class="mu">Xong bước: ${done.join(", ")}.</p>` : ""}
  ${group("Đã nhớ", words(1))}${group("Còn sai, cần ôn", words(0))}
  ${wr.length ? `<div class="info"><b>Đã tập viết</b><div class="hz">${wr.map(esc).join("　")}</div></div>` : ""}
  ${rd.length ? `<div class="info"><b>Bài đọc đã làm</b>${rd.map(k => `<div>${esc(k)}: ${esc(L.r[k])}</div>`).join("")}</div>` : ""}
  ${tests ? `<div class="info"><b>Kiểm tra lớn</b>${tests}</div>` : ""}
  ${!L.h && (L.c || L.q) ? '<p class="mu" style="font-size:13px">Ngày này chỉ còn số lượt, danh sách từ được ghi từ bản cập nhật mới.</p>' : ""}`
  : `<p class="mu">${d > t ? "Chưa tới ngày này." : "Ngày này chưa học gì."}</p>`}</section>`;
}
function viewPlan() {
  const P = plan(), t = today(), N = P.length;
  const ti = P.findIndex(p => iso(p.date) === t);
  if (V.sel == null || V.sel >= N) V.sel = ti >= 0 ? ti : (t < iso(P[0].date) ? 0 : N - 1);
  const p = P[V.sel], pd = iso(p.date), st = S.steps[pd] || {}, done = !!S.done[pd];
  const doneN = P.filter(x => S.done[iso(x.date)]).length;
  const late = P.filter(x => iso(x.date) < t && !S.done[iso(x.date)]);
  const rel = pd === t ? "Hôm nay" : pd < t ? "Đã qua" : "Sắp tới";
  const note = t < iso(P[0].date) ? `Lộ trình bắt đầu ${fmt(P[0].date)}.` : t > iso(P[N - 1].date) ? "Bạn đã đi hết lộ trình. Đổi ngày trong Cài đặt để bắt đầu vòng mới." : "";
  const words = all(), known = words.filter(w => S.known[w[0]]).length;
  const perDay = Math.round(words.length / Math.max(1, P.filter(x => x.k === "new").length));
  const wN = Math.min(5, p.list.length), wl = weakList();
  const stepBtn = (k, act, label, sub, n) => `<button class="step ${st[k] ? "ok" : ""}" data-act="${act}" data-v="${p.d}"><span class="sn">${st[k] ? "✓" : n}</span><span class="st"><b>${label}</b><small>${sub}</small></span><span class="go">›</span></button>`;

  const due = dueList().length, rv = reviewList().length;
  const review = rv ? `<section class="card due"><div><b>Ôn từ cũ · ${rv} từ</b><small>Từ hay sai và từ đến hạn, mỗi lượt 8 từ${due ? ` · <button class="linklike" data-act="review">lật thẻ ${due} từ đến hạn</button>` : ""}</small></div><button class="btn primary" data-act="greview">🐼 Ôn ngay</button></section>` : "";
  const hero = `<section class="hero">
    <div class="hero-row"><div><div class="eyebrow">${rel} · ${fmtLong(p.date)}</div><h2>Ngày ${p.d + 1}<span class="of"> / ${N}</span></h2><span class="kind k-${p.k}">${NAME[p.k]} · ${p.list.length} từ</span></div>${ring(doneN / N, doneN + "/" + N, "ngày xong")}</div>
    ${p.g ? `<div class="gram"><span class="tag">Ngữ pháp hôm nay · HSK${p.g[0]}</span><b>${esc(p.g[1][0])}</b><span class="hz">${esc(p.g[1][1])}</span><span class="mu">${esc(p.g[1][2])}</span></div>` : ""}
    <div class="steps">
      ${stepBtn("c", "study", "Học thẻ", p.list.length + " từ" + (p.k === "new" && wl.length ? " + tối đa 10 từ hay sai" : "") + " · lật thẻ và tự đánh giá", 1)}
      ${stepBtn("t", "test", "Kiểm tra", "20 câu · đổi kiểu câu hỏi trong mục Kiểm tra", 2)}
      ${stepBtn("w", "wday", "Tập viết", "Viết ít nhất " + wN + " từ theo đúng thứ tự nét", 3)}
    </div>
    <div class="hero-foot"><button class="btn ${done ? "good" : "ghost"}" data-act="done" data-v="${pd}">${done ? "✓ Đã hoàn thành" : "Đánh dấu hoàn thành"}</button><span class="mu">${note || "Làm đủ 3 bước, ngày sẽ tự đánh dấu xong."}</span></div>
  </section>`;

  const cal = `<section class="card"><div class="sec-h"><h3>Lịch ${N} ngày</h3><div class="legend"><i class="k-new"></i>Học mới<i class="k-review"></i>Ôn tuần<i class="k-final"></i>Tổng ôn</div></div>
    <div class="cal">${P.map(x => { const d = iso(x.date); const cls = ["cd", "k-" + x.k, S.done[d] ? "done" : d < t ? "late" : "", d === t ? "today" : "", x.d === V.sel ? "sel" : ""].join(" "); return `<button class="${cls}" data-act="sel" data-v="${x.d}" aria-label="Ngày ${x.d + 1}, ${fmt(x.date)}, ${NAME[x.k]}"><small>${WD[x.date.getDay()]}</small><b>${x.date.getDate()}</b></button>`; }).join("")}</div>
    ${late.length ? `<p class="warn" style="margin:12px 0 0">Còn nợ ${late.length} ngày (ô viền đỏ). Bấm vào ô để học bù.</p>` : ""}</section>`;

  const ms = P.filter(x => x.k === "review").map((x, j) => [x, `Ôn và kiểm tra tuần ${j + 1}`]).concat([[P[N - 4], "Bắt đầu tổng ôn toàn bộ"], [P[N - 1], "Về đích: chỉ ôn các từ chưa thuộc"]]);
  const mile = `<section class="card"><h3>Các mốc</h3><ol class="tl">${ms.map(m => `<li class="${S.done[iso(m[0].date)] ? "done" : ""}"><span class="dot"></span><b>${fmt(m[0].date)}</b> · ${m[1]}</li>`).join("")}</ol></section>`;

  const acc = accuracy7();
  const stats = `<section class="card"><h3>Tiến độ</h3>
    <div class="stats"><div><b>${known}</b><small>/ ${words.length} từ đã thuộc</small></div><div><b>${streak()}</b><small>ngày học liên tiếp</small></div><div><b>${acc == null ? "–" : acc + "%"}</b><small>trả lời đúng (7 ngày)</small></div><div><b>${wl.length}</b><small>từ hay sai</small></div></div>${chart30()}
    ${levels().map(l => { const L = lvl(l), k = L.filter(w => S.known[w[0]]).length; return `<div class="lvbar"><span>HSK${l}</span><div class="bar"><i style="width:${(k / L.length * 100).toFixed(1)}%"></i></div><small>${k}/${L.length}</small></div>`; }).join("")}
    ${wl.length ? `<div class="row" style="margin-top:12px"><button class="btn ghost" data-act="weakstudy">Học từ hay sai</button><button class="btn ghost" data-act="weaktest">Kiểm tra từ hay sai</button></div>` : ""}</section>`;

  const set = `<details class="card set"${V.setOpen ? " open" : ""}><summary><h3>Cài đặt & sao lưu</h3></summary>
    <label>Mục tiêu<select id="goal">${Object.keys(GOALS).map(k => `<option value="${k}"${S.goal == k ? " selected" : ""}>${GOALS[k]}</option>`).join("")}</select></label>
    <label>Bộ từ vựng<select id="std"><option value="n"${S.std === "n" ? " selected" : ""}>Chuẩn mới HSK 3.0 (thi từ 13/12/2026)</option><option value="o"${S.std === "o" ? " selected" : ""}>Chuẩn cũ HSK 2.0 (giáo trình cũ)</option></select></label>
    <div class="two"><label>Bắt đầu<input type="date" id="st" value="${S.start}"></label><label>Kết thúc<input type="date" id="en" value="${S.end}"></label></div>
    <p class="mu" style="margin:8px 0 0">${words.length} từ · khoảng ${perDay} từ mỗi ngày học${perDay > 60 ? ` · <span class="warn">khá nặng, nên lùi ngày kết thúc</span>` : ""}</p>
    <label class="chk"><input type="checkbox" id="tc"${S.tc ? " checked" : ""}> Tô màu chữ theo thanh điệu <span class="t1">1</span> <span class="t2">2</span> <span class="t3">3</span> <span class="t4">4</span> <span class="t5">nhẹ</span></label>
    <label>Mục tiêu điểm mỗi ngày<select id="dg">${[20, 50, 100, 200].map(n => `<option value="${n}"${dgoal() === n ? " selected" : ""}>${n} điểm</option>`).join("")}</select></label>
    <label>Tốc độ đọc: <span id="rv">${S.rate}</span><input type="range" id="rate" min="0.5" max="1.1" step="0.1" value="${S.rate}"></label>
    ${ZV.length > 1 ? `<label>Giọng đọc (chọn giọng dễ nghe nhất)<select id="vsel">${ZV.map(x => `<option${zhVoice === x ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : ""}
    <h4>Nhắc học mỗi ngày</h4><p class="mu" style="margin:4px 0 8px">Tải một lịch nhắc rồi mở bằng ứng dụng Lịch trên điện thoại hoặc máy tính. Nhắc đến ngày kết thúc lộ trình.</p>
    <div class="row"><input type="time" id="rmt" value="20:00" aria-label="Giờ nhắc"><button class="btn ghost" data-act="remind">Tải lịch nhắc</button></div>
    <h4>Học khi không có mạng</h4><p class="mu" style="margin:4px 0 8px">Trang, từ vựng và bài luyện tự lưu sau lần mở đầu. Nét chữ để tập viết thì nặng hơn (HSK1–4 khoảng 4,3 MB), chỉ lưu cấp nào đã mở. Bấm để lưu sẵn cả bốn cấp, nên dùng Wi-Fi.</p>
    <div class="row"><button class="btn ghost" data-act="offline">Tải sẵn nét chữ HSK1–4</button></div>
    <h4>Sao lưu tiến độ</h4><p class="mu" style="margin:4px 0 8px">Tiến độ lưu trên trình duyệt này${FB ? ", và lên tài khoản Google nếu bạn đăng nhập" : ""}. Muốn chuyển máy mà không đăng nhập: chép mã rồi dán vào máy kia.</p>
    <div class="row"><button class="btn ghost" data-act="backup">Chép mã sao lưu</button></div>
    <textarea id="rs" rows="2" placeholder="Dán mã sao lưu vào đây"></textarea>
    <div class="row" style="margin-top:8px"><button class="btn ghost" data-act="restore">Khôi phục</button><button class="btn ghost danger" data-act="reset">${V.resetArm ? "Bấm lần nữa để xóa hết" : "Xóa toàn bộ tiến độ"}</button></div></details>`;

  return `${todayCard(P)}${scene()}<div class="grid2"><div>${review}${hero}${cal}</div><div>${syncCard()}${adviceCard(P)}${diaryCard()}${stats}${badgeCard()}${mile}${set}</div></div>`;
}
function bindPlan() {
  const on = (id, f) => { const el = $("#" + id); if (el) el.onchange = f; };
  on("goal", e => { S.goal = +e.target.value; save(); render(); });
  on("std", e => { S.std = e.target.value; resetCache(); dropLists(); save(); render(); });
  const range = (start, end) => {
    const n = Math.round((parse(end) - parse(start)) / 864e5) + 1;
    if (n >= 7 && n <= 180) { S.start = start; S.end = end; V.sel = null; save(); } else toast("Lộ trình phải dài từ 7 đến 180 ngày");
    render();
  };
  on("st", e => range(e.target.value, S.end));
  on("en", e => range(S.start, e.target.value));
  on("tc", e => { S.tc = e.target.checked; save(); });
  on("dg", e => { S.dgoal = +e.target.value; save(); render(); });
  const d = $("details.set"); if (d) d.ontoggle = () => { V.setOpen = d.open; };
  const r = $("#rate"); if (r) r.oninput = e => { S.rate = +e.target.value; $("#rv").textContent = S.rate; save(); };
  const vs = $("#vsel"); if (vs) vs.onchange = e => { S.voice = e.target.value; save(); pickVoice(); say("你好，我们一起学中文吧。"); };
}

/* ---------- Màn: Thẻ từ ---------- */
const todo = list => list.filter(w => !S.known[w[0]]);
function startDeck(list, title, dayIso, dayIdx, skip) { V.full = list; V.deck = shuf(skip ? todo(list) : list); V.dTitle = title; V.dDay = dayIso || null; V.dIdx = dayIdx == null ? null : dayIdx; V.i = 0; V.sk = 0; V.su = 0; go("flashcard"); }
function viewCard() {
  if (V.ls) return lessonScreen();
  if (!V.deck) { V.full = lvl(V.lv); V.deck = shuf(todo(V.full)); V.dTitle = "HSK" + V.lv; V.dDay = null; V.i = 0; V.sk = V.su = 0; }
  const w = V.deck[V.i], n = V.deck.length;
  const skipped = V.full.filter(x => V.deck.indexOf(x) < 0).length;
  const allBtn = skipped ? `<button class="btn ghost" data-act="deckall">Ôn lại tất cả ${V.full.length} từ</button>` : "";
  if (!w) {
    if (V.dDay) step(V.dDay, "c"); else if (n) step(todayPlan(), "c");
    return lvBar() + `${n ? petals() : ""}<section class="card center"><div style="font-size:48px">🎉</div><h2>${n ? `Xong ${n} lượt thẻ` : "Bạn đã thuộc hết bộ này"}</h2>${n ? `<p class="mu">Đã nhớ ${V.sk} · Chưa nhớ ${V.su}</p>` : ""}<div class="row c">${n ? `<button class="btn ghost" data-act="again">Học lại bộ này</button>` : ""}${allBtn}${V.dIdx != null ? `<button class="btn primary" data-act="test" data-v="${V.dIdx}">Kiểm tra ngay</button>` : `<button class="btn primary" data-act="tab" data-v="quiz">Làm kiểm tra</button>`}</div></section>`;
  }
  return lvBar() + `<button class="btn primary go3" data-act="lessonlv" style="margin:0 0 12px">🐼 Học từ mới theo bài (5 từ)</button><div class="deck-h"><span>${esc(V.dTitle)}</span><span>${V.i + 1} / ${n}</span></div><div class="bar"><i style="width:${(V.i / n * 100).toFixed(1)}%"></i></div>
  <div class="flip" data-act="flip" role="button" tabindex="0" aria-label="Lật thẻ"><div class="fi">
    <div class="face front"><div class="hz xl">${esc(w[0])}</div><div class="hint">Chạm để lật</div></div>
    <div class="face back">${picTag(w[0], "wpic")}<div class="hz lg">${hzHTML(w[0], w[1])}</div><div class="py">${pyHTML(w[1])}</div><div class="vn">${esc(w[2])}</div>${hvLine(w)}${radLine(w)}<div class="en">${esc(w[3] || "")}</div></div>
  </div></div>
  <div class="acts">${sayBtn(w[0])}<button class="btn bad" data-act="mark" data-v="0">Chưa nhớ</button><button class="btn good" data-act="mark" data-v="1">Đã nhớ ✓</button><button class="icon-btn" data-act="writeone" aria-label="Tập viết từ này">${ICON.pen2}</button></div>
  ${sentenceBox(w)}
  <p class="keys d-only"><kbd>Space</kbd> lật thẻ · <kbd>1</kbd> chưa nhớ · <kbd>2</kbd> đã nhớ · <kbd>S</kbd> nghe</p>${skipped ? `<p class="mu center">Đang bỏ qua ${skipped} từ đã thuộc.</p><div class="row c">${allBtn}</div>` : ""}`;
}

/* ---------- Màn: Kiểm tra ---------- */
const QM = { hv: ["Chữ → nghĩa", "Nhìn chữ Hán, chọn nghĩa"], vh: ["Nghĩa → chữ", "Đọc nghĩa, chọn chữ Hán"], listen: ["Nghe", "Nghe đọc, chọn chữ đúng"], py: ["Thanh điệu", "Chọn pinyin có dấu đúng"], type: ["Gõ từ", "Đọc nghĩa, gõ chữ Hán hoặc pinyin"], fill: ["Điền từ", "Chọn từ còn thiếu trong câu"], order: ["Xếp câu", "Chạm các từ theo đúng thứ tự"], hear: ["Nghe câu", "Nghe cả câu, chọn nghĩa đúng"], mock: ["Trộn câu", "Nghe, điền từ, xếp câu trong một lượt"] };
const isSentence = m => m === "fill" || m === "order" || m === "hear" || m === "mock";
const isPunct = t => /^[，。？！]$/.test(t);
const sentText = x => x[0].replace(/ /g, "");
function startQuiz(list, title, dayIso, dayIdx) {
  if (!list.length) return toast("Không có từ để kiểm tra");
  const A = all();
  V.quiz = { mode: isSentence(S.qmode) ? "hv" : S.qmode, t: title, items: shuf(list).slice(0, 20), pool: A.length > 40 ? A : everything(), n: 0, ok: 0, wrong: [], pick: null, list, day: dayIso || null, idx: dayIdx == null ? null : dayIdx, played: 0 };
  makeOpts(); go("quiz");
}
function startSentences(lv) {
  const mock = S.qmode === "mock", items = shuf(ST[lv]).slice(0, mock ? 25 : 10);
  V.quiz = { kind: S.qmode, mode: S.qmode, lv, t: "HSK" + lv, items, n: 0, ok: 0, wrong: [], pick: null, day: null, played: 0 };
  // Thi thử: 40% nghe, 40% điền từ, còn lại xếp câu; nghe trước như đề thật.
  if (mock) { const k = Math.round(items.length * .4); V.quiz.parts = items.map((x, j) => j < k ? "hear" : j < 2 * k ? "fill" : "order"); V.quiz.score = {}; V.quiz.start = Date.now(); }
  makeOpts(); go("quiz");
}
/* ---------- Đánh giá năng lực ---------- */
// Mỗi kỹ năng: kiểu câu dùng để đo, bài nên làm khi còn yếu và khi đã mạnh.
const SKILLS = [
  { name: "Từ vựng", modes: ["hv", "vh"], weak: ["hv", "Mỗi ngày học một ít thẻ từ, làm mục “Ôn hôm nay” để khỏi quên, rồi luyện lại Chữ → nghĩa."], strong: ["type", "Tự nhớ ra từ mà không cần đáp án để chọn: luyện Gõ từ."] },
  { name: "Thanh điệu", modes: ["py"], weak: ["py", "Để ý màu thanh điệu trên chữ, bấm loa nghe rồi đọc nhại theo từng từ."], strong: ["listen", "Chuyển sang phân biệt bằng tai: luyện kiểu Nghe."] },
  { name: "Nghe", modes: ["listen", "hear"], weak: ["listen", "Nghe từng từ cho quen trước, rồi mới nghe cả câu. Có thể giảm tốc độ đọc trong Cài đặt."], strong: ["hear", "Tăng tốc độ đọc trong Cài đặt rồi luyện Nghe câu."] },
  { name: "Dùng từ trong câu", modes: ["fill"], weak: ["fill", "Đọc lại mẫu câu ở mục Ngữ pháp, luyện Điền từ, câu nào sai thì đọc to cả câu."], strong: ["mock", "Thử sức với kiểu Trộn câu hoặc Đề thi thử."] },
  { name: "Trật tự câu", modes: ["order"], weak: ["order", "Nhớ khung câu: ai – khi nào – ở đâu – làm gì. Luyện Xếp câu và xem mục Ngữ pháp."], strong: ["mock", "Thử sức với kiểu Trộn câu hoặc Đề thi thử."] }
];
const skillScore = score => SKILLS.map(s => s.modes.reduce((t, m) => { const p = score[m] || [0, 0]; return [t[0] + p[0], t[1] + p[1]]; }, [0, 0]));
const grade = r => r >= .8 ? ["good", "Điểm mạnh"] : r >= .5 ? ["mid", "Cần luyện thêm"] : ["low", "Điểm yếu"];
function startAssess(lv) {
  const W4 = lvl(lv), w = shuf(W4).slice(0, 16), s = shuf(ST[lv]).slice(0, 14);
  const parts = "hv hv hv hv vh vh vh vh py py py py py listen listen listen hear hear hear hear fill fill fill fill fill fill order order order order".split(" ");
  V.quiz = { assess: true, lv, mode: parts[0], t: "Đánh giá HSK" + lv, items: w.concat(s), parts, pool: W4, score: {}, start: Date.now(), n: 0, ok: 0, wrong: [], pick: null, day: null, played: 0 };
  makeOpts(); go("quiz");
}
const lastAssess = (lv, skip) => S.assess.filter(h => h && h.s && h.lv === lv && h.std === S.std).slice(skip ? -1 - skip : -1)[0];
const drillBtn = (mode, cls) => `<button class="btn ${cls}" data-act="drill" data-v="${mode}">Luyện ${QM[mode][0]}</button>`;
function reportView(Q) {
  const sc = skillScore(Q.score), prev = S.assess.filter(h => h && h.s && h.lv === Q.lv && h.std === S.std).slice(-2, -1)[0];
  const rows = SKILLS.map((k, i) => ({ k, ok: sc[i][0], n: sc[i][1], r: sc[i][0] / sc[i][1], old: prev && prev.s[i] && prev.s[i][1] ? prev.s[i][0] / prev.s[i][1] : null })).sort((a, b) => a.r - b.r);
  const todo = rows.filter(x => x.r < .8);
  return `<section class="card"><h3>Điểm mạnh và điểm yếu</h3><p class="mu" style="margin:6px 0 0">${todo.length ? "Nên luyện trước: <b>" + todo.slice(0, 2).map(x => x.k.name).join(", ") + "</b>." : "Cả năm kỹ năng đều tốt. Hãy thử cấp cao hơn hoặc Đề thi thử."}</p>
  ${rows.map(x => { const g = grade(x.r), tip = x.r >= .8 ? x.k.strong : x.k.weak, d = x.old === null ? null : Math.round((x.r - x.old) * 100);
    return `<div class="skill ${g[0]}"><div class="skill-h"><b>${x.k.name}</b><span>${g[1]}</span></div><div class="bar"><i style="width:${Math.round(x.r * 100)}%"></i></div>
    <small class="mu">Đúng ${x.ok}/${x.n}${d === null ? "" : d === 0 ? " · bằng lần trước" : " · " + (d > 0 ? "tăng " : "giảm ") + Math.abs(d) + "% so với lần trước"}</small><p>${tip[1]}</p>${drillBtn(tip[0], x.r >= .8 ? "ghost" : "primary")}</div>`; }).join("")}
  <p class="mu" style="font-size:13px">Mỗi kỹ năng chỉ có vài câu nên kết quả để tham khảo. Máy không có giọng tiếng Trung thì bỏ qua phần Nghe.</p></section>`;
}
function assessCard() {
  const h = lastAssess(V.lv);
  let last = "";
  if (h) {
    const low = SKILLS.map((k, i) => ({ k, r: h.s[i] && h.s[i][1] ? h.s[i][0] / h.s[i][1] : 1 })).sort((a, b) => a.r - b.r)[0];
    last = `<p class="mu" style="margin:10px 0 8px">Lần gần nhất (${esc(String(h.d).slice(8))}/${esc(String(h.d).slice(5, 7))}): ${low.r < .8 ? "yếu nhất là <b>" + low.k.name + "</b>" : "cả năm kỹ năng đều tốt"}.</p>${low.r < .8 ? drillBtn(low.k.weak[0], "ghost") : ""}`;
  }
  return `<section class="card"><h3>Đánh giá năng lực HSK${V.lv}</h3><p class="mu" style="margin:6px 0 10px">30 câu, khoảng 10 phút, không có gợi ý. Xong sẽ chỉ ra điểm mạnh, điểm yếu và bài nên luyện.</p><button class="btn primary" style="width:100%" data-act="assess">Bắt đầu đánh giá</button>${last}</section>`;
}
function makeOpts() {
  const Q = V.quiz, a = Q.items[Q.n]; if (!a) return; Q.pick = null; Q.played = 0; Q.opts = null; Q.right = false; Q.hint = false; Q.hide = []; Q.draft = "";
  if (Q.parts) Q.mode = Q.parts[Q.n];
  if (Q.mode === "type") return;
  if (Q.mode === "hear") { Q.ans = a[1]; Q.opts = shuf([a[1]].concat(shuf(ST[Q.lv].filter(x => x[1] !== a[1])).slice(0, 3).map(x => x[1]))); return; }
  if (Q.mode === "fill") { Q.ans = a[0].split(" ")[a[2]]; Q.opts = shuf([Q.ans].concat(a[3])); return; }
  if (Q.mode === "order") {
    const tok = a[0].split(" "), idx = tok.map((t, k) => k).filter(k => !isPunct(tok[k]));
    let mix = shuf(idx); for (let z = 0; z < 5 && mix.join() === idx.join(); z++) mix = shuf(idx);
    Q.tiles = mix; Q.line = []; return;
  }
  if (Q.mode === "py") {
    let v = toneVariants(a[1]).slice(0, 3);
    if (v.length < 3) v = v.concat(shuf(Q.pool.filter(w => w[1] !== a[1] && v.indexOf(w[1]) < 0)).slice(0, 3 - v.length).map(w => w[1]));
    Q.opts = shuf([a[1]].concat(v)); Q.ans = a[1]; return;
  }
  const same = w => Q.mode === "listen" && w[1].replace(/\s/g, "").toLowerCase() === a[1].replace(/\s/g, "").toLowerCase();
  const o = shuf(Q.pool.filter(w => w[2] !== a[2] && w[0] !== a[0] && !same(w))).slice(0, 3);
  Q.opts = shuf([a].concat(o)); Q.ans = a;
}
function viewQuiz() {
  const Q = V.quiz;
  if (!Q && V.ex) return examView();
  const modes = `<div class="modes">${Object.keys(QM).map(k => `<button class="mode ${S.qmode === k ? "on" : ""}" data-act="qm" data-v="${k}"><b>${QM[k][0]}</b><small>${QM[k][1]}</small></button>`).join("")}</div>`;
  if (!Q) return lvBar() + (V.src === "weak" ? "" : examCard() + moreCard() + assessCard()) + `<section class="card"><h3>Chọn kiểu câu hỏi</h3>${modes}<button class="btn primary" style="width:100%" data-act="qstart">${isSentence(S.qmode) ? "Làm " + (S.qmode === "mock" ? Math.min(25, ST[V.lv].length) : 10) + " câu HSK" + V.lv : V.src === "weak" ? "Kiểm tra từ hay sai" : "Làm 20 câu HSK" + V.lv}</button></section>`;
  const a = Q.items[Q.n];
  if (!a) {
    if (Q.day) step(Q.day, "t"); else if (Q.items.length >= 10) step(todayPlan(), "t");
    const pct = Q.ok / Q.items.length;
    return `${pct >= .7 ? petals() : ""}<section class="card center">${ring(pct, Math.round(pct * 100) + "%", Q.ok + "/" + Q.items.length + " câu")}<h2 style="margin-top:8px">${pct >= .9 ? "Xuất sắc!" : pct >= .7 ? "Tốt lắm!" : pct >= .5 ? "Cố thêm chút nữa" : "Cần ôn lại"}</h2>
      ${Q.parts && !Q.assess ? `<div class="parts">${Object.keys(Q.score).map(k => `<div><b>${Q.score[k][0]}/${Q.score[k][1]}</b><small>${QM[k][0]}</small></div>`).join("")}</div><p class="mu">Thời gian làm: ${Math.floor(Q.secs / 60)} phút ${Q.secs % 60} giây</p>` : ""}
      ${Q.hinted ? `<p class="mu">Dùng gợi ý: ${Q.hinted} câu.</p>` : ""}
      ${Q.wrong.length ? `<p class="mu">${Q.assess ? "Từ sai đã vào danh sách \"Hay sai\". Các câu sai xem bên dưới." : Q.lv ? "Xem lại các câu sai bên dưới." : "Các từ sai đã vào danh sách \"Hay sai\" để ôn lại."}</p>` : ""}</section>
      ${Q.assess ? reportView(Q) : ""}
      ${Q.wrong.length ? `<section class="card"><h3>${Q.assess ? "Câu và từ" : Q.lv ? "Câu" : "Từ"} trả lời sai</h3>${Q.wrong.map(x => typeof x[2] === "number" ? sentRow(x) : wordRow(x)).join("")}</section>` : ""}
      <div class="row c">${Q.day && Q.idx != null ? `<button class="btn primary" data-act="wday" data-v="${Q.idx}">Bước tiếp: Tập viết →</button>` : ""}<button class="btn ghost" data-act="qre">Làm lại</button>${Q.wrong.some(x => typeof x[2] !== "number") ? `<button class="btn ghost" data-act="qwrong">Học lại từ sai</button>` : ""}<button class="btn primary" data-act="qnew">Bài khác</button></div>`;
  }
  const mode = Q.mode, ansd = Q.pick !== null, big = mode !== "hv";
  const body = isSentence(mode) || mode === "type" ? null : true;
  const prompt = mode === "hv" || mode === "py" ? `<div class="hz xl">${esc(a[0])}</div>` : mode === "vh" ? `<div class="vn">${esc(a[2])}</div><div class="en">${esc(a[3] || "")}</div>` : `<button class="btn primary" data-act="say" data-t="${esc(a[0])}" style="font-size:20px;padding:18px 28px">${ICON.sound} Nghe lại</button>`;
  const label = o => mode === "py" ? esc(o) : mode === "hv" ? esc(o[2]) : `<span class="hz">${esc(o[0])}</span>`;
  return `<div class="deck-h"><span>${esc(Q.t)} · ${QM[mode][0]}</span><span>Câu ${Q.n + 1}/${Q.items.length} · đúng ${Q.ok}</span><button class="pill" data-act="qnew">✕ Thoát</button></div><div class="bar"><i style="width:${(Q.n / Q.items.length * 100).toFixed(1)}%"></i></div>
  <section class="card" style="margin-top:14px">${body ? `<div class="q-prompt">${prompt}</div>
  <div class="opts">${Q.opts.map((o, j) => `<button class="opt ${big ? "big" : ""} ${!ansd ? "" : o === Q.ans ? "g" : j === Q.pick ? "b" : ""}" data-act="pick" data-v="${j}"${ansd || Q.hide.indexOf(j) >= 0 ? " disabled" : ""}><span class="k">${j + 1}</span>${label(o)}</button>`).join("")}</div>` : mode === "type" ? typeBody(Q, a, ansd) : mode === "fill" ? fillBody(Q, a, ansd) : mode === "hear" ? hearBody(Q, a, ansd) : orderBody(Q, a, ansd)}
  ${ansd ? explain(Q, a) : hintBox(Q, a)}</section>
  <p class="keys d-only">${mode === "type" || mode === "order" ? "" : "<kbd>1</kbd>–<kbd>4</kbd> chọn đáp án · "}<kbd>Enter</kbd> câu tiếp</p>`;
}
/* Gợi ý: mỗi kiểu câu hỏi giúp một cách. Điền từ, Thanh điệu bỏ bớt 2 đáp án sai; Xếp câu đặt hộ ô tiếp theo. */
function hintText(Q, a) {
  if (Q.mode === "hear") return `<span class="hz sent">${esc(sentText(a))}</span>`;
  if (Q.mode === "fill" || Q.mode === "py") return "Đã bỏ bớt 2 đáp án sai.";
  const hv = hvOf(a), parts = hv ? ["Hán Việt: <b>" + esc(hv) + "</b>"] : [];
  if (Q.mode === "type") parts.push("pinyin bắt đầu bằng <b>" + esc(a[1].charAt(0)) + "</b>", Array.from(a[0]).length + " chữ Hán");
  else if (Q.mode === "listen") parts.unshift("Nghĩa: <b>" + esc(a[2]) + "</b>");
  else parts.unshift("Pinyin: <b>" + esc(a[1]) + "</b>");
  return parts.join(" · ");
}
const hintBox = (Q, a) => Q.assess ? "" : `<div class="hint-box">${Q.hint && Q.mode !== "order" ? `<div>${hintText(Q, a)}</div>` : `<button class="btn ghost" data-act="hint">💡 ${Q.mode === "order" ? "Gợi ý ô tiếp theo" : "Gợi ý"}</button>`}</div>`;
// Giữ phần đầu đã xếp đúng rồi đặt thêm một ô, theo trật tự được chấp nhận nào khớp dài nhất.
function placeNext(Q, a) {
  const tok = a[0].split(" ");
  let want = [], n = -1;
  [a[0]].concat(a[4] || []).forEach(s => {
    const w = s.split(" ").filter(t => !isPunct(t));
    let k = 0; while (k < Q.line.length && tok[Q.line[k]] === w[k]) k++;
    if (k > n) { n = k; want = w; }
  });
  Q.line = Q.line.slice(0, n);
  const next = Q.tiles.filter(j => Q.line.indexOf(j) < 0 && tok[j] === want[n])[0];
  if (next != null) Q.line.push(next);
}
const sentRow = x => `<div class="wr"><div class="m"><div class="hz" style="min-width:0">${esc(sentText(x))}</div><div>${esc(x[1])}</div></div>${sayBtn(sentText(x))}</div>`;
const explain = (Q, a) => `<div class="explain"><span class="stamp ${Q.right ? "ok" : "no"}" aria-hidden="true">${Q.right ? "对" : "错"}</span><div>${Q.mode === "type" || isSentence(Q.mode) ? `<b>${Q.right ? "✓ Đúng" : "✗ Chưa đúng"}</b><br>` : ""}${isSentence(Q.mode) ? `<span class="hz" style="font-size:22px">${esc(sentText(a))}</span> ${sayBtn(sentText(a))}<div>${esc(a[1])}</div>` : `<span class="hz" style="font-size:26px">${hzHTML(a[0], a[1])}</span> <b>${pyHTML(a[1])}</b><div>${esc(a[2])}</div>${hvLine(a)}${radLine(a)}`}</div><button class="btn primary" data-act="qnext">Câu tiếp →</button></div>`;
const typeBody = (Q, a, ansd) => `<div class="q-prompt"><div class="vn">${esc(a[2])}</div><div class="en">${esc(a[3] || "")}</div></div>
  <input type="text" id="ans" aria-label="Câu trả lời" placeholder="Gõ chữ Hán hoặc pinyin (không cần dấu)" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(ansd ? Q.pick : Q.draft)}"${ansd ? " disabled" : ""}>
  ${ansd ? "" : '<div class="row c" style="margin-top:10px"><button class="btn primary" data-act="typed">Trả lời</button><button class="btn ghost" data-act="giveup">Chưa biết</button></div>'}`;
const fillBody = (Q, a, ansd) => `<div class="q-prompt"><div class="hz sent">${a[0].split(" ").map((t, k) => k === a[2] ? `<span class="gap">${ansd ? esc(t) : "＿＿"}</span>` : esc(t)).join("")}</div><div class="en">${esc(a[1])}</div></div>
  <div class="opts">${Q.opts.map((o, j) => `<button class="opt big ${!ansd ? "" : o === Q.ans ? "g" : j === Q.pick ? "b" : ""}" data-act="pick" data-v="${j}"${ansd || Q.hide.indexOf(j) >= 0 ? " disabled" : ""}><span class="k">${j + 1}</span><span class="hz">${esc(o)}</span></button>`).join("")}</div>`;
const hearBody = (Q, a, ansd) => `<div class="q-prompt">${sayBtn(sentText(a), "Nghe lại")}</div>
  <div class="opts">${Q.opts.map((o, j) => `<button class="opt ${!ansd ? "" : o === Q.ans ? "g" : j === Q.pick ? "b" : ""}" data-act="pick" data-v="${j}"${ansd || Q.hide.indexOf(j) >= 0 ? " disabled" : ""}><span class="k">${j + 1}</span>${esc(o)}</button>`).join("")}</div>`;
function orderBody(Q, a, ansd) {
  const tok = a[0].split(" "), tile = (k, act) => `<button class="tile hz" data-act="${act}" data-v="${k}"${ansd ? " disabled" : ""}>${esc(tok[k])}</button>`;
  return `<div class="q-prompt"><div class="vn">${esc(a[1])}</div></div><div class="line">${Q.line.map(k => tile(k, "untile")).join("")}</div>
  <div class="tiles">${Q.tiles.filter(k => Q.line.indexOf(k) < 0).map(k => tile(k, "tile")).join("")}</div>
  ${ansd ? "" : `<div class="row c" style="margin-top:12px"><button class="btn primary" data-act="check"${Q.line.length === Q.tiles.length ? "" : " disabled"}>Kiểm tra</button></div>`}`;
}

/* ---------- Đề thi thử HSK ---------- */
// [phút, số câu] cho từng phần Nghe, Đọc, Viết. n = HSK 3.0, o = HSK 2.0 (số liệu từ trang bên thứ ba, ghi ngày 13/12/2026).
const EXAM = {
  n: [[[12, 20], [20, 20]], [[17, 25], [25, 25], [10, 10]], [[23, 30], [30, 30], [20, 10]], [[20, 32], [30, 32], [25, 6]]],
  o: [[[15, 20], [20, 20]], [[25, 35], [25, 25]], [[35, 40], [30, 30], [20, 10]], [[30, 45], [40, 40], [30, 15]]]
};
const PART = ["Nghe", "Đọc", "Viết"];
const examMin = (std, lv) => EXAM[std][lv - 1].reduce((t, p) => t + p[0], 0);
const examQs = (std, lv) => EXAM[std][lv - 1].reduce((t, p) => t + p[1], 0);
// Câu chọn đáp án dùng chung: ask (câu có ＿＿) hoặc say (máy đọc), ans, wrong[], tr (nghĩa), why (lý do), w (từ để đưa vào ôn).
const choiceQ = o => Object.assign({ k: "choice", nohint: o.wrong.length < 2 }, o, { opts: shuf([o.ans].concat(o.wrong)) });
const hanN = t => (String(t).match(/[㐀-鿿]/g) || []).length;
// Nghe rồi chọn tranh (tranh là emoji), lấy từ của các cấp tới lv.
function picQs(lv, n) {
  const P = XT.pic || {}, all = Object.keys(P).map(k => P[k]), seen = {};
  const words = [1, 2, 3, 4].slice(0, lv).reduce((a, l) => a.concat(lvl(l)), []).filter(w => P[w[0]] && !seen[w[0]] && (seen[w[0]] = 1));
  return shuf(words).slice(0, n).map(w => choiceQ({ task: "Nghe rồi chọn tranh đúng", say: w[0], reveal: w[0] + " " + w[1], ans: P[w[0]], wrong: shuf(all.filter(e => e !== P[w[0]])).slice(0, 3), w, big: true, tr: w[2] }));
}
function buildExam(std, lv) {
  const seen = {}, pool = shuf(lvl(lv).map(w => EX[w[0]]).filter(x => x && !seen[x[1]] && (seen[x[1]] = 1)));
  const lessons = shuf(RD[lv] || []), sents = shuf(ST[lv]);
  const mean = audio => { const x = pool.pop(); return { k: "mean", audio, zh: x[0], ans: x[1], opts: shuf([x[1]].concat(shuf(pool).slice(0, 3).map(y => y[1]))) }; };
  const passage = (ls, audio) => ls.reduce((a, l) => a.concat(l.q.map(q => ({ k: "passage", audio, l, ask: q[0], ans: q[1][0], opts: shuf(q[1]) }))), []);
  const fill = () => { const x = sents.pop(), ans = x[0].split(" ")[x[2]]; return { k: "fill", x, ans, opts: shuf([ans].concat(x[3])) }; };
  const order = () => { const x = sents.pop(), tok = x[0].split(" "), idx = tok.map((t, k) => k).filter(k => !isPunct(tok[k])); let mix = shuf(idx); for (let z = 0; z < 5 && mix.join() === idx.join(); z++) mix = shuf(idx); return { k: "order", x, tiles: mix, line: [] }; };
  const many = (n, f) => Array.from({ length: n }, f);
  return EXAM[std][lv - 1].map((p, s) => {
    const n = p[1]; let qs;
    if (s === 0) { const ps = passage(lessons.slice(0, 2), true).slice(0, 6), pic = lv <= 2 ? picQs(lv, 5) : []; qs = pic.concat(many(n - ps.length - pic.length, () => mean(true)), ps); }
    else if (s === 1) { const ps = passage(lessons.slice(2, 4), false).slice(0, 6), f = Math.round((n - ps.length) / 2); qs = many(f, fill).concat(many(n - ps.length - f, () => mean(false)), ps); }
    else {
      const o = Math.ceil(n / 2), ws = shuf(lvl(lv)).slice(0, n - o);
      qs = many(o, order).concat(ws.map(w => ({ k: "type", w, text: "" })));
    }
    return { name: PART[s], min: p[0], qs };
  });
}
// Luyện nói: đọc to 10 câu ví dụ, máy so chữ nghe được (không chấm thanh điệu).
const speakSet = lv => ({ name: "Nói", min: 0, qs: shuf(lvl(lv).map(w => EX[w[0]]).filter(Boolean)).slice(0, 10).map(x => ({ k: "speak", zh: x[0], ans: x[1] })) });
const answered = q => q.k === "speak" ? q.rate !== undefined : q.k === "order" ? q.line.length === q.tiles.length : q.k === "type" || q.k === "dict" || q.k === "essay" ? !!q.text.trim() : q.pick !== undefined;
function correct(q) {
  if (q.k === "speak") return q.rate >= .6;
  if (q.k === "dict") return matchRate(q.zh, q.text) >= .85;
  if (q.k === "essay") return q.w.every(k => q.text.indexOf(k) >= 0) && hanN(q.text) >= Math.round(q.n * .8);
  if (q.k === "type") return everything().some(w => w[0] === q.text.trim() && w[1] === q.w[1] && w[2] === q.w[2]);
  if (q.k === "order") { const tok = q.x[0].split(" "), plain = t => t.split(" ").filter(z => !isPunct(z)).join(""); return [q.x[0]].concat(q.x[4] || []).map(plain).indexOf(q.line.map(k => tok[k]).join("")) >= 0; }
  return q.pick !== undefined && q.opts[q.pick] === q.ans;
}
// Mỗi phần quy về thang 100, đạt khi tổng từ 60% trở lên (120/200 hoặc 180/300).
function examScore(secs) {
  const s = secs.map(p => Math.round(p.qs.filter(correct).length / p.qs.length * 100)), total = s.reduce((a, b) => a + b, 0);
  return { s, total, max: s.length * 100, pass: total >= s.length * 60 };
}
function startExam(practice, part) {
  const std = S.std, lv = V.lv, secs = part === 3 ? [speakSet(lv)] : buildExam(std, lv).filter((p, k) => !(part >= 0) || k === part);
  V.quiz = null; V.look = ""; V.ex = { std, lv, secs, practice: !!practice, part, s: 0, i: 0, end: Date.now() + secs[0].min * 60000, arm: 0 };
  render(); window.scrollTo(0, 0);
}
function nextSection() {
  const E = V.ex; try { speechSynthesis.cancel(); } catch (e) {}
  E.arm = 0; E.i = 0; V.look = "";
  if (E.s + 1 < E.secs.length) { E.s++; E.end = Date.now() + E.secs[E.s].min * 60000; }
  else {
    E.done = true; E.res = examScore(E.secs);
    if (!E.practice) { // luyện đề đã ghi từng câu lúc chấm
      S.exams = (S.exams || []).concat({ d: today(), lv: E.lv, std: E.std, total: E.res.total, max: E.res.max, pass: E.res.pass }).slice(-20);
      const qs = E.secs.reduce((a, p) => a.concat(p.qs), []);
      qs.forEach(q => { skillLog(qSkill(q), correct(q)); if (!correct(q)) { if (q.k === "type") markBad(q.w[0]); addWrong(q); } });
      if (qs.length >= 10) step(todayPlan(), "t");
      gain(Math.round(E.res.total / 10));
      logAct("q", qs.filter(answered).length); logAct("ok", qs.filter(correct).length); save();
    }
  }
  render(); window.scrollTo(0, 0);
}
const clock = () => { const s = Math.max(0, Math.ceil((V.ex.end - Date.now()) / 1000)); return Math.floor(s / 60) + ":" + pad(s % 60); };
setInterval(() => {
  if (!V.ex || V.ex.done || V.ex.practice) return;
  if (Date.now() >= V.ex.end) { toast("Hết giờ phần " + V.ex.secs[V.ex.s].name); return nextSection(); }
  const c = $("#clock"); if (c) c.textContent = clock();
}, 500);
function examCard() {
  const hist = (S.exams || []).filter(h => h.lv === V.lv && h.std === S.std).slice(-3).reverse();
  return `<section class="card"><h3>Đề thi thử HSK${V.lv} (${S.std === "n" ? "HSK 3.0" : "HSK 2.0"})</h3>
  ${readyLine(V.lv)}<p class="mu" style="margin:6px 0 10px">${examQs(S.std, V.lv)} câu, ${examMin(S.std, V.lv)} phút, ${EXAM[S.std][V.lv - 1].length === 3 ? "Nghe, Đọc, Viết" : "Nghe và Đọc"}. Bấm giờ từng phần, nộp xong mới biết đúng sai. Đề do app tự ghép, không phải đề thật của CTI, chưa có phần nói${V.lv > 2 ? " và viết đoạn văn" : ""}.</p>
  ${zhVoice ? "" : '<p class="warn">Máy này chưa thấy giọng đọc tiếng Trung, phần Nghe có thể không ra tiếng.</p>'}
  <button class="btn primary" style="width:100%" data-act="xstart">Vào phòng thi</button>
  <p style="margin:14px 0 6px"><b>Luyện đề</b> <span class="mu">không bấm giờ, chấm từng câu, tra từ và gợi ý</span></p>
  <div class="row">${EXAM[S.std][V.lv - 1].map((p, k) => `<button class="btn ghost" data-act="xpract" data-v="${k}">${PART[k]}</button>`).join("")}<button class="btn ghost" data-act="xpract" data-v="-1">Cả đề</button><button class="btn ghost" data-act="xpract" data-v="3">🎤 Nói</button></div>
  ${hist.map(h => `<p class="mu" style="margin:8px 0 0">${esc(h.d.slice(8) + "/" + h.d.slice(5, 7))}: <b>${+h.total}/${+h.max}</b> ${h.pass ? "✓ Đạt" : "✗ Chưa đạt"}</p>`).join("")}</section>`;
}
/* ---------- Luyện đề: tra từ, gợi ý, chấm ngay ---------- */
// Tách câu thành từ theo kho HSK (khớp dài nhất), chữ lẻ ngoài kho vẫn bấm được.
function cut(text) {
  const out = [], c = Array.from(text.replace(/ /g, ""));
  for (let i = 0; i < c.length;) {
    let n = 4; while (n > 1 && !byH(c.slice(i, i + n).join(""))) n--;
    out.push(c.slice(i, i + n).join("")); i += n;
  }
  return out;
}
const lk = t => /[\u3400-\u9fff]/.test(t) ? `<button class="tok${V.look === t ? " on" : ""}" data-act="xlook" data-v="${esc(t)}">${esc(t)}</button>` : esc(t);
const toks = text => cut(text).map(lk).join("");
function lookBox() {
  const t = V.look; if (!t) return "";
  const w = byH(t), hv = w ? hvOf(w) : Array.from(t).map(c => HV[c] || "").join(" ").trim();
  return `<div class="info look" role="status"><div>${picTag(t)}<span class="hz">${esc(t)}</span> ${w ? pyHTML(w[1]) + " · " + esc(w[2]) : "chưa có trong kho HSK1–4"}</div>${hv ? `<div class="hv">Hán Việt: <b>${esc(hv)}</b></div>` : ""}${w ? radLine(w) : ""}<div class="ln-b">${sayBtn(t)}${w ? (S.weak[t] ? '<span class="mu">Đã có trong danh sách ôn</span>' : `<button class="btn ghost" data-act="xadd" data-v="${esc(t)}">+ Ôn từ này</button>`) : `<button class="btn ghost" data-act="myadd" data-v="${esc(t)}">+ Sổ từ riêng</button>`}</div>${memoLine(t)}</div>`;
}
function hint(q) {
  if (q.k === "order") { placeNext(q, q.x); return; }
  if (q.k === "type" || q.k === "dict" || q.k === "essay") { q.hinted = 1; return; }
  q.hide = shuf(q.opts.map((o, j) => j).filter(j => q.opts[j] !== q.ans)).slice(0, Math.min(2, q.opts.length - 2)); // luôn chừa ít nhất một đáp án sai
  if (q.hide.indexOf(q.pick) >= 0) q.pick = undefined;
}
function check(q) {
  if (q.checked || !answered(q)) return;
  q.checked = true; const ok = correct(q);
  logAct("q"); if (ok) logAct("ok"); skillLog(qSkill(q), ok);
  if (V.ex && V.ex.secs.reduce((n, p) => n + p.qs.filter(x => x.checked).length, 0) === 10) step(todayPlan(), "t");
  if (!ok) { const h = q.k === "type" ? q.w[0] : q.k === "fill" ? q.ans : q.k === "choice" && q.w ? q.w[0] : ""; if (h && byH(h)) markBad(h); addWrong(q); } // vào danh sách ôn từ cũ và sổ câu sai
  if (ok) { gain(5); if (q.nb) dropWrong(q.nb); }
  if (q.g) gsched(q.g, ok);
  save(); beep(ok);
}
// phần giúp đỡ dưới mỗi câu khi luyện
function helpHTML(q) {
  if (q.k === "speak") return lookBox() + '<p class="mu" style="font-size:13px">Bấm vào chữ Hán có gạch chân để tra nghĩa.</p>';
  const ok = q.checked && correct(q), zh = q.k === "mean" || q.k === "dict" ? q.zh : q.k === "choice" ? (q.ask ? q.ask.replace("＿＿", q.ans) : q.say) : q.k === "type" || q.k === "passage" || q.k === "essay" ? "" : sentText(q.x);
  const vi = q.k === "mean" ? q.ans : q.k === "choice" || q.k === "dict" ? q.tr || "" : q.k === "passage" || q.k === "type" || q.k === "essay" ? "" : q.x[1];
  const miss = q.k === "essay" ? q.w.filter(k => q.text.indexOf(k) < 0) : [];
  const chips = q.k === "fill" || (q.k === "choice" && q.hz) ? q.opts : q.k === "order" && !q.checked ? q.tiles.map(k => q.x[0].split(" ")[k]) : [];
  const a = q.checked ? examAnswer(q) : null;
  return `${q.checked ? `<div class="fb ${ok ? "ok" : "no"}" role="status"><b>${ok ? "✓ Đúng" : "✗ Chưa đúng"}</b>${ok || q.k === "essay" ? "" : `<div>Đáp án: ${esc(a[1])}</div>`}${q.k === "dict" ? `<div>Khớp ${Math.round(matchRate(q.zh, q.text) * 100)}%</div>` : ""}${zh && q.k !== "mean" ? `<div class="hz sent">${toks(zh)}</div>` : ""}${vi ? `<div>${esc(vi)}</div>` : ""}</div>` : ""}
  ${chips.length ? `<p class="ex-chips"><small class="mu">Tra từ:</small> ${chips.map(lk).join(" ")}</p>` : ""}
  ${q.k === "type" && q.hinted && !q.checked ? `<p class="mu">Gợi ý: ${Array.from(q.w[0]).length} chữ${hvOf(q.w) ? ", Hán Việt <b>" + esc(hvOf(q.w)) + "</b>" : ""}.</p>${radLine(q.w)}` : ""}
  ${q.checked && q.why ? `<p class="mu">💡 ${esc(q.why)}</p>` : ""}${q.checked && q.tip ? `<details><summary>Cách phân biệt</summary><p>${esc(q.tip)}</p></details>` : ""}
  ${q.k === "essay" && q.checked ? `<div class="info"><b>Bài mẫu</b><div class="hz">${toks(q.s)}</div><div class="mu">${esc(q.v)}</div><div class="ln-b">${sayBtn(q.s)}</div>${miss.length ? `<p class="warn">Chưa dùng: ${miss.map(esc).join(", ")}</p>` : ""}<p class="mu">Bài của bạn có ${hanN(q.text)} chữ. Máy chỉ kiểm tra có dùng đủ từ và đủ dài, không chấm ngữ pháp. Hãy so với bài mẫu.</p></div>` : ""}
  ${q.k === "dict" && q.hinted && !q.checked ? `<p class="mu">Gợi ý: câu có ${hanN(q.zh)} chữ, nghĩa là “${esc(q.tr)}”.</p>` : ""}
  ${q.k === "essay" && q.hinted && !q.checked ? `<div class="info"><b>Nghĩa các từ phải dùng</b>${q.w.map(byH).filter(Boolean).map(w => `<div><span class="hz">${esc(w[0])}</span> ${pyHTML(w[1])} · ${esc(w[2])}</div>`).join("")}</div>` : ""}
  ${lookBox()}
  ${q.checked ? report(zh || q.s || (q.l ? q.l.t + ": " + q.ask : "")) : ""}
  ${q.checked ? "" : `<div class="row c ex-tools">${q.hide || q.nohint ? "" : '<button class="btn ghost" data-act="xhint">💡 Gợi ý</button>'}${q.k === "order" || q.k === "type" || q.k === "dict" || q.k === "essay" ? `<button class="btn primary" data-act="xcheck">Kiểm tra</button>` : ""}</div>`}
  <p class="mu" style="font-size:13px">Bấm vào chữ Hán có gạch chân để tra nghĩa.</p>`;
}
const passageHTML = l => `<div class="ex-pass">${l.s.map(s => `<p>${l.k === "Hội thoại" ? "<b>" + esc(s[0]) + "</b> " : ""}<span class="hz">${esc(s[1].replace(/ /g, ""))}</span></p>`).join("")}</div>`;
const audioText = q => q.say ? q.say : q.k === "mean" || q.k === "dict" ? q.zh : q.l.s.map(s => s[1].replace(/ /g, "")).join("");
function examBody(q) {
  if (q.k === "speak") return `<p class="mu">Nghe mẫu, rồi bấm micro và đọc to câu này.</p><div class="q-prompt"><div class="hz sent">${toks(q.zh)}</div><div class="mu">${esc(q.ans)}</div><div class="ln-b" style="justify-content:center">${sayBtn(q.zh, "Nghe mẫu")}${micBtn(q.zh)}</div>${SR ? "" : `<button class="btn ghost" data-act="xread">${q.rate === undefined ? "Tôi đã đọc được" : "✓ Đã đọc"}</button>`}</div>${micNote()}`;
  const P = V.ex.practice, off = j => q.checked || (q.hide && q.hide.indexOf(j) >= 0);
  const opts = (hz, big) => `<div class="opts">${q.opts.map((o, j) => `<button class="opt ${q.checked ? (o === q.ans ? "g" : j === q.pick ? "b" : "") : q.pick === j ? "sel" : ""}${hz || big ? " big" : ""}" data-act="xpick" data-v="${j}" aria-pressed="${q.pick === j}"${off(j) ? " disabled" : ""}><span class="k">${j + 1}</span><span${hz ? ' class="hz"' : ""}>${esc(o)}</span></button>`).join("")}</div>`;
  const play = noShow => `<div class="q-prompt"><button class="btn primary" data-act="xplay"${!P && (q.plays || 0) >= 2 ? " disabled" : ""}>${ICON.sound} ${P ? "Nghe" : "Nghe (còn " + (2 - (q.plays || 0)) + " lần)"}</button>${P && !noShow && !q.checked && !q.shown ? ' <button class="btn ghost" data-act="xshow">Xem chữ</button>' : ""}</div>`;
  const seen = q.shown || q.checked, line = () => `<div class="q-prompt"><div class="hz sent">${P ? toks(q.zh) : esc(q.zh)}</div></div>`;
  const doc = () => !P ? passageHTML(q.l) : `<div class="ex-pass">${q.l.s.map(s => `<p>${q.l.k === "Hội thoại" ? "<b>" + esc(s[0]) + "</b> " : ""}<span class="hz">${toks(s[1])}</span>${q.vi ? `<br><small class="mu">${esc(s[2])}</small>` : ""}</p>`).join("")}</div><button class="linklike" data-act="xvi">${q.vi ? "Ẩn" : "Xem"} bản dịch</button>`;
  if (q.k === "mean") return `<p class="mu">${q.audio ? "Nghe câu rồi chọn nghĩa đúng." : "Câu này nghĩa là gì?"}</p>${q.audio ? play() + (P && seen ? line() : "") : line()}${opts()}`;
  if (q.k === "passage") return `<p class="mu">${q.audio ? "Nghe đoạn này rồi trả lời." : "Đọc rồi trả lời."}</p>${q.audio ? play() + (P && seen ? doc() : "") : doc()}<p><b>${esc(q.ask)}</b></p>${opts()}`;
  if (q.k === "fill") return `<p class="mu">Chọn từ điền vào chỗ trống.</p><div class="q-prompt"><div class="hz sent">${q.x[0].split(" ").map((t, k) => k === q.x[2] ? '<span class="gap">＿＿</span>' : P ? lk(t) : esc(t)).join("")}</div></div>${opts(true)}`;
  if (q.k === "choice") return `<p class="mu">${esc(q.task)}</p>${q.say ? play(!q.reveal) + (P && seen && q.reveal ? `<div class="q-prompt"><div class="hz sent">${esc(q.reveal)}</div></div>` : "") : ""}${q.ask ? `<div class="q-prompt"><div class="hz sent">${gapHTML(q, P)}</div>${q.tr ? `<div class="mu">${esc(q.tr)}</div>` : ""}</div>` : ""}${opts(q.hz, q.big)}`;
  if (q.k === "dict") return `<p class="mu">Nghe rồi gõ lại cả câu bằng chữ Hán.</p>${play(true)}<textarea id="xans" class="ex-in hz" rows="2" lang="zh-CN" aria-label="Câu bạn nghe được"${q.checked ? " disabled" : ""}>${esc(q.text)}</textarea>`;
  if (q.k === "essay") return `<p class="mu">${esc(q.task)}</p>${q.pic ? `<div class="q-prompt"><div class="emo">${esc(q.pic)}</div></div>` : ""}<p>Từ phải dùng: ${q.w.map(lk).join(" ")} <small class="mu">· ít nhất ${Math.round(q.n * .8)} chữ</small></p><textarea id="xans" class="ex-in essay" rows="4" lang="zh-CN" aria-label="Bài viết"${q.checked ? " disabled" : ""}>${esc(q.text)}</textarea><small class="mu" id="xcount">${hanN(q.text)} chữ</small>`;
  if (q.k === "type") return `<p class="mu">Viết chữ Hán cho pinyin này.</p><div class="q-prompt"><div class="vn">${esc(q.w[1])}</div><div class="en">${esc(q.w[2])}</div></div><input id="xans" class="ex-in hz" lang="zh-CN" autocomplete="off" aria-label="Chữ Hán" value="${esc(q.text)}"${q.checked ? " disabled" : ""}>`;
  const tok = q.x[0].split(" "), tile = (k, act) => `<button class="tile hz" data-act="${act}" data-v="${k}"${q.checked ? " disabled" : ""}>${esc(tok[k])}</button>`;
  return `<p class="mu">Xếp thành câu đúng.</p><div class="q-prompt"><div class="vn">${esc(q.x[1])}</div></div><div class="line">${q.line.map(k => tile(k, "xuntile")).join("")}</div><div class="tiles">${q.tiles.filter(k => q.line.indexOf(k) < 0).map(k => tile(k, "xtile")).join("")}</div>`;
}
function examAnswer(q) {
  if (q.k === "speak") return [q.rate === undefined ? "" : "khớp " + Math.round(q.rate * 100) + "%", q.zh, q.ans];
  if (q.k === "type") return [q.text.trim(), q.w[0], q.w[1] + " · " + q.w[2]];
  if (q.k === "dict") return [q.text.trim(), q.zh, q.tr];
  if (q.k === "essay") return [q.text.trim(), q.s, q.task];
  if (q.k === "choice") return [q.pick === undefined ? "" : q.opts[q.pick], q.ans, q.ask ? q.ask.replace("＿＿", q.ans) + " · " + q.tr : (q.reveal || q.say) + " · " + (q.tr || "")];
  if (q.k === "order") return [q.line.map(k => q.x[0].split(" ")[k]).join(""), sentText(q.x), q.x[1]];
  return [q.pick === undefined ? "" : q.opts[q.pick], q.ans, q.k === "mean" ? q.zh : q.k === "fill" ? sentText(q.x) + " · " + q.x[1] : q.ask];
}
// nghĩa từng từ trong câu, để xem lại sau khi nộp
function gloss(q) {
  const zh = q.k === "mean" || q.k === "speak" || q.k === "dict" ? q.zh : q.k === "choice" ? (q.ask ? q.ask.replace("＿＿", q.ans) : q.say) : q.k === "fill" || q.k === "order" ? sentText(q.x) : q.k === "type" ? q.w[0] : "", seen = {};
  const list = cut(zh).map(byH).filter(w => w && !seen[w[0]] && (seen[w[0]] = 1));
  return list.length ? `<details><summary>Nghĩa từng từ</summary>${list.map(w => `<div><span class="hz">${esc(w[0])}</span> ${pyHTML(w[1])} · ${esc(w[2])}</div>`).join("")}</details>` : "";
}
function examResult() {
  const E = V.ex, r = E.res, wrong = [];
  E.secs.forEach(p => p.qs.forEach((q, i) => { if (!correct(q)) wrong.push([p.name, i, q]); }));
  return `${r.pass ? petals() : ""}<section class="card center">${ring(r.total / r.max, r.total + "", "trên " + r.max)}<h2 style="margin-top:8px">${E.practice ? "Luyện xong!" : r.pass ? "Đạt! 🎉" : "Chưa đạt, cố thêm nhé"}</h2><p class="mu">${E.practice ? "Điểm luyện, không tính vào lịch sử thi thử." : "Cần " + r.max * .6 + " điểm để đạt."}</p>
  <div class="parts">${E.secs.map((p, k) => `<div><b>${r.s[k]}/100</b><small>${p.name} · đúng ${p.qs.filter(correct).length}/${p.qs.length}</small></div>`).join("")}</div>
  <div class="row c"><button class="btn primary" data-act="${E.practice ? "xmore" : "xstart"}">${typeof E.part === "string" ? "Làm lượt khác" : "Làm đề khác"}</button><button class="btn ghost" data-act="xclose">Đóng</button></div></section>
  ${wrong.length ? `<section class="card"><h3>Xem lại ${wrong.length} câu sai</h3>${wrong.map(w => { const a = examAnswer(w[2]); return `<div class="ex-wrong"><small class="mu">${w[0]} câu ${w[1] + 1}</small><div>${esc(a[2])}</div><div>Bạn: <span class="no">${esc(a[0] || "bỏ trống")}</span></div><div>Đúng: <span class="ok">${esc(a[1])}</span></div>${w[2].k === "passage" ? `<details><summary>Xem đoạn văn</summary>${passageHTML(w[2].l)}</details>` : ""}${w[2].zh ? sayBtn(w[2].zh) : ""}${gloss(w[2])}${report(a[1] && /[\u3400-\u9fff]/.test(a[1]) ? a[1] : a[2])}</div>`; }).join("")}</section>` : ""}`;
}
function examView() {
  const E = V.ex; if (E.done) return examResult();
  const p = E.secs[E.s], q = p.qs[E.i], last = E.i === p.qs.length - 1, miss = p.qs.filter(x => !answered(x)).length;
  return `<div class="deck-h"><span>HSK${E.lv} · ${p.name} (${E.s + 1}/${E.secs.length})</span>${E.practice ? `<b>Luyện · đúng ${p.qs.filter(x => (x.checked || x.k === "speak") && answered(x) && correct(x)).length}/${p.qs.filter(x => x.checked || x.rate !== undefined).length}</b>` : `<b class="ex-clock">⏱ <span id="clock">${clock()}</span></b>`}<button class="pill" data-act="xquit">${E.arm === "q" ? "Bấm lần nữa để bỏ bài" : "✕ Bỏ bài"}</button></div>
  <section class="card"><small class="mu">Câu ${E.i + 1}/${p.qs.length}</small>${examBody(q)}${E.practice ? helpHTML(q) : ""}</section>
  <div class="row c ex-nav"><button class="btn ghost" data-act="xgo" data-v="${E.i - 1}"${E.i ? "" : " disabled"}>← Câu trước</button>${last ? "" : `<button class="btn primary" data-act="xgo" data-v="${E.i + 1}">Câu sau →</button>`}</div>
  <div class="ex-dots">${p.qs.map((x, i) => `<button class="${answered(x) ? "done" : ""}${i === E.i ? " now" : ""}" data-act="xgo" data-v="${i}" aria-label="Câu ${i + 1}${answered(x) ? ", đã trả lời" : ""}">${i + 1}</button>`).join("")}</div>
  <button class="btn ${last ? "primary" : "ghost"}" style="width:100%" data-act="xsubmit">${E.arm === "s" ? "Còn " + miss + " câu trống. Bấm lần nữa để nộp" : E.practice ? (E.s + 1 < E.secs.length ? "Sang phần " + E.secs[E.s + 1].name : "Kết thúc luyện") : E.s + 1 < E.secs.length ? "Nộp phần " + p.name + ", sang phần " + E.secs[E.s + 1].name : "Nộp bài"}</button>
  ${E.practice ? "" : '<p class="mu" style="font-size:13px">Đã nộp một phần thì không quay lại được.</p>'}`;
}
// Bài đang làm được cất riêng, tải lại trang hay bị trình duyệt đóng tab vẫn còn.
const EXKEY = KEY + "_ex";
function keepExam() { try { if (V.ex) localStorage.setItem(EXKEY, JSON.stringify(V.ex)); else localStorage.removeItem(EXKEY); } catch (e) {} }
function loadExam() { try { const E = JSON.parse(localStorage.getItem(EXKEY)); if (E && Array.isArray(E.secs) && E.secs[E.s] && E.secs[E.s].qs[E.i]) V.ex = E; } catch (e) {} }
const exQ = () => V.ex && !V.ex.done && V.ex.secs[V.ex.s].qs[V.ex.i];

/* ---------- Màn: Tập viết ---------- */
const wrote = w => S.wrote[w[0]] === today();
const wPos = w => `Từ ${V.wi + 1} / ${V.wl.length}${wrote(w) ? " · ✓ đã viết" : ""}`;
function viewWrite() {
  if (!V.wl) { V.wl = V.src === "weak" ? weakList() : lvl(V.lv); V.wTitle = V.src === "weak" ? "Từ hay sai" : "HSK" + V.lv; V.wDay = null; V.wi = 0; }
  const w = V.wl[V.wi];
  if (!w) return lvBar() + `<section class="card center">Danh sách trống.</section>`;
  return lvBar() + `<div class="deck-h"><span>${esc(V.wTitle)}</span><span id="wpos">${wPos(w)}</span></div>
  <section class="card"><div class="w-head"><div class="py">${pyHTML(w[1])}</div><div class="vn" style="font-size:17px">${esc(w[2])}</div>${hvLine(w)}</div>
  <div class="writer" id="hw"></div><p id="hwmsg" class="mu center" style="min-height:1.5em;margin:0"></p><div id="hso"></div>
  <div class="row c" style="margin-top:10px"><button class="btn ghost" data-act="anim">▶ Xem thứ tự nét</button><button class="btn primary" data-act="hwquiz">${ICON.pen2} Tự viết</button>${sayBtn(w[0])}<button class="btn ghost" data-act="outline">Ẩn/hiện chữ mờ</button></div></section>
  <div class="row"><button class="btn ghost wide" data-act="wprev"${V.wi ? "" : " disabled"}>← Từ trước</button><button class="btn ghost wide" data-act="wnext"${V.wi < V.wl.length - 1 ? "" : " disabled"}>Từ sau →</button></div>
  <p class="mu" style="font-size:14px">Bấm "Tự viết" rồi vẽ từng nét bằng ngón tay hoặc chuột. Sai 3 lần ở một nét, trang sẽ gợi ý nét đúng.</p>`;
}
const SD = {}; let writer = null, outline = true;
const loadStrokes = l => SD[l] || (SD[l] = fetch("strokes" + l + ".json").then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { delete SD[l]; throw e; }));
function drawWriter() {
  const el = $("#hw"), w = V.wl && V.wl[V.wi]; writer = null; if (!el || !w) return;
  if (!window.HanziWriter) { el.innerHTML = '<p class="mu">Không tải được phần tập viết. Kiểm tra mạng rồi tải lại trang.</p>'; return; }
  const l = levelOf(w[0]), chars = [...w[0]], avail = Math.min(innerWidth - 80, 560);
  const size = Math.max(90, Math.min(220, Math.floor((avail - 8 * (chars.length - 1)) / chars.length)));
  el.innerHTML = chars.map((c, k) => `<div class="box" id="hb${k}" style="width:${size}px;height:${size}px"></div>`).join("");
  const col = getComputedStyle(document.body).color, acc = getComputedStyle(document.documentElement).getPropertyValue("--ac").trim() || "#c0392b";
  writer = chars.map((c, k) => HanziWriter.create("hb" + k, c, {
    width: size, height: size, padding: 8, showOutline: outline, strokeColor: col, radicalColor: acc, highlightColor: acc, drawingColor: acc,
    strokeAnimationSpeed: 1.2, delayBetweenStrokes: 140,
    onLoadCharDataError: () => { const m = $("#hwmsg"); if (m) m.textContent = "Không tải được nét chữ. Kiểm tra mạng rồi mở lại từ này."; },
    charDataLoader: (ch, ok, err) => { loadStrokes(l).then(d => d[ch] ? ok(d[ch]) : err()).catch(err); }
  }));
  strokeStrip($("#hso"), w);
}
// Bảng thứ tự nét: ô thứ i có các nét trước (đậm), nét thứ i (đỏ) và các nét sau (mờ).
function strokeStrip(el, w) {
  if (!el) return;
  loadStrokes(levelOf(w[0])).then(d => {
    el.innerHTML = Array.from(w[0]).map(c => { const st = d[c] && d[c].strokes; if (!st) return "";
      return `<div class="sorder" role="img" aria-label="Thứ tự ${st.length} nét của chữ ${esc(c)}">${st.map((p, i) => `<div><svg viewBox="0 0 1024 1024" aria-hidden="true"><g transform="translate(0,900) scale(1,-1)">${st.map((q, j) => `<path class="${j < i ? "" : j === i ? "now" : "rest"}" d="${q}"/>`).join("")}</g></svg><small>${i + 1}</small></div>`).join("")}</div>`; }).join("");
  }).catch(() => { el.innerHTML = ""; });
}
async function animateAll() { if (!writer) return; for (const x of writer) await new Promise(r => x.animateCharacter({ onComplete: r })); }
function quizAll(k, miss) {
  k = k || 0; miss = miss || 0; if (!writer || !writer[k]) return; const w = V.wl[V.wi];
  $("#hwmsg").textContent = (writer.length > 1 ? `Chữ ${k + 1}/${writer.length}: v` : "V") + "ẽ nét đầu tiên vào ô (bằng ngón tay hoặc chuột). Mỗi nét sẽ báo đúng hay sai.";
  $("#hwmsg").className = "mu center";
  const msg = (t, c) => { const m = $("#hwmsg"); if (m) { m.textContent = t; m.className = "center said " + c; } };
  const box = $("#hb" + k); if (box && box.scrollIntoView && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: "center" });
  const nn = (writer.length > 1 ? "chữ " + (k + 1) + ", " : "");
  writer[k].quiz({ showHintAfterMisses: 3,
    onCorrectStroke: s => { msg("✓ Đúng " + nn + "nét " + (s.strokeNum + 1) + "/" + (s.strokeNum + 1 + s.strokesRemaining) + (s.strokesRemaining ? ". Viết nét tiếp theo." : ""), "ok"); beep(true); },
    onMistake: s => { msg("✗ Sai " + nn + "nét " + (s.strokeNum + 1) + (s.mistakesOnStroke >= 3 ? ". Nhìn nét gợi ý đang nháy rồi vẽ theo." : ". Vẽ lại nét này (sai 3 lần sẽ có gợi ý)."), "no"); beep(false); },
    onComplete: s => {
    miss += s.totalMistakes;
    if (k + 1 < writer.length) return quizAll(k + 1, miss);
    msg(miss ? `Xong! Sai ${miss} lần. Bấm "Tự viết" để viết lại.` : "✓ Hoàn hảo! Viết đúng hết các nét.", miss ? "mid" : "ok");
    skillLog("w", !miss);
    if (!wrote(w)) { S.wrote[w[0]] = today(); logAct("w"); gain(3); note("wr", w[0], 1); }
    if (todayN("w") >= 5) step(todayPlan(), "w");
    save();
    if ($("#wpos") && V.wl[V.wi] === w) $("#wpos").textContent = wPos(w);
    if (V.wDay && V.wl.filter(wrote).length >= Math.min(5, V.wl.length)) step(V.wDay, "w");
  } });
}

/* ---------- Bài học từ mới (từng bước ngắn) ---------- */
const PANDA = mood => `<svg class="panda ${mood}" viewBox="0 0 80 80" aria-hidden="true"><circle cx="18" cy="18" r="12" fill="#2b2b2b"/><circle cx="62" cy="18" r="12" fill="#2b2b2b"/><circle cx="40" cy="43" r="32" fill="#fff" stroke="#2b2b2b" stroke-width="2"/><ellipse cx="27" cy="39" rx="8" ry="10" fill="#2b2b2b" transform="rotate(35 27 39)"/><ellipse cx="53" cy="39" rx="8" ry="10" fill="#2b2b2b" transform="rotate(-35 53 39)"/><circle cx="29" cy="38" r="3" fill="#fff"/><circle cx="51" cy="38" r="3" fill="#fff"/><ellipse cx="40" cy="52" rx="5" ry="3.5" fill="#2b2b2b"/><path d="${mood === "sad" ? "M33 66q7-6 14 0" : "M31 59q9 10 18 0"}" fill="none" stroke="#2b2b2b" stroke-width="2.5" stroke-linecap="round"/></svg>`;
let AC = null;
function beep(ok) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    (ok ? [660, 990] : [300, 220]).forEach((f, k) => { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + k * .12; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .2); });
  } catch (e) {}
}
function lsOptions(t) {
  const w = t.w, py = x => x[1].replace(/\s/g, "").toLowerCase();
  const others = shuf(lvl(levelOf(w[0])).filter(x => x[0] !== w[0] && x[2] !== w[2] && (t.t !== "listen" || py(x) !== py(w)))).slice(0, 3);
  t.opts = shuf([w].concat(others));
}
// Từ cần ôn: từ hay sai trước, rồi tới từ đến hạn nhắc lại.
const reviewList = () => { const weak = weakList(), h = new Set(weak.map(w => w[0])); return weak.concat(dueList().filter(w => !h.has(w[0]))); };
function startReview() {
  const words = reviewList().slice(0, 8);
  if (!words.length) return toast("Chưa có từ nào cần ôn");
  const hasFill = w => EX[w[0]] && EX[w[0]][0].indexOf(w[0]) >= 0, q = [];
  shuf(words).forEach((w, k) => q.push({ t: k % 2 ? "char" : "mean", w }));
  shuf(words).forEach((w, k) => q.push({ t: k % 2 && hasFill(w) ? "fill" : "listen", w }));
  lsOptions(q[0]);
  V.ls = { review: true, words, q, i: 0, bad: {}, combo: 0, best: 0, xp: 0, shown: -1 };
  go("flashcard");
}
function startLesson(list, day, idx, title) {
  const todo = list.filter(w => !S.known[w[0]]), words = shuf(todo.length ? todo : list).slice(0, 5);
  if (!words.length) return toast("Không có từ để học");
  const q = [];
  words.forEach(w => q.push({ t: "intro", w }, { t: "mean", w }));
  shuf(words).forEach(w => q.push({ t: "char", w }));
  shuf(words).forEach((w, k) => q.push({ t: k % 2 && EX[w[0]] && EX[w[0]][0].indexOf(w[0]) >= 0 ? "fill" : "listen", w }));
  q.push({ t: "write", w: words[0] });
  V.ls = { list, day, idx, title, words, q, i: 0, bad: {}, combo: 0, best: 0, xp: 0, shown: -1 };
  go("flashcard");
}
// Một thành phần của chữ kèm tên gọi để dễ nhớ.
const partName = p => RAD.n[p] ? p + " " + RAD.n[p][0] + " (" + RAD.n[p][1] + ")" : HV[p] ? p + " " + HV[p] : p;
function introBody(w) {
  const chars = Array.from(w[0]), parts = chars.map(c => RAD.d[c] ? `<div><span class="hz">${esc(c)}</span> = ${Array.from(RAD.d[c]).map(p => `<span class="part">${esc(partName(p))}</span>`).join(" + ")}</div>` : "").join("");
  const seen = {}, kin = everything().filter(x => x[0] !== w[0] && !seen[x[0]] && chars.some(c => x[0].indexOf(c) >= 0) && (seen[x[0]] = 1)).slice(0, 3), ex = EX[w[0]];
  return `<div class="center"><span class="tag">Từ mới</span>${picTag(w[0], "wpic")}<div class="hz xl">${hzHTML(w[0], w[1])}</div><div class="py">${pyHTML(w[1])}</div><div class="vn">${esc(w[2])}</div>${hvLine(w)}${memoLine(w[0])}<div class="ln-b" style="justify-content:center">${sayBtn(w[0])}${micBtn(w[0])}</div></div>
  <div class="strokes">${chars.map((c, k) => `<div class="box" id="lw${k}"></div>`).join("")}</div><div id="lso"></div><div class="center"><button class="linklike" data-act="lstroke">Xem lại cách viết</button></div>
  ${parts ? `<div class="info"><b>Ghép chữ để nhớ</b>${parts}</div>` : ""}${radLine(w)}
  ${ex ? `<div class="info"><b>Trong câu</b><div class="hz">${esc(ex[0])}</div><div class="mu">${esc(ex[1])}</div><div class="ln-b">${sayBtn(ex[0])}${micBtn(ex[0])}</div></div>` : ""}
  ${kin.length ? `<div class="info"><b>Từ cùng chữ</b>${kin.map(x => `<div><span class="hz">${esc(x[0])}</span> ${pyHTML(x[1])} · ${esc(x[2])}</div>`).join("")}</div>` : ""}`;
}
function lessonScreen() {
  const L = V.ls, t = L.q[L.i];
  if (!t) return lessonEnd();
  const w = t.w, done = t.pick !== undefined;
  const head = `<div class="ls-h"><button class="icon-btn" data-act="lquit" aria-label="Thoát bài học">✕</button><div class="bar"><i style="width:${(L.i / L.q.length * 100).toFixed(1)}%"></i></div><b>${L.combo > 1 ? "🔥" + L.combo : "⭐" + L.xp}</b></div>`;
  if (t.t === "intro") return head + `<section class="card">${introBody(w)}</section><button class="btn primary go3" data-act="lnext">Tiếp tục</button>`;
  if (t.t === "write") return head + `<div class="coach">${PANDA("")}<p>Câu cuối: tự đặt một câu với <span class="hz">${esc(w[0])}</span> nhé!</p></div><section class="card cx">${EX[w[0]] ? `<small class="mu">Ví dụ</small><div class="hz">${esc(EX[w[0]][0])}</div><div class="mu">${esc(EX[w[0]][1])}</div>` : ""}<textarea id="mine" rows="2" lang="zh-CN" aria-label="Câu của bạn" placeholder="Gõ câu tiếng Trung">${esc(S.mine[w[0]] || "")}</textarea><div class="ln-b"><button class="btn ghost" data-act="mine" data-v="${esc(w[0])}">Lưu câu</button><span id="mn" class="said" role="status"></span></div></section><button class="btn primary go3" data-act="lnext">Hoàn thành</button>`;
  const ask = { mean: "Từ này nghĩa là gì?", char: "Chọn chữ đúng", listen: "Bạn nghe thấy từ nào?", fill: "Điền từ còn thiếu" }[t.t];
  const prompt = t.t === "mean" ? `<div class="hz xl">${esc(w[0])}</div>` : t.t === "char" ? `<div class="vn">${esc(w[2])}</div>` : t.t === "listen" ? `<button class="btn primary hear" data-act="say" data-t="${esc(w[0])}" aria-label="Nghe lại">${ICON.sound}</button>` : `<div class="hz pl-s">${esc(EX[w[0]][0].replace(w[0], "＿＿"))}</div><div class="mu">${esc(EX[w[0]][1])}</div>`;
  const right = done && t.opts[t.pick] === w;
  return head + `<div class="coach">${PANDA(done && !right ? "sad" : "")}<p>${done ? (right ? ["Giỏi quá!", "Chuẩn luôn!", "Tuyệt vời!", "Đúng rồi!"][L.i % 4] : "Không sao, mình gặp lại nó sau.") : ask}</p></div>
  <div class="q-prompt">${prompt}</div>
  <div class="lopts">${t.opts.map((o, j) => `<button class="lo ${!done ? "" : o === w ? "g" : j === t.pick ? "b" : ""}" data-act="lopt" data-v="${j}"${done ? " disabled" : ""}>${t.t === "mean" ? esc(o[2]) : `<span class="hz">${esc(o[0])}</span>`}</button>`).join("")}</div>
  ${done ? `<div class="fb ${right ? "ok" : "no"}" role="status"><div><b>${right ? "Chính xác! +10" : "Đáp án đúng"}</b><div><span class="hz">${esc(w[0])}</span> ${pyHTML(w[1])} · ${esc(w[2])}</div></div><button class="btn primary go3" data-act="lnext">Tiếp tục</button></div>` : ""}`;
}
function lessonEnd() {
  const L = V.ls;
  if (!L.saved) {
    L.saved = true;
    L.words.forEach(w => { if (L.bad[w[0]]) markBad(w[0]); else { markGood(w[0]); S.known[w[0]] = Date.now(); } });
    gain(L.xp); logAct("c", L.words.length);
    if (L.day && L.list.every(w => S.known[w[0]])) step(L.day, "c"); else if (!L.day) step(todayPlan(), "c");
    save(); beep(true);
  }
  const left = L.review ? reviewList().length : L.list.filter(w => !S.known[w[0]]).length;
  return `${petals()}<section class="card center">${PANDA("jump")}<h2>${L.review ? "Ôn xong!" : "Xong bài học!"}</h2><div class="parts"><div><b>+${L.xp}</b><small>điểm</small></div><div><b>${L.words.length - Object.keys(L.bad).length}/${L.words.length}</b><small>${L.review ? "từ nhớ ngay" : "từ thuộc ngay"}</small></div><div><b>${L.best}</b><small>đúng liên tiếp</small></div></div>
  <p class="mu">${left ? "Còn " + left + (L.review ? " từ cần ôn." : " từ trong phần này.") : L.review ? "Hết từ cần ôn hôm nay! 🎉" : "Bạn đã học hết phần này! 🎉"}</p>
  <div class="row c">${left ? '<button class="btn primary" data-act="lmore">' + (L.review ? "Ôn tiếp" : "Học 5 từ nữa") + '</button>' : ""}<button class="btn ghost" data-act="lhome">Về Lộ trình</button></div></section>
  <section class="card">${L.words.map(wordRow).join("")}</section>`;
}
// vẽ nét viết và đọc to sau khi màn bài học hiện ra
function bindLesson() {
  const L = V.ls, t = L && L.q[L.i]; if (!t || L.shown === L.i) { if (t && t.t === "intro") drawLessonStrokes(t.w); return; }
  L.shown = L.i;
  if (t.t === "intro") { say(t.w[0]); drawLessonStrokes(t.w); }
  if (t.t === "listen") say(t.w[0]);
}
let LW = [];
function drawLessonStrokes(w) {
  LW = []; if (!window.HanziWriter || !$("#lw0")) return;
  const l = levelOf(w[0]), chars = Array.from(w[0]), size = Math.max(64, Math.min(130, Math.floor((Math.min(innerWidth - 90, 560) - 8 * (chars.length - 1)) / chars.length)));
  const acc = getComputedStyle(document.documentElement).getPropertyValue("--ac").trim() || "#c0392b";
  LW = chars.map((c, k) => { const el = $("#lw" + k); el.style.width = el.style.height = size + "px";
    return HanziWriter.create(el, c, { width: size, height: size, padding: 6, strokeColor: getComputedStyle(document.body).color, radicalColor: acc, strokeAnimationSpeed: 1.6, delayBetweenStrokes: 90, onLoadCharDataError: () => { el.textContent = c; }, charDataLoader: (ch, ok, err) => { loadStrokes(l).then(d => d[ch] ? ok(d[ch]) : err()).catch(err); } }); });
  playStrokes(); strokeStrip($("#lso"), w);
}
async function playStrokes() { for (const x of LW) await new Promise(r => x.animateCharacter({ onComplete: r })); }

/* ---------- Màn: Từ vựng ---------- */
const norm = s => s.normalize("NFD").replace(/[̀-ͯ\s]/g, "").toLowerCase().replace(/đ/g, "d");
// Âm Hán Việt: từ ghi riêng trong hanviet.json được ưu tiên, còn lại ghép từng chữ (chữ nhiều âm chọn theo pinyin).
function hvOf(w) {
  if (w[0].length > 1 && HV[w[0]]) return HV[w[0]];
  const py = w[1].toLowerCase().split(" "), out = Array.from(w[0]).filter(c => /[\u3400-\u9fff]/.test(c)).map((c, j) => HV[c + " " + py[j]] || HV[c]);
  return out.every(Boolean) ? out.join(" ") : "";
}
const hvLine = w => { const v = hvOf(w); return v ? `<div class="hv">Hán Việt: <b>${esc(v)}</b></div>` : ""; };
const wordRow = w => `<div class="wr"><span class="hz">${hzHTML(w[0], w[1])}</span>${picTag(w[0])}<div class="m"><div class="p">${pyHTML(w[1])}${S.known[w[0]] ? '<span class="badge k">đã thuộc</span>' : ""}${S.weak[w[0]] ? '<span class="badge w">hay sai</span>' : ""}</div><div>${esc(w[2])}</div>${hvLine(w)}${memoLine(w[0])}<div class="e">${esc(w[3] || "")}</div></div>${sayBtn(w[0])}</div>`;
function wordsList() {
  const k = norm(V.q);
  const hit = w => { const s = w.join("|") + "|" + hvOf(w); return norm(s).indexOf(k) >= 0 || norm(s.replace(/[ǖǘǚǜü]/g, "v")).indexOf(k) >= 0; };
  let list = k ? everything().filter(hit) : V.src === "weak" ? weakList() : lvl(V.lv);
  if (V.filter === "known") list = list.filter(w => S.known[w[0]]);
  else if (V.filter === "todo") list = list.filter(w => !S.known[w[0]]);
  const total = list.length; if (k) list = list.slice(0, 150);
  return `<p class="mu" style="margin:4px 0">${total} từ${k ? " (tìm trong cả HSK1–4)" : ""}${total > list.length ? ` · đang hiện ${list.length} từ đầu` : ""}</p><div class="words">${list.map(wordRow).join("")}</div>`;
}
function viewWords() {
  const F = [["all", "Tất cả"], ["todo", "Chưa thuộc"], ["known", "Đã thuộc"]];
  return lvBar() + toolCard() + myCard() + `<input type="search" id="s" placeholder="Tìm chữ Hán, pinyin (không dấu cũng được), Hán Việt, nghĩa Việt hoặc Anh" value="${esc(V.q)}" aria-label="Tìm từ">
  <div class="filters">${F.map(f => `<button class="pill ${V.filter === f[0] ? "on" : ""}" data-act="filter" data-v="${f[0]}">${f[1]}</button>`).join("")}</div><div id="l">${wordsList()}</div>`;
}

/* ---------- Bộ thủ ---------- */
// Mỗi chữ Hán trong từ: bộ thủ, tên Hán Việt và ý nghĩa gợi nhớ.
function radLine(w) {
  const seen = {};
  const rows = Array.from(w[0]).map(c => { const r = RAD.c[c]; if (!r || seen[c]) return ""; seen[c] = 1; const n = RAD.n[r];
    return `<span class="rad"><span class="hz">${esc(c)}</span> bộ <span class="hz">${esc(r)}</span> <b>${esc(n[0])}</b>: ${esc(n[1])}</span>`; }).join("");
  return rows ? `<div class="rads">${rows}</div>` : "";
}

/* ---------- Câu ví dụ và đặt câu ---------- */
// Bắt vài lỗi hay gặp. shortcut: chỉ là luật đơn giản, không chấm hết ngữ pháp; muốn chấm thật cần dịch vụ AI.
const MEAS = "个本只张件次位杯瓶块条岁天口辆双家种";
function sentCheck(h, t) {
  const bad = [], warn = [], q = t.match(/什么|谁|哪|怎么|几(?!乎)|多少|为什么/);
  if (t.indexOf(h) < 0) bad.push("Câu chưa có từ " + h + ".");
  else if (hanN(t) <= h.length) bad.push("Hãy viết thành câu, đừng chỉ chép lại từ.");
  if (q && /吗/.test(t) && !/知道|告诉|问|记得|明白|清楚|觉得/.test(t)) bad.push("Câu đã có từ hỏi " + q[0] + " thì không thêm 吗 ở cuối.");
  if (/是(很|非常|太|特别)[\u3400-\u9fff]{1,2}[。！？!?.]?$/.test(t)) bad.push("Trước tính từ không dùng 是. Nói 他很高, không nói 他是很高.");
  const two = t.match(new RegExp("(^|[^第十])二([" + MEAS + "])"));
  if (two) bad.push("Trước lượng từ dùng 两, không dùng 二: 两" + two[2] + ".");
  if (/[a-zA-Z]/.test(t)) warn.push("Câu có chữ cái Latin, hãy gõ bằng chữ Hán.");
  const odd = splitHan(t).filter(x => !byH(x)).slice(0, 3);
  if (odd.length) warn.push("Chữ " + odd.join(", ") + " không thuộc từ nào trong HSK1–4. Xem lại có gõ nhầm không.");
  if (!/[。！？!?.]$/.test(t)) warn.push("Nhớ thêm dấu 。 hoặc ？ ở cuối câu.");
  return { bad: bad, warn: warn };
}
const GROW = [
  [/昨天|今天|明天|现在|每天|上午|下午|晚上|早上|周末|去年|明年|以前|以后|[点年月号]/, "Thêm thời gian, đặt trước động từ:", "昨天 · 每天 · 周末 · 晚上八点"],
  [/在/, "Thêm nơi chốn với 在, đặt trước động từ:", "在学校 · 在家 · 在公司"],
  [/很|非常|太|有点儿|特别|比较|真/, "Thêm mức độ trước tính từ:", "很 · 非常 · 有点儿 · 特别"],
  [/和|跟|一起/, "Thêm người cùng làm:", "跟朋友一起 · 和妈妈"],
  [/因为|所以|但是|可是|如果|虽然/, "Nối thêm một vế:", "因为…，所以… · 虽然…，但是… · 如果…，就…"]
];
// Câu mẫu có từ này, lấy từ câu ví dụ, câu luyện và bài đọc; ưu tiên câu dài hơn câu của người học.
function modelSents(h, n) {
  const seen = {}, out = [], add = (zh, vi) => { zh = zh.replace(/ /g, ""); if (seen[zh] || splitHan(zh).indexOf(h) < 0) return; seen[zh] = 1; out.push([zh, vi]); };
  if (EX[h]) add(EX[h][0], EX[h][1]);
  Object.keys(ST || {}).forEach(l => ST[l].forEach(x => add(x[0], x[1])));
  Object.keys(RD || {}).forEach(l => RD[l].forEach(r => r.s.forEach(x => add(x[1], x[2]))));
  const longer = out.filter(x => hanN(x[0]) > n).sort((a, b) => hanN(a[0]) - hanN(b[0]));
  return (longer.length ? longer : out).slice(0, 3);
}
function sentHelp(h, t) {
  const c = sentCheck(h, t), g = c.bad.length ? [] : GROW.filter(x => !x[0].test(t)).slice(0, 3), m = modelSents(h, hanN(t));
  const li = (a, cls) => a.length ? `<ul${cls ? ` class="${cls}"` : ""}>${a.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
  return `<div class="info sfb">${c.bad.length ? '<b class="no">✗ Cần sửa</b>' : '<b class="ok">✓ Máy không thấy lỗi hay gặp</b>'}${li(c.bad.map(esc))}${li(c.warn.map(esc), "mu")}
    ${g.length ? `<b>Viết câu dài hơn</b>${li(g.map(x => esc(x[1]) + ` <span class="hz">${esc(x[2])}</span>`))}` : ""}
    ${m.length ? `<b>Câu mẫu có ${esc(h)}</b>${m.map(x => `<div class="smod"><span class="hz">${esc(x[0])}</span>${sayBtn(x[0])}<div class="mu">${esc(x[1])}</div></div>`).join("")}` : ""}
    <p class="mu" style="font-size:13px;margin:6px 0 0">Máy chỉ bắt lỗi chữ và vài lỗi hay gặp, không chấm được hết ngữ pháp.</p></div>`;
}
function sentenceBox(w) {
  const h = w[0], x = EX[h], mine = S.mine[h];
  return `<section class="card cx" id="cx" hidden>${x ? `<small class="mu">Câu ví dụ</small><div class="hz">${esc(x[0])}</div><div class="mu">${esc(x[1])}</div><div class="ln-b">${sayBtn(x[0])}${micBtn(x[0])}</div>` : ""}
    <label for="mine" style="display:block;margin-top:12px"><b>Đặt câu của bạn với <span class="hz">${esc(h)}</span></b></label>
    <textarea id="mine" rows="2" lang="zh-CN" placeholder="Gõ một câu tiếng Trung có từ này">${esc(mine || "")}</textarea>
    <div class="ln-b"><button class="btn ghost" data-act="mine" data-v="${esc(h)}">Kiểm tra và lưu</button><button class="btn ghost" data-act="sayMine">Nghe câu của tôi</button><span id="mn" class="said" role="status">${mine ? "Đã lưu" : ""}</span></div>
    <div id="mnfb" aria-live="polite">${mine ? sentHelp(h, mine) : ""}</div>
    <label for="memo" style="display:block;margin-top:12px"><b>Mẹo nhớ của bạn</b></label>
    <input id="memo" value="${esc(S.memo[h] || "")}" placeholder="Ví dụ: 好 = 女 + 子, có vợ có con là tốt">
    <div class="ln-b"><button class="btn ghost" data-act="memo" data-v="${esc(h)}">Lưu mẹo</button>${x ? report(x[0]) : ""}</div></section>`;
}

/* ---------- Luyện nói ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const micBtn = t => SR ? `<button class="icon-btn" data-act="mic" data-t="${esc(t)}" aria-label="Đọc thử">${ICON.mic}</button><span class="said" role="status"></span>` : "";
const micNote = () => `<p class="mu" style="font-size:13px">${SR ? "Bấm micro rồi đọc to câu đó. Trình duyệt có thể gửi giọng nói tới dịch vụ của hãng (ví dụ Google) để nhận dạng. Máy so chữ nghe được, không chấm thanh điệu." : "Trình duyệt này không nhận giọng nói. Muốn luyện nói hãy mở bằng Chrome hoặc Edge."}</p>`;
// Chỉ giữ chữ Hán; số Ả Rập (máy hay trả về "3点") đổi lại thành chữ. shortcut: chỉ đúng tới 99.
const plain = t => String(t).replace(/\d+/g, n => { const d = "零一二三四五六七八九", v = +n; return v < 10 ? d[v] : v < 100 ? (v < 20 ? "" : d[Math.floor(v / 10)]) + "十" + (v % 10 ? d[v % 10] : "") : n; }).replace(/[^\u3400-\u9fff]/g, "").replace(/两/g, "二").replace(/[她它]/g, "他");
// Tỉ lệ chữ của câu mẫu có trong lời nói, đúng thứ tự (dãy con chung dài nhất).
function matchRate(want, got) {
  const a = plain(want), b = plain(got); if (!a) return 0;
  let row = new Array(b.length + 1).fill(0);
  for (let i = 0; i < a.length; i++) { const next = [0]; for (let j = 0; j < b.length; j++) next.push(a[i] === b[j] ? row[j] + 1 : Math.max(next[j], row[j + 1])); row = next; }
  return row[b.length] / Math.max(a.length, b.length);
}
let rec = null;
function listenMe(el) {
  if (rec) { rec.abort(); rec = null; }
  const out = el.nextElementSibling, want = el.dataset.t;
  try { speechSynthesis.cancel(); } catch (e) {}
  const r = rec = new SR(); r.lang = "zh-CN"; r.maxAlternatives = 5;
  let heard = false;
  const show = (text, cls) => { out.textContent = text; out.className = "said " + (cls || ""); };
  r.onresult = e => {
    heard = true;
    const alts = Array.from(e.results[0]).map(x => x.transcript);
    const best = alts.map(t => [matchRate(want, t), t]).sort((x, y) => y[0] - x[0])[0];
    skillLog("s", best[0] >= .6);
    const q = tab === "quiz" && !V.quiz && exQ();
    if (q && q.k === "speak" && q.zh === want) {
      if (q.rate === undefined) { logAct("q"); if (best[0] >= .6) { logAct("ok"); gain(5); } save(); }
      q.rate = Math.max(q.rate || 0, best[0]); keepExam();
    }
    show((best[0] >= .9 ? "✓ Tốt" : best[0] >= .6 ? "Gần đúng" : "Chưa đúng") + " " + Math.round(best[0] * 100) + "% · máy nghe: " + best[1], best[0] >= .9 ? "ok" : best[0] >= .6 ? "mid" : "no");
  };
  r.onerror = e => { heard = true; show(e.error === "not-allowed" || e.error === "service-not-allowed" ? "Chưa được phép dùng micro." : e.error === "no-speech" ? "Chưa nghe thấy gì, thử lại." : "Không nhận dạng được (" + e.error + ").", "no"); };
  r.onend = () => { if (!heard) show("Chưa nghe thấy gì, thử lại."); if (rec === r) rec = null; };
  show("Đang nghe…");
  try { r.start(); } catch (e) { show("Không bật được micro.", "no"); }
}

/* ---------- Nghe thụ động ---------- */
// Máy tự đọc lần lượt: tiếng Trung, nghĩa tiếng Việt (nếu máy có giọng Việt), rồi tiếng Trung lần nữa.
// shortcut: giọng đọc của trình duyệt thường dừng khi khóa màn hình; muốn nghe lúc tắt màn hình phải có file âm thanh thật.
const PL = { on: false, i: 0, gen: 0, key: "", list: [], lock: null, timer: 0 };
const viVoice = () => { try { return speechSynthesis.getVoices().filter(v => /^vi/i.test(v.lang))[0]; } catch (e) { return null; } };
function plList(lv) {
  const src = V.psrc || "words", key = src + lv + S.std + V.src;
  if (PL.key !== key) {
    PL.key = key; PL.i = 0;
    PL.list = src === "les" ? (RD[lv] || []).reduce((all, l) => all.concat(l.s.map(s => ({ zh: s[1].replace(/ /g, ""), vi: s[2], sub: l.t }))), [])
      : shuf(V.src === "weak" ? weakList() : lvl(lv)).map(w => ({ zh: w[0], py: w[1], vi: w[2] }));
  }
  return PL.list;
}
function plStop() {
  PL.on = false; PL.gen++; clearTimeout(PL.timer);
  try { speechSynthesis.cancel(); } catch (e) {}
  if (PL.lock) { PL.lock.release(); PL.lock = null; }
}
function plSpeak(text, voice, lang, next) {
  const gen = PL.gen;
  let done = false;
  // có trình duyệt không bao giờ báo đọc xong, nên kèm hẹn giờ dự phòng
  const go2 = () => { if (done || gen !== PL.gen) return; done = true; clearTimeout(PL.timer); PL.timer = setTimeout(next, 600); };
  PL.timer = setTimeout(go2, 2500 + text.length * 450);
  try { const u = new SpeechSynthesisUtterance(text); u.lang = lang; if (voice) u.voice = voice; u.rate = lang === "zh-CN" ? +S.rate || .8 : 1; u.onend = go2; u.onerror = go2; PL.u = u; speechSynthesis.speak(u); } catch (e) {}
}
function plPlay() {
  if (!PL.on || !PL.list.length) return;
  const x = PL.list[PL.i], vi = viVoice(), zh = next => plSpeak(x.zh, zhVoice, "zh-CN", next);
  const forward = () => { PL.i = (PL.i + 1) % PL.list.length; render(); plPlay(); };
  // nghĩa dài thì chỉ đọc ý đầu cho gọn
  const meaning = x.py ? x.vi.replace(/\([^)]*\)/g, "").split(";")[0] : x.vi;
  const ex = x.py && !V.pnoex ? EX[x.zh] : null;
  const after = !ex ? forward : () => plSpeak(ex[0], zhVoice, "zh-CN", () => vi && !V.pmute ? plSpeak(ex[1], vi, "vi-VN", () => plSpeak(ex[0], zhVoice, "zh-CN", forward)) : plSpeak(ex[0], zhVoice, "zh-CN", forward));
  zh(() => vi && !V.pmute ? plSpeak(meaning, vi, "vi-VN", () => zh(after)) : zh(after));
}
function plView(lv) {
  const list = plList(lv), x = list[PL.i];
  const chip = (act, v, on, label) => `<button class="pill ${on ? "on" : ""}" data-act="${act}" data-v="${v}">${label}</button>`;
  return lvBar() + `<div class="chips-row">${chip("psrc", "words", V.psrc !== "les", "Từ vựng")}${chip("psrc", "les", V.psrc === "les", "Câu trong bài đọc")}${chip("pmute", "", !V.pmute, "Đọc nghĩa tiếng Việt")}${V.psrc !== "les" ? chip("pnoex", "", !V.pnoex, "Đọc câu ví dụ") : ""}</div>
  ${!x ? '<p class="mu">Chưa có gì để nghe.</p>' : `<section class="card center pl"><small class="mu">${PL.i + 1} / ${list.length}${x.sub ? " · " + esc(x.sub) : ""}</small>
    <div class="hz ${x.py ? "xl" : "pl-s"}">${esc(x.zh)}</div>${x.py ? `<div class="py">${pyHTML(x.py)}</div>` : ""}<div class="vn">${esc(x.vi)}</div>${x.py ? radLine([x.zh]) : ""}${x.py && !V.pnoex && EX[x.zh] ? `<div class="ex"><div class="hz">${esc(EX[x.zh][0])}</div><div class="mu">${esc(EX[x.zh][1])}</div></div>` : ""}
    <div class="row c"><button class="btn ghost" data-act="pstep" data-v="-1">← Trước</button><button class="btn primary" data-act="ptoggle">${PL.on ? "⏸ Tạm dừng" : "▶ Bật nghe"}</button><button class="btn ghost" data-act="pstep" data-v="1">Sau →</button></div></section>`}
  <p class="mu" style="font-size:14px">Bật lên rồi vừa làm việc khác vừa nghe. Nên để màn hình sáng: nhiều điện thoại tắt giọng đọc khi khóa máy.${viVoice() ? "" : " Máy này chưa có giọng tiếng Việt nên chỉ đọc tiếng Trung."}</p>`;
}

/* ---------- Phim, nhạc, luyện nghe ---------- */
// Phần tử thứ 4: phụ đề YouTube có sẵn (kiểm 14/12/2026). Video không có phụ đề thì nút bật tắt không có tác dụng.
// Video của kênh chính thức, phát bằng trình nhúng của YouTube. Mã video đã kiểm là cho phép nhúng (13/12/2026).
const MEDIA = [
  ["Hoạt hình & phim", [
    ["IQOmQeHg5CE", "Heo Peppa: Ông già Noel đến thăm (小猪佩奇)", "HSK1–2 · 5 phút"],
    ["qgpFNSgoMJk", "Heo Peppa: tuyển tập 1 tiếng", "HSK1–2"],
    ["E3fs9Q4ppfk", "Đồ Đồ tai to, tập 1 (大耳朵图图)", "HSK2–3 · 12 phút"],
    ["lt5MFGQpTv8", "Đồ Đồ tai to: Cả nhà ăn buffet", "HSK2–3 · 12 phút"],
    ["kqxzTZ6Jp-M", "Lấy danh nghĩa người nhà, tập 1 (以家人之名)", "HSK4 · 44 phút", "vi"]
  ]],
  ["Nhạc", [
    ["IgvDMB5fR-8", "月亮代表我的心 · Đặng Lệ Quân", "Chậm, từ đơn giản"],
    ["5eF8oOWtsk4", "甜蜜蜜 · Đặng Lệ Quân", "Giai điệu quen"],
    ["6lbPgfKK7m4", "朋友 · Châu Hoa Kiện", "Tình bạn", "zh,vi"],
    ["bBcp_ljCBGU", "童话 · Quang Lương", "Đồng thoại", "zh,vi"],
    ["YD9r_tTtlaA", "小幸运 · Điền Phức Chân", "Chút may mắn"],
    ["sHD_z90ZKV0", "稻香 · Châu Kiệt Luân", "Nhanh, khó hơn"]
  ]],
  ["Luyện nghe & podcast", [
    ["mfBwNIjMbss", "Mandarin Corner: từ và câu HSK1", "HSK1 · 1 tiếng rưỡi"],
    ["g3I_yQni6jI", "Mandarin Corner: từ và câu HSK4", "HSK4 · hơn 4 tiếng"],
    ["3K0ZuwwdNco", "Đi tìm việc (nói chậm)", "HSK4 · 12 phút"],
    ["BA1j21d6ikk", "Phỏng vấn xin việc (nói chậm)", "HSK4 · 15 phút"]
  ]]
];
const ytId = t => { const m = String(t).trim().match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || String(t).trim().match(/^([\w-]{11})$/); return m ? m[1] : ""; };
const player = id => id ? `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&${S.cc === "off" ? "cc_load_policy=0" : "cc_load_policy=1&cc_lang_pref=" + (S.cc === "vi" ? "vi" : "zh")}" title="Trình phát video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>` : '<p class="mu">Chọn một video bên dưới để xem ngay tại đây.</p>';
const bare = t => String(t).normalize("NFD").replace(/[\u0300-\u036f\s]/g, "").toLowerCase();
function findWords(q) {
  const k = bare(q); if (!k) return "";
  const seen = {}, hit = everything().filter(w => { if (seen[w[0]]) return false; const ok = w[0] === q.trim() || bare(w[1]) === k || (k.length > 1 && (w[0].indexOf(q.trim()) >= 0 || bare(w[1]).indexOf(k) === 0 || w[2].toLowerCase().indexOf(q.trim().toLowerCase()) >= 0)); if (ok) seen[w[0]] = 1; return ok; });
  hit.sort((a, b) => (a[0] === q.trim() || bare(a[1]) === k ? 0 : 1) - (b[0] === q.trim() || bare(b[1]) === k ? 0 : 1));
  return hit.slice(0, 8).map(w => `<div class="wr">${picTag(w[0])}<div class="m"><div class="hz">${esc(w[0])}</div><div>${pyHTML(w[1])} · ${esc(w[2])}</div></div>${sayBtn(w[0])}<button class="btn ${S.weak[w[0]] ? "good" : "ghost"}" data-act="addw" data-v="${esc(w[0])}">${S.weak[w[0]] ? "✓ Đang ôn" : "+ Ôn"}</button></div>`).join("") || '<p class="mu">Không thấy trong danh sách HSK1–4.</p>';
}
function mediaView() {
  const cur = MEDIA.reduce((a, g) => a.concat(g[1]), []).filter(r => r[0] === V.yt)[0];
  return `<div class="seg cc">${[["zh", "Phụ đề Trung"], ["vi", "Phụ đề Việt"], ["off", "Tắt phụ đề"]].map(t => `<button class="${(S.cc || "zh") === t[0] ? "on" : ""}" data-act="cc" data-v="${t[0]}">${t[1]}</button>`).join("")}</div>
  ${V.yt && cur && !cur[3] ? `<p class="mu" style="font-size:14px;margin:0 0 8px">Video này không có phụ đề trên YouTube, nút trên không có tác dụng. Một số video có sẵn chữ trong hình.</p>` : ""}
  <div id="player">${player(V.yt)}</div>
  <section class="card"><h3>Nghe được từ nào, ghi từ đó</h3><p class="mu" style="margin:6px 0 10px">Gặp từ lạ thì tạm dừng video, gõ chữ Hán, pinyin (không cần dấu) hoặc nghĩa rồi bấm “+ Ôn”.</p>
    <input type="text" id="fq" aria-label="Tìm từ vừa nghe" placeholder="Ví dụ: pengyou, 朋友, bạn bè" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(V.fq || "")}"><div id="fl">${findWords(V.fq || "")}</div></section>` +
    MEDIA.map(g => `<h3 class="src-h">${g[0]}</h3><div class="vids">` + g[1].map(r => `<button class="vid" data-act="play" data-v="${r[0]}"><img src="https://i.ytimg.com/vi/${r[0]}/mqdefault.jpg" alt="" loading="lazy"><b>${esc(r[1])}</b><small>${esc(r[2])}${r[3] ? " · CC " + r[3].split(",").map(l => l === "zh" ? "Trung" : "Việt").join(", ") : ""}</small></button>`).join("") + "</div>").join("") +
    `<section class="card"><h3>Muốn xem video khác?</h3><p class="mu" style="margin:6px 0 10px">Dán liên kết YouTube vào đây, video sẽ phát ngay trong app.</p><input type="text" id="yl" aria-label="Liên kết YouTube" placeholder="https://youtu.be/..."><div class="ln-b"><button class="btn primary" data-act="playlink">Phát</button></div></section>
    <p class="mu" style="font-size:14px">Video thuộc các kênh đăng chúng và phát qua YouTube, cần có mạng, có thể có quảng cáo.</p>`;
}
/* ---------- Màn: Đọc & nghe ---------- */
const lookup = t => { const seen = {}; return everything().filter(w => w[0] === t && !seen[w[1] + w[2]] && (seen[w[1] + w[2]] = 1)); };
const tokens = (zh, i) => zh.split(" ").map((t, j) => /[\u3400-\u9fff]/.test(t) ? `<button class="tok ${V.tok && V.tok.id === i + "-" + j ? "on" : ""}" data-act="tok" data-v="${i}-${j}">${esc(t)}</button>` : esc(t)).join("");
// Từ không có trong danh sách (tên riêng, cụm ghép) thì tra từng chữ.
function tokInfo(t) {
  let found = lookup(t);
  if (!found.length) found = Array.from(t).reduce((all, c) => all.concat(lookup(c)), []);
  return `<div class="tok-info">${found.length ? found.slice(0, 4).map(w => `<div><span class="hz">${esc(w[0])}</span> <b>${pyHTML(w[1])}</b> ${esc(w[2])}${radLine(w)}</div>`).join("") : "<div>" + esc(t) + ": chưa có trong danh sách từ.</div>"}</div>`;
}
function viewRead() {
  const mode = V.rmode || "les", lv = V.src === "weak" ? 1 : V.lv;
  const tabs = `<div class="seg">${[["les", "Bài đọc"], ["listen", "Nghe thụ động"], ["media", "Phim · Nhạc"]].map(t => `<button class="${mode === t[0] ? "on" : ""}" data-act="rmode" data-v="${t[0]}">${t[1]}</button>`).join("")}</div>`;
  return tabs + (mode === "listen" ? plView(V.lv) : mode === "media" ? mediaView() : lessonView(lv));
}
function lessonView(lv) {
  const list = RD[lv] || [], x = V.les != null && V.lesLv === lv ? list[V.les] : null;
  if (!x) return lvBar() + (list.length ? list.map((l, k) => { const d = S.read[lv + ":" + l.t];
    return `<button class="card les" data-act="les" data-v="${k}"><span class="tag">${esc(l.k)}</span><b>${esc(l.t)}</b><small class="mu">${d ? "Đã làm: đúng " + esc(d) : l.s.length + " câu · " + l.q.length + " câu hỏi"}</small></button>`; }).join("") : '<p class="mu">Chưa có bài đọc.</p>');
  return `<div class="row"><button class="btn ghost" data-act="les" data-v="-1">← Danh sách bài</button><button class="btn primary" data-act="playall">${ICON.sound} Nghe cả bài</button></div>
  <section class="card" style="margin-top:12px"><span class="tag">HSK${lv} · ${esc(x.k)}</span><h3 style="margin-top:4px">${esc(x.t)}</h3><p class="mu" style="font-size:13px;margin:4px 0 0">Chạm vào một từ để xem pinyin và nghĩa.</p>
  ${x.s.map((s, i) => `<div class="ln">${s[0] ? `<small class="mu">${esc(s[0])}</small>` : ""}<div class="hz">${tokens(s[1], i)}</div>${V.tok && V.tok.id.split("-")[0] === String(i) ? tokInfo(V.tok.t) : ""}${V.vi ? `<div class="mu">${esc(s[2])}</div>` : ""}<div class="ln-b">${sayBtn(s[1].replace(/ /g, ""))}${micBtn(s[1].replace(/ /g, ""))}</div></div>`).join("")}
  <div class="row c" style="margin-top:12px"><button class="btn ghost" data-act="vi">${V.vi ? "Ẩn bản dịch" : "Hiện bản dịch"}</button></div>${micNote()}</section>
  <section class="card"><h3>Câu hỏi hiểu bài</h3>${x.q.map((q, i) => { const pick = V.rq[i], done = pick !== undefined;
    return `<div class="rq"><p><b>${i + 1}. ${esc(q[0])}</b></p>${V.ord[i].map(j => `<button class="opt ${!done ? "" : j === 0 ? "g" : j === pick ? "b" : ""}" data-act="rq" data-v="${i}-${j}"${done ? " disabled" : ""}>${esc(q[1][j])}</button>`).join("")}</div>`; }).join("")}
  ${Object.keys(V.rq).length === x.q.length ? `<p class="center"><b>Đúng ${x.q.filter((q, i) => V.rq[i] === 0).length}/${x.q.length} câu.</b></p>` : ""}</section>`;
}

/* ---------- Màn: Ngữ pháp & Nguồn ---------- */
function viewGrammar() {
  const lv = V.src === "weak" ? 1 : V.lv, gd = gramDue().length;
  return lvBar() + (gd ? `<section class="card due"><div><b>Ôn ngữ pháp · ${gd} mẫu</b><small>Mẫu đã học tới hạn nhắc lại</small></div><button class="btn primary" data-act="xset" data-v="gram">Ôn ngay</button></section>` : "") + G[lv].map((g, k) => `<section class="card gp"><span class="tag">HSK${lv} · mẫu ${k + 1}</span><h3 style="margin-top:4px">${esc(g[0])}</h3><div class="hz">${esc(g[1])} ${sayBtn(g[1])}</div><div class="mu">${esc(g[2])}</div>${g[3] ? gramMore(g[3], lv + "-" + k) : ""}</section>`).join("") + micNote() +
    `<p class="mu" style="font-size:14px">Muốn đọc sâu hơn, xem Chinese Grammar Wiki trong mục Nguồn.</p>`;
}
// Giải thích, ví dụ, lỗi hay sai và bài tập của một điểm ngữ pháp; đáp án đúng trong dữ liệu luôn đứng đầu.
function gramMore(x, id) {
  return `<details data-g="${id}"${V.open[id] ? " open" : ""}><summary>Giải thích và bài tập</summary><p>${esc(x.g)}</p>
  ${x.v.map(e => `<div class="ex"><div class="hz">${esc(e[0])}</div><div class="mu">${esc(e[1])}</div><div class="ln-b">${sayBtn(e[0])}${micBtn(e[0])}</div></div>`).join("")}
  <p class="warn"><b>Lỗi hay sai:</b> ${esc(x.l)}</p>
  ${x.b.map((q, i) => { const key = id + "-" + i, pick = V.gx[key], done = pick !== undefined, ord = V.gord[key] || (V.gord[key] = shuf(q[2].map((o, j) => j)));
    return `<div class="rq"><p class="hz">${esc(q[0])}</p><p class="mu">${esc(q[1])}</p><div class="chips">${ord.map(j => `<button class="opt ${!done ? "" : j === 0 ? "g" : j === pick ? "b" : ""}" data-act="gx" data-v="${key}:${j}"${done ? " disabled" : ""}>${esc(q[2][j])}</button>`).join("")}</div></div>`; }).join("")}</details>`;
}
const SRC = [
  ["Kỳ thi HSK", [
    ["https://www.chinesetest.cn", "Trang thi HSK chính thức (CTI)", "Đăng ký thi, đề cương, đề mẫu có audio. Lịch thi và lệ phí lấy ở đây là chuẩn nhất."],
    ["https://studycli.org/vi/hsk/the-new-hsk/", "StudyCLI – HSK mới (tiếng Việt)", "Giải thích HSK 3.0 khác bản cũ ra sao."]
  ]],
  ["Tra từ", [
    ["https://hanzii.net", "Hanzii", "Từ điển Trung–Việt, có ví dụ và ứng dụng điện thoại."],
    ["https://hvdic.thivien.net", "Từ điển Hán Nôm (Thi Viện)", "Tra âm Hán Việt. Dùng để kiểm lại khi thấy âm trên trang này lạ."],
    ["https://www.pleco.com", "Pleco", "Ứng dụng từ điển trên điện thoại (tiếng Anh), bản cơ bản miễn phí."],
    ["https://www.mdbg.net/chinese/dictionary", "Từ điển MDBG", "Tra từ, tách bộ thủ (tiếng Anh)."]
  ]],
  ["Ngữ pháp & phát âm", [
    ["https://resources.allsetlearning.com/chinese/grammar/", "Chinese Grammar Wiki (AllSet Learning)", "Ngữ pháp miễn phí, chia theo cấp (tiếng Anh)."],
    ["https://resources.allsetlearning.com/chinese/pronunciation/", "Chinese Pronunciation Wiki", "Pinyin và thanh điệu (tiếng Anh)."]
  ]],
  ["Luyện đọc & nghe", [
    ["https://hskreading.com", "HSK Reading", "Bài đọc ngắn chia theo cấp HSK."],
    ["https://mandarinbean.com", "Mandarin Bean", "Bài đọc theo cấp HSK, có audio."],
    ["https://duchinese.net", "Du Chinese", "Ứng dụng đọc truyện phân cấp, một phần phải trả phí."],
    ["https://www.thechairmansbao.com", "The Chairman's Bao", "Tin tức viết lại theo cấp độ, có thể phải trả phí."],
    ["https://www.hackingchinese.com", "Hacking Chinese", "Bài viết về cách học và danh sách tài nguyên (tiếng Anh)."]
  ]],
  ["Ôn từ", [
    ["https://apps.ankiweb.net", "Anki", "Thẻ từ ôn ngắt quãng, tự tạo bộ thẻ riêng."]
  ]],
  ["Dữ liệu dùng trên trang này", [
    ["https://github.com/drkameleon/complete-hsk-vocabulary", "complete-hsk-vocabulary", "Danh sách từ HSK 2.0 và 3.0 (MIT)."],
    ["https://github.com/ph0ngp/CVDICT", "CVDICT – từ điển Trung–Việt", "Nguồn nghĩa tiếng Việt, đã rút gọn và sửa tay một phần (CC BY-SA 4.0)."],
    ["https://github.com/OpenCidian/opencidian-data", "OpenCidian – âm Hán Việt", "Phần lớn theo từ điển Thiều Chửu, đã chọn âm chính và sửa tay (CC BY-SA 4.0)."],
    ["https://github.com/skishore/makemeahanzi", "Make Me a Hanzi – bộ thủ", "Bộ thủ của từng chữ (LGPL); tên tiếng Việt do trang soạn."],
    ["https://github.com/chanind/hanzi-writer", "Hanzi Writer + hanzi-writer-data", "Hoạt ảnh và chấm điểm thứ tự nét (MIT; dữ liệu nét theo Arphic Public License)."]
  ]]
];
function viewSources() {
  const exam = `<section class="card"><h3>Lịch thi HSK 2027</h3><p style="margin:8px 0 0">Đợt đầu: <b>9/1/2027</b>. Hạn đăng ký thi trên giấy <b>13/12/2026</b>, thi trên máy <b>30/12/2026</b>.</p><p class="mu" style="margin:6px 0 0;font-size:14px">Ghi ngày 13/12/2026 theo <a href="https://www.thatsmandarin.com/hsk/hsk-exam-dates-fees-2027/" target="_blank" rel="noopener">các trang bên thứ ba</a>, chưa đối chiếu được với CTI. Kiểm tra lại trên chinesetest.cn trước khi đăng ký.</p></section>`;
  return exam + SRC.map(g => `<h3 class="src-h">${g[0]}</h3>` + g[1].map(r => `<a class="card src" href="${r[0]}" target="_blank" rel="noopener"><b>${r[1]} ↗</b><div class="mu">${r[2]}</div></a>`).join("")).join("") +
    `<section class="card"><h3>Về dữ liệu</h3><p class="mu" style="margin:8px 0 0">Nghĩa tiếng Việt được ghép tự động từ từ điển rồi sửa tay một phần. Mỗi từ có thêm nghĩa tiếng Anh để đối chiếu; khi hai nghĩa vênh nhau, tin nghĩa tiếng Anh. Câu mẫu, câu ví dụ, bài đọc và giải thích ngữ pháp do trang soạn bằng AI, chưa được người bản xứ soát. Phát âm dùng giọng tiếng Trung có sẵn trên máy bạn.</p></section>`;
}

/* ---------- Điều hướng & vẽ ---------- */
function fromHash() { const h = location.hash.slice(1); tab = TABS.some(t => t[0] === h) ? h : "plan"; }
function go(t) { if (location.hash !== "#" + t) { try { location.hash = t; } catch (e) { tab = t; render(); } } else { tab = t; render(); } }
function render() {
  renderNav(); renderTop();
  if (!W) return;
  keepExam();
  if (V.src === "weak" && !weakList().length) V.src = "lv";
  const m = $("#m");
  m.innerHTML = tab === "plan" ? viewPlan() : tab === "flashcard" ? viewCard() : tab === "quiz" ? viewQuiz() : tab === "write" ? viewWrite() : tab === "words" ? viewWords() : tab === "grammar" ? viewGrammar() : tab === "read" ? viewRead() : viewSources();
  m.querySelectorAll("details[data-g]").forEach(d => d.ontoggle = () => { V.open[d.dataset.g] = d.open; });
  // chỉ chạy hiệu ứng chuyển cảnh khi đổi màn, không chạy lại mỗi lần bấm nút
  m.classList.remove("in");
  if (V.shown !== tab) { V.shown = tab; void m.offsetWidth; m.classList.add("in"); }
  if (tab === "plan") bindPlan();
  const fq = $("#fq"); if (fq) fq.oninput = () => { V.fq = fq.value; $("#fl").innerHTML = findWords(fq.value); };
  if (tab === "write") drawWriter();
  if (tab === "flashcard" && V.ls) bindLesson();
  const xa = $("#xans"); if (xa) xa.oninput = () => { const q = exQ(); if (q) { q.text = xa.value; keepExam(); const c = $("#xcount"); if (c) c.textContent = hanN(xa.value) + " chữ"; } };
  if (tab === "words") { const s = $("#s"); s.oninput = e => { V.q = e.target.value; $("#l").innerHTML = wordsList(); }; }
  const inp = tab === "quiz" && V.quiz && $("#ans");
  if (inp && !inp.disabled) { inp.focus(); inp.onkeydown = e => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); e.stopPropagation(); ACT.typed(); } }; }
  const Q = tab === "quiz" && V.quiz;
  if (Q && (Q.mode === "listen" || Q.mode === "hear") && Q.items[Q.n] && Q.pick === null && !Q.played) { Q.played = 1; say(Q.mode === "hear" ? sentText(Q.items[Q.n]) : Q.items[Q.n][0]); }
}
window.addEventListener("hashchange", () => { hidePop(); if (PL.on) plStop(); fromHash(); render(); window.scrollTo(0, 0); });

// Trang web không tự báo được khi đã đóng, nên giao việc nhắc cho ứng dụng Lịch (tệp .ics).
function icsText(time, start, end, url) {
  const t = time.replace(":", "") + "00", day = d => d.replace(/-/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//hsk//nhac hoc//VI", "BEGIN:VEVENT", "UID:hsk-nhac-hoc", "DTSTAMP:" + day(start) + "T000000Z",
    "DTSTART:" + day(start) + "T" + t, "DURATION:PT20M", "RRULE:FREQ=DAILY" + (end >= start ? ";UNTIL=" + day(end) + "T235959" : ";COUNT=90"),
    "SUMMARY:Học tiếng Trung HSK", "DESCRIPTION:Mở trang và làm 3 bước hôm nay: " + url,
    "BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:Đến giờ học tiếng Trung", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
function remind() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([icsText($("#rmt").value || "20:00", today(), S.end, location.href.split("#")[0])], { type: "text/calendar" }));
  a.download = "nhac-hoc-hsk.ics"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast("Mở tệp vừa tải để thêm vào Lịch");
}

/* ---------- Luyện thêm: các bộ bài dùng chung trình làm bài ---------- */
const gapHTML = (q, P) => q.ask.split("＿＿").map(s => P ? toks(s) : esc(s)).join(`<span class="gap">${q.checked ? esc(q.ans) : "＿＿"}</span>`);
const REPO = "https://github.com/yuzurin3104-crypto/hsk";
const report = t => t ? `<a class="linklike rep" href="${REPO}/issues/new?title=${encodeURIComponent("Báo câu sai: " + String(t).slice(0, 30))}&body=${encodeURIComponent("Câu: " + t + "\n\nSai ở đâu, nên sửa thế nào:\n")}" target="_blank" rel="noopener" title="Mở GitHub để gửi. Cần tài khoản GitHub, nội dung báo sẽ công khai.">⚑ Báo câu sai</a>` : "";
const memoLine = h => S.memo[h] ? `<div class="memo">💭 ${esc(S.memo[h])}</div>` : "";
const hvGuess = h => { const v = Array.from(h).map(c => HV[c] || "").join(" ").trim(); return v ? " · Hán Việt: " + v : ""; };
const splitHan = t => (String(t).match(/[\u3400-\u9fff]+/g) || []).reduce((a, r) => a.concat(cut(r)), []);
const toksAll = t => String(t).split(/([\u3400-\u9fff]+)/).map((s, i) => i % 2 ? toks(s) : esc(s)).join("");

// Sổ câu sai: bản sạch của câu đã sai (tối đa 100); làm đúng trong sổ thì gạch đi.
const qKey = q => [q.k, q.ask || q.zh || q.say || (q.x && q.x[0]) || (q.w && q.w[0]) || "", q.l ? q.l.t : ""].join("|");
function addWrong(q) {
  if (q.k === "speak" || q.k === "essay") return;
  const c = JSON.parse(JSON.stringify(q)), key = qKey(q);
  ["pick", "checked", "plays", "shown", "vi", "hide", "hinted", "nb"].forEach(k => delete c[k]);
  if (c.line) c.line = []; if (c.text !== undefined) c.text = "";
  S.wrongq = (S.wrongq || []).filter(e => e[0] !== key).concat([[key, c]]).slice(-100);
}
const dropWrong = key => { S.wrongq = (S.wrongq || []).filter(e => e[0] !== key); };

// Ngữ pháp theo lịch: S.gsrs["cấp:số"] = [bậc, ngày ôn], cùng nhịp với lịch ôn từ.
function gsched(k, ok) {
  const c = S.gsrs[k];
  if (!ok || !c) S.gsrs[k] = [0, addDays(1)];
  else if (c[1] <= today()) { const b = Math.min(c[0] + 1, GAP.length - 1); S.gsrs[k] = [b, addDays(GAP[b])]; }
}
// Mẫu đã học (ngày lộ trình đã qua, hoặc đã làm bài tập) và tới hạn.
function gramDue() {
  const t = today(), keys = {};
  plan().forEach(p => { if (p.g && iso(p.date) < t) keys[p.g[0] + ":" + G[p.g[0]].indexOf(p.g[1])] = 1; });
  Object.keys(S.gsrs).forEach(k => { keys[k] = 1; });
  return Object.keys(keys).filter(k => { const p = k.split(":"), g = G[p[0]], c = S.gsrs[k]; return g && g[+p[1]] && g[+p[1]][3] && (!c || c[1] <= t); });
}

// Cặp từ chỉ khác một âm người Việt hay nhầm (zh/j, n/l, an/ang…).
const SWAP = [[/^zh/, "j"], [/^j/, "zh"], [/^ch/, "q"], [/^q/, "ch"], [/^sh/, "x"], [/^x/, "sh"], [/^zh/, "z"], [/^z(?!h)/, "zh"], [/^ch/, "c"], [/^c(?!h)/, "ch"], [/^sh/, "s"], [/^s(?!h)/, "sh"], [/^n/, "l"], [/^l/, "n"], [/ang$/, "an"], [/an$/, "ang"], [/eng$/, "en"], [/en$/, "eng"], [/ing$/, "in"], [/in$/, "ing"]];
function pairQs(lv) {
  const sy = w => w[1].split(/\s+/).map(s => [norm(s), toneOf(s)]), key = a => a.map(x => x[0] + x[1]).join(" ");
  const pool = [1, 2, 3, 4].slice(0, lv).reduce((a, l) => a.concat(lvl(l)), []), idx = {}, out = [], used = {};
  pool.forEach(w => { const k = key(sy(w)); if (!idx[k]) idx[k] = w; });
  shuf(pool).forEach(w => {
    if (out.length >= 10 || used[w[0]]) return;
    const a = sy(w); let alt = null;
    a.forEach((x, i) => SWAP.forEach(s => { if (alt || !s[0].test(x[0])) return; const b = a.slice(); b[i] = [x[0].replace(s[0], s[1]), x[1]]; const o = idx[key(b)]; if (o && o[0] !== w[0] && !used[o[0]]) alt = o; }));
    if (!alt) return;
    used[w[0]] = used[alt[0]] = 1;
    const lab = x => x[0] + "　" + x[1];
    out.push(choiceQ({ task: "Nghe rồi chọn từ đúng", say: w[0], ans: lab(w), wrong: [lab(alt)], w, nohint: true, tr: w[0] + ": " + w[2] + " · " + alt[0] + ": " + alt[2] }));
  });
  return out;
}
function essayQs(lv) {
  const P = XT.pic || {};
  const pics = shuf(Object.keys(P).filter(h => byH(h) && EX[h] && levelOf(h) <= Math.max(lv, 1))).slice(0, lv >= 4 ? 1 : 3)
    .map(h => ({ k: "essay", task: "Nhìn tranh, đặt một câu có từ " + h, pic: P[h], w: [h], n: h.length + 5, s: EX[h][0], v: EX[h][1], text: "" }));
  const tasks = shuf((XT.essay || []).filter(e => e.lv <= lv)).slice(0, lv >= 4 ? 3 : 2).map(e => ({ k: "essay", task: e.p, w: e.w, n: e.n, s: e.s, v: e.v, text: "" }));
  return shuf(pics.concat(tasks));
}
const SETS = {
  nb: ["Sổ câu sai", () => shuf(S.wrongq || []).slice(0, 15).map(e => { const q = Object.assign(JSON.parse(JSON.stringify(e[1])), { nb: e[0] }); if (q.opts) q.opts = shuf(q.opts); if (q.tiles) q.tiles = shuf(q.tiles); return q; }), "Chưa có câu sai nào. Làm sai ở đề thi hay luyện đề thì câu sẽ vào đây."],
  gram: ["Ôn ngữ pháp", () => shuf(gramDue()).slice(0, 6).reduce((a, k) => { const p = k.split(":"), g = G[p[0]][+p[1]];
    return a.concat(g[3].b.map(b => choiceQ({ task: "Ngữ pháp · " + g[0], ask: b[0].replace(/_{2,}/g, "＿＿"), tr: b[1], ans: b[2][0], wrong: b[2].slice(1), why: g[0] + ". Ví dụ: " + g[1] + " (" + g[2] + ")", g: k, hz: true }))); }, []), "Chưa có mẫu ngữ pháp nào tới hạn ôn. Mẫu được tính là đã học sau ngày của nó trên lộ trình, hoặc khi bạn làm bài tập ở mục Ngữ pháp."],
  dict: ["Nghe chép", lv => shuf(ST[lv]).slice(0, 8).map(x => ({ k: "dict", zh: sentText(x), tr: x[1], text: "" }))],
  pair: ["Âm dễ nhầm", pairQs, "Chưa tìm được cặp từ nào ở cấp này."],
  tone: ["Nghe thanh điệu", lv => shuf(lvl(lv)).filter(w => w[1].split(/\s+/).length <= 2).slice(0, 10).map(w => choiceQ({ task: "Nghe rồi chọn pinyin đúng thanh", say: w[0], ans: w[1], wrong: toneVariants(w[1]).slice(0, 3), w, tr: w[0] + " " + w[1] + ": " + w[2] }))],
  speak: ["Nói theo", lv => speakSet(lv).qs, "Cấp này chưa có câu mẫu."],
  pic: ["Nhìn tranh", lv => picQs(lv, 10), "Chưa có tranh cho cấp này."],
  confuse: ["Từ dễ nhầm", () => shuf((XT.confuse || []).reduce((a, g) => a.concat(g.q.map(x => choiceQ({ task: "Từ dễ nhầm · " + g.t, ask: x[0], tr: x[1], ans: x[2], wrong: x[3], why: x[4], tip: g.g, hz: true }))), [])).slice(0, 10)],
  measure: ["Lượng từ", () => shuf(XT.measure || []).slice(0, 10).map(x => choiceQ({ task: "Chọn lượng từ đúng", ask: x[0], tr: x[1], ans: x[2], wrong: x[3], why: x[4], hz: true }))],
  essay: ["Viết câu, đoạn văn", essayQs]
};
function startSet(key) {
  const D = SETS[key], qs = D[1](V.lv);
  if (!qs.length) return toast(D[2] || "Chưa có câu để luyện");
  V.quiz = null; V.look = ""; V.ex = { std: S.std, lv: V.lv, secs: [{ name: D[0], min: 0, qs }], practice: true, part: key, s: 0, i: 0, end: Date.now(), arm: 0 };
  if (tab !== "quiz") go("quiz"); else render();
  window.scrollTo(0, 0);
}
function moreCard() {
  const nb = (S.wrongq || []).length, gd = gramDue().length;
  const b = (k, label, sub) => `<button class="mode" data-act="xset" data-v="${k}"><b>${label}</b><small>${sub}</small></button>`;
  return `<section class="card"><h3>Luyện thêm</h3><p class="mu" style="margin:4px 0 0">Chấm từng câu, có gợi ý và tra từ. Bài lấy theo cấp đang chọn.</p><div class="modes">${[
    b("nb", "📒 Sổ câu sai", nb ? nb + " câu chờ làm lại" : "Câu làm sai sẽ vào đây"),
    b("gram", "📐 Ôn ngữ pháp", gd ? gd + " mẫu tới hạn" : "Chưa có mẫu tới hạn"),
    b("dict", "✍️ Nghe chép", "Nghe câu rồi gõ lại"),
    b("pair", "👂 Âm dễ nhầm", "zh/j, n/l, an/ang…"),
    b("tone", "🎵 Nghe thanh điệu", "Nghe từ, chọn dấu thanh"),
    b("speak", "🎤 Nói theo", SR ? "Đọc to câu mẫu, máy chấm" : "Cần Chrome hoặc Edge để chấm"),
    b("pic", "🖼️ Nhìn tranh", "Nghe từ, chọn tranh"),
    b("confuse", "⚖️ Từ dễ nhầm", "不/没, 的/得/地…"),
    b("measure", "🔢 Lượng từ", "个, 本, 张, 条…"),
    b("essay", "📝 Viết câu, đoạn văn", V.lv >= 4 ? "Đoạn ngắn theo từ khóa" : "Nhìn tranh đặt câu")
  ].join("")}</div></section>`;
}

/* ---------- Tra cứu: tách câu, sổ từ riêng ---------- */
function toolCard() {
  const t = V.pz || "", seen = {}, list = t ? splitHan(t).filter(x => !seen[x] && (seen[x] = 1)) : [];
  return `<details class="card set" data-g="pz"${V.open.pz || t ? " open" : ""}><summary><h3>Tách câu và tra nghĩa</h3></summary><p class="mu" style="margin:4px 0 8px">Dán câu tiếng Trung bất kỳ (phim, tin nhắn, sách), app tách thành từ và cho nghĩa. Ở bất kỳ màn nào, bôi đen chữ Hán cũng hiện nghĩa.</p>
  <textarea id="pz" rows="2" lang="zh-CN" placeholder="Dán câu vào đây">${esc(t)}</textarea><div class="row" style="margin-top:8px"><button class="btn primary" data-act="pz">Tách từ</button>${t ? sayBtn(t.replace(/\s/g, ""), "Nghe") : ""}</div>
  ${t ? `<div class="hz sent pz-out">${toksAll(t)}</div>${lookBox()}<div class="words">${list.map(h => { const w = byH(h);
    return w ? `<div class="wr"><span class="hz">${esc(h)}</span>${picTag(h)}<div class="m"><div class="p">${pyHTML(w[1])}</div><div>${esc(w[2])}</div>${hvLine(w)}${memoLine(h)}</div>${sayBtn(h)}</div>`
      : `<div class="wr"><span class="hz">${esc(h)}</span><div class="m"><div class="mu">Chưa có trong HSK1–4${esc(hvGuess(h))}</div><button class="btn ghost" data-act="myadd" data-v="${esc(h)}">+ Thêm vào sổ từ riêng</button></div>${sayBtn(h)}</div>`; }).join("")}</div>` : ""}</details>`;
}
function myCard() {
  const M = S.mywords, ks = Object.keys(M), f = V.myform;
  return `<details class="card set" data-g="my"${V.open.my || f !== undefined ? " open" : ""}><summary><h3>Sổ từ riêng (${ks.length})</h3></summary><p class="mu" style="margin:4px 0 8px">Từ ngoài HSK1–4 bạn muốn nhớ. Tự ghi pinyin và nghĩa (tra ở Hanzii trong mục Nguồn).</p>
  ${f !== undefined ? `<div class="myform"><input id="mh" lang="zh-CN" placeholder="Chữ Hán" aria-label="Chữ Hán" value="${esc(f)}"><input id="mpy" placeholder="Pinyin, ví dụ māo mī" aria-label="Pinyin"><input id="mvi" placeholder="Nghĩa tiếng Việt" aria-label="Nghĩa tiếng Việt"><div class="row"><button class="btn primary" data-act="mysave">Lưu</button><button class="btn ghost" data-act="mycancel">Hủy</button></div></div>` : `<button class="btn ghost" data-act="myadd" data-v="">+ Thêm từ</button>`}
  ${ks.length ? `<div class="words">${ks.map(h => `<div class="wr"><span class="hz">${esc(h)}</span><div class="m"><div class="p">${pyHTML(M[h][0])}</div><div>${esc(M[h][1])}</div>${memoLine(h)}</div>${sayBtn(h)}<button class="icon-btn" data-act="mydel" data-v="${esc(h)}" aria-label="Xóa ${esc(h)}">${V.mydel === h ? "Xóa?" : "✕"}</button></div>`).join("")}</div><button class="btn ghost" data-act="mystudy">Học sổ này bằng thẻ</button>` : ""}</details>`;
}

/* ---------- Bôi đen để tra ---------- */
// Bôi đen chữ Hán ở bất kỳ đâu (trừ ô nhập) sẽ hiện pinyin, nghĩa, Hán Việt và nút nghe.
let popT = 0;
function hidePop() { const p = $("#pop"); if (p) p.hidden = true; }
function showPop() {
  const sel = window.getSelection ? getSelection() : null, text = sel && sel.rangeCount ? sel.toString().trim() : "", ae = document.activeElement;
  if (!W || !text || text.length > 40 || !/[\u3400-\u9fff]/.test(text) || (ae && /INPUT|TEXTAREA/.test(ae.tagName))) return hidePop();
  let p = $("#pop"); const r = sel.getRangeAt(0);
  if (p && p.contains(r.commonAncestorContainer)) return;
  if (!p) { p = document.createElement("div"); p.id = "pop"; p.setAttribute("role", "status"); p.addEventListener("mousedown", e => e.preventDefault()); document.body.appendChild(p); }
  const seen = {}, list = splitHan(text).filter(h => !seen[h] && (seen[h] = 1)).slice(0, 6), b = r.getBoundingClientRect(), wd = Math.min(340, innerWidth - 16);
  p.innerHTML = `<div class="pop-h"><span class="hz">${esc(text.length > 14 ? text.slice(0, 14) + "…" : text)}</span>${sayBtn(text.replace(/\s/g, ""))}</div>` + list.map(h => { const w = byH(h), hv = w ? hvOf(w) : "";
    return `<div class="pop-w">${picTag(h)}<span class="hz">${esc(h)}</span> ${w ? pyHTML(w[1]) + " · " + esc(w[2]) + (hv ? ` <small class="mu">(${esc(hv)})</small>` : "") : `<span class="mu">chưa có trong kho${esc(hvGuess(h))}</span>`}${memoLine(h)}</div>`; }).join("");
  p.style.width = wd + "px"; p.hidden = false;
  const ph = p.offsetHeight;
  p.style.left = Math.max(8, Math.min(innerWidth - wd - 8, b.left + b.width / 2 - wd / 2)) + "px";
  p.style.top = Math.max(8, Math.min(innerHeight - ph - 8, b.bottom + 10 + ph > innerHeight ? b.top - ph - 10 : b.bottom + 10)) + "px";
}
document.addEventListener("selectionchange", () => { clearTimeout(popT); popT = setTimeout(showPop, 300); });
window.addEventListener("scroll", hidePop, { passive: true });

/* ---------- Điểm, mục tiêu ngày, huy hiệu, biểu đồ, mức sẵn sàng ---------- */
function gain(n) { S.xp = (S.xp || 0) + n; const L = S.log[today()] || (S.log[today()] = { c: 0, q: 0, ok: 0, w: 0 }); L.xp = (L.xp || 0) + n; }
const xpToday = () => (S.log[today()] || {}).xp || 0;
const dgoal = () => +S.dgoal || 50;
function bestRun() {
  let best = 0, run = 0, prev = null;
  Object.keys(S.log).filter(d => { const L = S.log[d]; return L && (L.c || L.q || L.w); }).sort().forEach(d => { run = prev && Math.round((parse(d) - parse(prev)) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; });
  return best;
}
function badgeCard() {
  const known = Object.keys(S.known).length, run = bestRun(), ex = S.exams || [];
  const B = [["🌱", "Ngày đầu", "Học ngày đầu tiên", run >= 1], ["🔥", "3 ngày", "Học 3 ngày liên tiếp", run >= 3], ["🏮", "1 tuần", "Học 7 ngày liên tiếp", run >= 7], ["🐉", "1 tháng", "Học 30 ngày liên tiếp", run >= 30],
    ["📗", "50 từ", "Thuộc 50 từ", known >= 50], ["📘", "200 từ", "Thuộc 200 từ", known >= 200], ["📙", "500 từ", "Thuộc 500 từ", known >= 500], ["🏆", "1000 từ", "Thuộc 1000 từ", known >= 1000],
    ["✍️", "100 chữ", "Tập viết 100 chữ", Object.keys(S.wrote).length >= 100], ["💬", "10 câu", "Tự đặt 10 câu", Object.keys(S.mine).length >= 10], ["🎯", "Đạt thi thử", "Đạt một đề thi thử", ex.some(h => h.pass)], ["⭐", "1000 điểm", "Gom được 1000 điểm", (S.xp || 0) >= 1000]];
  return `<section class="card"><h3>Huy hiệu ${B.filter(x => x[3]).length}/${B.length}</h3><div class="badges">${B.map(x => `<div class="bdg${x[3] ? " on" : ""}" role="img" aria-label="${x[2]}${x[3] ? ", đã đạt" : ", chưa đạt"}" title="${x[2]}"><span>${x[0]}</span><small>${x[1]}</small></div>`).join("")}</div></section>`;
}
function chart30() {
  const g = dgoal(), days = Array.from({ length: 30 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() - 29 + k); const L = S.log[iso(d)] || {}; return [d, L.xp != null ? L.xp : (L.c || 0) + (L.q || 0) + (L.w || 0)]; });
  const max = Math.max.apply(null, [g].concat(days.map(x => x[1]))), H = 60, y = H - g / max * H;
  return `<div class="chart"><small class="mu">Điểm 30 ngày qua (vạch đứt là mục tiêu ${g} điểm)</small><svg viewBox="0 0 300 ${H}" preserveAspectRatio="none" role="img" aria-label="Biểu đồ điểm học 30 ngày qua">${days.map((x, k) => { const h = x[1] ? Math.max(2, Math.round(x[1] / max * H)) : 0;
    return `<rect x="${k * 10 + 1}" y="${H - h}" width="8" height="${h}" class="${x[1] >= g ? "ok" : ""}"><title>${fmt(x[0])}: ${x[1]} điểm</title></rect>`; }).join("")}<line x1="0" x2="300" y1="${y}" y2="${y}" class="goal"/></svg><div class="chart-x"><small>${fmt(days[0][0])}</small><small>Hôm nay</small></div></div>`;
}
function readyLine(lv) {
  const L = [1, 2, 3, 4].slice(0, lv).reduce((a, l) => a.concat(lvl(l)), []), k = L.filter(w => S.known[w[0]]).length / L.length;
  const ex = (S.exams || []).filter(h => h.lv === lv && h.std === S.std).slice(-3), e = ex.length ? ex.reduce((t, h) => t + h.total / h.max, 0) / ex.length : null;
  const r = Math.round((e === null ? k * .6 : k * .4 + e * .6) * 100), lab = r >= 75 ? "Khá sẵn sàng" : r >= 50 ? "Đang tới gần" : "Còn xa";
  return `<div class="ready"><b>Mức sẵn sàng thi HSK${lv}: ${r}%</b> · ${lab}<div class="bar"><i style="width:${r}%"></i></div><small class="mu">Thuộc ${Math.round(k * 100)}% từ ${lv > 1 ? "HSK1–" + lv : "HSK1"}${e === null ? ", chưa có điểm thi thử nên tối đa 60%" : ", điểm thi thử gần đây " + Math.round(e * 100) + "%"}. Chỉ là ước lượng thô.</small></div>`;
}

/* ---------- Đăng nhập Google, đồng bộ tiến độ giữa các máy ---------- */
// Cấu hình dự án Firebase (công khai, không phải mật khẩu). Để null thì không hiện đăng nhập.
const FB = { apiKey: "AIzaSyAFJSfKVy21pOqzQmjKVvq8RCzmBP0iZxo", authDomain: "hsk-hoc.firebaseapp.com", projectId: "hsk-hoc", appId: "1:220184441005:web:d11ab22a8c70b7053a9624" };
const FBV = "10.12.2";
// Gộp tiến độ của hai máy, không làm mất phần đã học ở máy nào. a: máy này, b: bản trên mạng.
function mergeS(a, b) {
  const o = JSON.parse(JSON.stringify(a)), nb = (b._t || 0) > (a._t || 0), N = nb ? b : a, O = nb ? a : b, obj = x => x && typeof x === "object" ? x : {};
  ["std", "goal", "start", "end", "qmode", "dgoal", "cc", "tc", "rate", "seen"].forEach(k => { if (N[k] !== undefined) o[k] = N[k]; });
  ["known", "done", "mine", "memo", "mywords", "read", "weak"].forEach(k => { o[k] = Object.assign({}, obj(O[k]), obj(N[k])); });
  // known[h] là lúc đánh dấu thuộc (bản cũ lưu true/1, coi như rất cũ); unk[h] là lúc bỏ thuộc. Cái nào sau thì thắng.
  o.unk = Object.assign({}, obj(O.unk)); Object.keys(obj(N.unk)).forEach(h => { if (!(o.unk[h] >= N.unk[h])) o.unk[h] = N.unk[h]; });
  Object.keys(o.known).forEach(h => { const v = [O.known, N.known].map(x => obj(x)[h]).filter(t => typeof t === "number" && t > 1); if (o.unk[h] > Math.max.apply(null, [0].concat(v))) delete o.known[h]; else if (v.length) o.known[h] = Math.max.apply(null, v); });
  o.steps = {}; [O, N].forEach(x => Object.keys(obj(x.steps)).forEach(d => { o.steps[d] = Object.assign(o.steps[d] || {}, x.steps[d]); }));
  o.wrote = Object.assign({}, obj(O.wrote)); Object.keys(obj(N.wrote)).forEach(h => { if (!o.wrote[h] || N.wrote[h] > o.wrote[h]) o.wrote[h] = N.wrote[h]; });
  ["srs", "gsrs"].forEach(k => { o[k] = Object.assign({}, obj(O[k])); Object.keys(obj(N[k])).forEach(h => { const p = o[k][h], q = N[k][h]; if (!p || q[1] > p[1] || (q[1] === p[1] && q[0] >= p[0])) o[k][h] = q; }); });
  const act = L => L ? (L.c || 0) + (L.q || 0) + (L.w || 0) + (L.xp || 0) : -1;
  o.log = Object.assign({}, obj(O.log)); Object.keys(obj(N.log)).forEach(d => { if (act(N.log[d]) >= act(o.log[d])) o.log[d] = N.log[d]; });
  const uniq = (x, y, key) => { const seen = {}; return (x || []).concat(y || []).filter(e => { const k = key(e); return seen[k] ? false : (seen[k] = 1); }); };
  o.exams = uniq(O.exams, N.exams, JSON.stringify).sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0).slice(-20);
  o.assess = uniq(O.assess, N.assess, JSON.stringify).sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0);
  o.wrongq = uniq(N.wrongq, O.wrongq, e => e[0]).slice(0, 100);
  o.xp = Math.max(a.xp || 0, b.xp || 0); o._t = Math.max(a._t || 0, b._t || 0);
  return o;
}
function fbLoad() {
  if (fbLoad.p) return fbLoad.p;
  const js = f => new Promise((ok, no) => { const e = document.createElement("script"); e.src = "https://www.gstatic.com/firebasejs/" + FBV + "/" + f; e.onload = ok; e.onerror = no; document.head.appendChild(e); });
  return fbLoad.p = js("firebase-app-compat.js").then(() => js("firebase-auth-compat.js")).then(() => {
    firebase.initializeApp(FB); const a = fbLoad.a = firebase.auth();
    a.onAuthStateChanged(u => { const was = !!SYNC.user; SYNC.user = u; if (u) { localStorage.setItem("hsk14_fb", "1"); pull(); } if (was !== !!u) render(); });
    return a;
  }).catch(e => { fbLoad.p = null; throw e; });
}
const docURL = () => "https://firestore.googleapis.com/v1/projects/" + FB.projectId + "/databases/(default)/documents/users/" + SYNC.user.uid;
async function push() {
  if (!SYNC.user) return;
  const tk = await SYNC.user.getIdToken();
  const r = await fetch(docURL(), { method: "PATCH", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { s: { stringValue: JSON.stringify(S) }, t: { integerValue: String(Date.now()) } } }) });
  if (!r.ok) throw new Error("push " + r.status);
  SYNC.t = Date.now(); SYNC.err = "";
}
async function pull() {
  if (!SYNC.user || SYNC.busy) return; SYNC.busy = true;
  try {
    const r = await fetch(docURL(), { headers: { Authorization: "Bearer " + await SYNC.user.getIdToken() } });
    if (r.status !== 404) {
      if (!r.ok) throw new Error("pull " + r.status);
      const d = await r.json(), remote = JSON.parse(d.fields.s.stringValue);
      if (!validBackup(remote)) throw new Error("bad");
      const m = mergeS(S, remote); Object.keys(m).forEach(k => { S[k] = m[k]; });
      resetCache(); dropLists(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    }
    await push();
  } catch (e) { SYNC.err = navigator.onLine === false ? "Đang không có mạng, sẽ đồng bộ khi có mạng." : "Chưa đồng bộ được, thử lại sau."; }
  SYNC.busy = false; if (tab === "plan") render();
}
function syncCard() {
  if (!FB) return "";
  const u = SYNC.user;
  if (!u) return `<section class="card sync"><h3>Giữ tiến độ trên mọi máy</h3><p class="mu" style="margin:4px 0 10px">Đăng nhập Google để lưu tiến độ lên mạng. Mở app ở điện thoại hay máy tính khác, đăng nhập cùng tài khoản là học tiếp, không phải học lại.</p><button class="btn primary" data-act="login">Đăng nhập bằng Google</button></section>`;
  const at = SYNC.t ? new Date(SYNC.t) : null;
  return `<section class="card sync"><h3>Tài khoản</h3><p style="margin:4px 0">${esc(u.email || u.displayName || "Đã đăng nhập")}</p><p class="mu" style="margin:0 0 10px;font-size:14px">${SYNC.busy ? "Đang đồng bộ…" : SYNC.err ? esc(SYNC.err) : at ? "Đã đồng bộ lúc " + pad(at.getHours()) + ":" + pad(at.getMinutes()) : "Đang kết nối…"}</p><div class="row"><button class="btn ghost" data-act="syncnow">Đồng bộ ngay</button><button class="btn ghost" data-act="logout">Đăng xuất</button></div></section>`;
}
// Tải sẵn bộ đăng nhập để lúc bấm nút mở được cửa sổ ngay (điện thoại chặn cửa sổ mở chậm sau khi bấm).
if (FB) { if (localStorage.getItem("hsk14_fb")) fbLoad().catch(() => {}); else setTimeout(() => { if (navigator.onLine) fbLoad().catch(() => {}); }, 2500); }
document.addEventListener("visibilitychange", () => { if (!document.hidden && SYNC.user) pull(); });
window.addEventListener("online", () => { if (SYNC.user) pull(); });

/* ---------- Xử lý bấm ---------- */
function answer(ok) {
  const Q = V.quiz, a = Q.items[Q.n]; Q.right = ok;
  if (ok) Q.ok++; else Q.wrong.push(a);
  if (Q.hint) Q.hinted = (Q.hinted || 0) + 1;
  if (Q.parts) { const p = Q.score[Q.mode] || (Q.score[Q.mode] = [0, 0]); p[1]++; if (ok) p[0]++; if (Q.n === Q.items.length - 1) Q.secs = Math.round((Date.now() - Q.start) / 1000); }
  if (!isSentence(Q.mode)) { if (!ok) markBad(a[0]); else if (!Q.hint) markGood(a[0]); }
  logAct("q"); if (ok) { logAct("ok"); gain(2); } skillLog(modeSkill(Q.mode), ok); save(); say(isSentence(Q.mode) ? sentText(a) : a[0]);
  if (Q.assess && Q.n === Q.items.length - 1) S.assess = S.assess.concat({ d: today(), lv: Q.lv, std: S.std, s: skillScore(Q.score) }).slice(-20);
  save(); render();
}
// Gõ từ: chấp nhận mọi từ có cùng nghĩa tiếng Việt; pinyin không xét dấu thanh.
function typedOk(a, text) {
  const py = s => norm(s.replace(/[0-5'’·-]/g, "")), v = s => py(s.replace(/[ǖǘǚǜü]/g, "v"));
  return everything().filter(w => w[2] === a[2]).some(w => w[0] === text || py(w[1]) === py(text) || v(w[1]) === v(text));
}
function validBackup(o) {
  const obj = x => !!x && typeof x === "object", ok = (k, f) => !(k in o) || f(o[k]);
  return obj(o) && obj(o.done) && ["known", "weak", "steps", "log", "wrote", "srs"].every(k => ok(k, obj)) && ok("assess", Array.isArray) && ok("exams", Array.isArray) && ok("read", obj) && ok("mine", obj) && ok("gsrs", obj) && ok("memo", obj) && ok("wrongq", Array.isArray) &&
    ok("mywords", m => obj(m) && Object.keys(m).every(k => Array.isArray(m[k]) && typeof m[k][0] === "string" && typeof m[k][1] === "string")) &&
    ["start", "end"].every(k => ok(k, v => /^\d{4}-\d\d-\d\d$/.test(v))) &&
    ok("std", v => v === "n" || v === "o") && ok("goal", v => !!GOALS[v]) && ok("qmode", v => !!QM[v]);
}
const ACT = {
  tab: v => go(v),
  say: (v, el) => say(el.dataset.t),
  mic: (v, el) => listenMe(el),
  rmode: v => { plStop(); V.rmode = v; render(); },
  psrc: v => { plStop(); V.psrc = v; render(); },
  pnoex: () => { const on = PL.on; plStop(); V.pnoex = !V.pnoex; PL.on = on; render(); if (on) plPlay(); },
  pmute: () => { V.pmute = !V.pmute; render(); },
  pstep: v => { const on = PL.on; plStop(); PL.i = (PL.i + +v + PL.list.length) % PL.list.length; PL.on = on; render(); if (on) plPlay(); },
  ptoggle: () => {
    if (PL.on) { plStop(); return render(); }
    try { speechSynthesis.cancel(); } catch (e) {}
    PL.on = true; PL.gen++;
    if (navigator.wakeLock) navigator.wakeLock.request("screen").then(l => { if (PL.on) PL.lock = l; else l.release(); }, () => {});
    render(); plPlay();
  },
  lesson: v => { const p = plan()[+v]; startLesson(p.list, iso(p.date), p.d, "Ngày " + (p.d + 1)); },
  lessonlv: () => startLesson(V.src === "weak" ? weakList() : lvl(V.lv), null, null, "HSK" + V.lv),
  lopt: v => {
    const L = V.ls, t = L && L.q[L.i]; if (!t || !t.opts || t.pick !== undefined) return;
    t.pick = +v; const ok = t.opts[t.pick] === t.w;
    if (ok) { L.combo++; L.best = Math.max(L.best, L.combo); L.xp += 10; }
    else { L.combo = 0; L.bad[t.w[0]] = 1; const again = { t: t.t, w: t.w }; lsOptions(again); L.q.splice(L.review ? L.q.length : L.q.length - 1, 0, again); }
    logAct("q"); if (ok) logAct("ok"); skillLog(t.t === "listen" ? "l" : "v", ok); save(); beep(ok); render(); if (t.t !== "listen") say(t.t === "fill" ? EX[t.w[0]][0] : t.w[0]);
  },
  lnext: () => {
    const L = V.ls; if (!L) return; L.i++;
    const t = L.q[L.i]; if (t && t.t !== "intro" && t.t !== "write" && !t.opts) lsOptions(t);
    render(); window.scrollTo(0, 0);
  },
  lstroke: () => playStrokes(),
  lquit: () => { V.ls = null; go("plan"); },
  lhome: () => { V.ls = null; go("plan"); },
  lmore: () => { if (V.ls.review) startReview(); else { const L = V.ls; startLesson(L.list, L.day, L.idx, L.title); } render(); },
  greview: () => startReview(),
  remind: () => remind(),
  // service worker tự cất các tệp nét chữ khi được tải về
  offline: () => { toast("Đang tải nét chữ…"); Promise.all([1, 2, 3, 4].map(loadStrokes)).then(() => toast(navigator.serviceWorker && navigator.serviceWorker.controller ? "Đã lưu nét chữ HSK1–4 để học không mạng" : "Đã tải. Mở lại trang một lần để máy lưu hẳn."), () => toast("Tải chưa được, kiểm tra mạng rồi thử lại")); },
  xstart: () => startExam(),
  xpract: v => startExam(true, +v),
  xmore: () => typeof V.ex.part === "string" ? startSet(V.ex.part) : startExam(true, V.ex.part),
  xset: v => startSet(v),
  pz: () => { V.pz = $("#pz").value.trim(); V.look = ""; render(); },
  myadd: v => { V.myform = v || ""; V.open.my = true; if (tab !== "words") go("words"); else render(); setTimeout(() => { const f = $(v ? "#mpy" : "#mh"); if (f) { f.scrollIntoView({ block: "center" }); f.focus(); } }, 50); },
  mycancel: () => { V.myform = undefined; render(); },
  mysave: () => {
    const h = $("#mh").value.trim(), py = $("#mpy").value.trim(), vi = $("#mvi").value.trim();
    if (!/^[\u3400-\u9fff]+$/.test(h)) return toast("Ô chữ Hán chỉ được có chữ Hán");
    if (!vi) return toast("Hãy ghi nghĩa tiếng Việt");
    S.mywords[h] = [py, vi]; resetCache(); V.myform = undefined; save(); toast("Đã lưu " + h); render();
  },
  mydel: v => { if (V.mydel !== v) { V.mydel = v; return render(); } delete S.mywords[v]; V.mydel = null; resetCache(); save(); render(); },
  mystudy: () => startDeck(Object.keys(S.mywords).map(byH).filter(Boolean), "Sổ từ riêng"),
  memo: v => { const t = $("#memo").value.trim(); if (t) S.memo[v] = t; else delete S.memo[v]; save(); toast(t ? "Đã lưu mẹo nhớ" : "Đã xóa mẹo nhớ"); },
  xpick: v => {
    const q = exQ(); if (!q || q.checked) return; q.pick = +v; if (V.ex.practice) check(q); render();
    // Câu điền từ: chấm xong đọc lại cả câu đã điền đúng (đợi tiếng bíp xong). Thi thật thì không đọc để khỏi lộ đáp án.
    const full = q.k === "fill" ? sentText(q.x) : q.k === "choice" && q.ask && q.ask.indexOf("＿＿") >= 0 ? q.ask.replace("＿＿", q.ans) : "";
    if (V.ex.practice && full) setTimeout(() => say(full), 350);
  },
  xplay: () => { const q = exQ(); if (!q || (!V.ex.practice && (q.plays || 0) >= 2)) return; q.plays = (q.plays || 0) + 1; say(audioText(q)); render(); },
  xtile: v => { const q = exQ(); if (q && !q.checked) { q.line.push(+v); render(); } },
  xuntile: v => { const q = exQ(); if (q && !q.checked) { q.line = q.line.filter(k => k !== +v); render(); } },
  xread: () => { const q = exQ(); if (q.rate === undefined) { logAct("q"); logAct("ok"); save(); } q.rate = 1; render(); },
  xshow: () => { exQ().shown = true; render(); },
  xvi: () => { const q = exQ(); q.vi = !q.vi; render(); },
  xlook: v => { V.look = V.look === v ? "" : v; if (V.look) say(v); render(); },
  xadd: v => { if (!S.weak[v]) { markBad(v); save(); toast("Đã thêm " + v + " vào danh sách ôn"); } render(); },
  xhint: () => { const q = exQ(); if (q && !q.checked) { hint(q); render(); } },
  xcheck: () => { const q = exQ(); if (!q) return; if (!answered(q)) return toast("Làm xong câu rồi hãy kiểm tra"); check(q); render(); },
  xgo: v => { try { speechSynthesis.cancel(); } catch (e) {} V.ex.i = +v; V.ex.arm = 0; V.look = ""; render(); window.scrollTo(0, 0); },
  xsubmit: () => { const E = V.ex; if (E.arm !== "s" && !E.secs[E.s].qs.every(answered)) { E.arm = "s"; return render(); } nextSection(); },
  xquit: () => { if (V.ex.arm !== "q") { V.ex.arm = "q"; return render(); } V.ex = null; try { speechSynthesis.cancel(); } catch (e) {} render(); },
  xclose: () => { V.ex = null; render(); window.scrollTo(0, 0); },
  play: v => { V.yt = v; render(); $("#player").scrollIntoView(); },
  cc: v => { S.cc = v; save(); render(); },
  playlink: () => { const id = ytId($("#yl").value); if (!id) return toast("Chưa nhận ra liên kết YouTube"); ACT.play(id); },
  addw: v => { if (!S.weak[v]) { markBad(v); save(); toast("Đã thêm " + v + " vào danh sách ôn"); } $("#fl").innerHTML = findWords(V.fq || ""); },
  les: v => { V.les = +v < 0 ? null : +v; V.lesLv = V.src === "weak" ? 1 : V.lv; V.rq = {}; V.tok = null; V.vi = false; const x = V.les === null ? null : RD[V.lesLv][V.les]; V.ord = x ? x.q.map(q => shuf(q[1].map((o, j) => j))) : []; try { speechSynthesis.cancel(); } catch (e) {} render(); window.scrollTo(0, 0); },
  tok: (v, el) => { V.tok = V.tok && V.tok.id === v ? null : { id: v, t: el.textContent }; if (V.tok) say(V.tok.t); render(); },
  vi: () => { V.vi = !V.vi; render(); },
  playall: () => { const x = RD[V.lesLv][V.les]; say(x.s.map(s => s[1].replace(/ /g, "")).join("")); },
  rq: v => {
    const p = v.split("-").map(Number), x = RD[V.lesLv][V.les]; if (V.rq[p[0]] !== undefined) return;
    V.rq[p[0]] = p[1]; skillLog("r", p[1] === 0);
    if (Object.keys(V.rq).length === x.q.length) { S.read[V.lesLv + ":" + x.t] = x.q.filter((q, i) => V.rq[i] === 0).length + "/" + x.q.length; note("r", x.t, S.read[V.lesLv + ":" + x.t]); save(); }
    render();
  },
  gx: v => { const p = v.split(":"); if (V.gx[p[0]] !== undefined) return; V.gx[p[0]] = +p[1]; const id = p[0].split("-"); gsched(id[0] + ":" + id[1], +p[1] === 0); save(); render(); },
  lv: v => { plStop(); V.ls = null; V.lv = +v; V.src = "lv"; V.les = null; V.deck = null; V.quiz = null; V.wl = null; V.q = ""; render(); },
  weakset: () => {
    V.src = "weak"; const L = weakList();
    if (tab === "flashcard") return startDeck(L, "Từ hay sai");
    if (tab === "write") { V.wl = L; V.wTitle = "Từ hay sai"; V.wDay = null; V.wi = 0; }
    if (tab === "quiz") V.quiz = null;
    render();
  },
  flip: (v, el) => { el.classList.toggle("on"); const on = el.classList.contains("on"), cx = $("#cx"); if (on) { say(V.deck[V.i][0]); if (cx) cx.hidden = false; } },
  mine: v => {
    const text = $("#mine").value.trim(), out = $("#mn"), fb = $("#mnfb");
    if (!text) { delete S.mine[v]; save(); out.textContent = "Đã xóa câu"; out.className = "said ok"; fb.innerHTML = ""; return; }
    const c = sentCheck(v, text); fb.innerHTML = sentHelp(v, text);
    if (text.indexOf(v) < 0 || hanN(text) <= v.length) { out.textContent = "Chưa lưu"; out.className = "said no"; return; }
    S.mine[v] = text; save(); out.textContent = c.bad.length ? "Đã lưu, nên sửa lại" : "✓ Đã lưu câu"; out.className = c.bad.length ? "said no" : "said ok";
  },
  sayMine: () => { const t = $("#mine").value.trim(); if (t) say(t); },
  mark: v => {
    const w = V.deck[V.i]; if (!w) return;
    if (v === "1") { S.known[w[0]] = Date.now(); markGood(w[0]); gain(1); V.sk++; } else { markBad(w[0]); V.deck.push(w); V.su++; }
    logAct("c"); skillLog("v", v === "1"); if (todayN("c") >= 20) step(todayPlan(), "c"); save(); V.i++; render();
  },
  again: () => { V.deck = shuf(V.deck.filter((w, k, a) => a.indexOf(w) === k)); V.i = 0; V.sk = V.su = 0; render(); },
  deckall: () => { V.deck = shuf(V.full); V.i = 0; V.sk = V.su = 0; render(); },
  sel: v => { V.sel = +v; V.hday = iso(plan()[+v].date); render(); },
  hday: v => { const d = parse(V.hday || today()); d.setDate(d.getDate() + +v); V.hday = iso(d) > today() ? today() : iso(d); render(); },
  study: v => { const p = plan()[+v]; startDeck(p.k === "new" ? withWeak(p.list) : p.list, "Ngày " + (p.d + 1), iso(p.date), p.d, p.k === "new"); },
  test: v => { const p = plan()[+v]; startQuiz(p.list, "Ngày " + (p.d + 1), iso(p.date), p.d); },
  wday: v => { const p = plan()[+v]; V.wl = p.list; V.wTitle = "Ngày " + (p.d + 1); V.wDay = iso(p.date); V.wi = 0; go("write"); },
  writeone: () => { V.wl = V.full; V.wi = Math.max(0, V.full.indexOf(V.deck[V.i])); V.wTitle = V.dTitle; V.wDay = V.dDay; go("write"); },
  seen: () => { S.seen = 1; save(); render(); },
  phone: () => { V.setOpen = true; render(); $("details.set").scrollIntoView(); },
  review: () => startDeck(dueList().slice(0, 40), "Ôn hôm nay"),
  weakstudy: () => { V.src = "weak"; startDeck(weakList(), "Từ hay sai"); },
  weaktest: () => { V.src = "weak"; startQuiz(weakList(), "Từ hay sai"); },
  done: v => { S.done[v] = !S.done[v]; save(); render(); },
  qm: v => { S.qmode = v; save(); render(); },
  qstart: () => isSentence(S.qmode) ? startSentences(V.lv) : V.src === "weak" ? startQuiz(weakList(), "Từ hay sai") : startQuiz(lvl(V.lv), "HSK" + V.lv),
  pick: v => {
    const Q = V.quiz; if (!Q || !Q.opts || Q.pick !== null || Q.hide.indexOf(+v) >= 0) return; Q.pick = +v;
    answer(Q.opts[Q.pick] === Q.ans);
  },
  typed: () => {
    const Q = V.quiz, inp = $("#ans"); if (!Q || !inp || Q.pick !== null) return;
    const text = inp.value.trim(); if (!text) return; Q.pick = text;
    answer(typedOk(Q.items[Q.n], text));
  },
  giveup: () => { const Q = V.quiz; if (!Q || Q.pick !== null) return; Q.pick = ""; answer(false); },
  hint: () => {
    const Q = V.quiz; if (!Q || Q.pick !== null) return; const a = Q.items[Q.n], inp = $("#ans");
    if (inp) Q.draft = inp.value;
    Q.hint = true;
    if (Q.mode === "fill" || Q.mode === "py") Q.hide = shuf(Q.opts.map((o, j) => j).filter(j => Q.opts[j] !== Q.ans)).slice(0, 2);
    if (Q.mode === "order") placeNext(Q, a);
    render();
  },
  tile: v => { V.quiz.line.push(+v); render(); },
  untile: v => { V.quiz.line = V.quiz.line.filter(k => k !== +v); render(); },
  check: () => {
    const Q = V.quiz; if (!Q || Q.pick !== null) return; const a = Q.items[Q.n], tok = a[0].split(" "); Q.pick = 0;
    const plain = s => s.split(" ").filter(t => !isPunct(t)).join("");
    answer([a[0]].concat(a[4] || []).map(plain).indexOf(Q.line.map(k => tok[k]).join("")) >= 0);
  },
  qnext: () => { V.quiz.n++; makeOpts(); render(); },
  assess: () => startAssess(V.lv),
  drill: m => { const lv = V.quiz ? V.quiz.lv : V.lv; V.lv = lv; V.src = "lv"; S.qmode = m; save(); if (isSentence(m)) startSentences(lv); else startQuiz(lvl(lv), "HSK" + lv); },
  qre: () => { const Q = V.quiz; if (Q.assess) startAssess(Q.lv); else if (Q.lv) { S.qmode = Q.kind; startSentences(Q.lv); } else startQuiz(Q.list, Q.t, Q.day, Q.idx); },
  qwrong: () => startDeck(V.quiz.wrong.filter(x => typeof x[2] !== "number"), "Từ vừa làm sai"),
  qnew: () => { V.quiz = null; render(); },
  anim: () => animateAll(),
  hwquiz: () => quizAll(0),
  outline: () => { outline = !outline; (writer || []).forEach(x => outline ? x.showOutline() : x.hideOutline()); },
  wprev: () => { V.wi = Math.max(0, V.wi - 1); render(); },
  wnext: () => { V.wi = Math.min(V.wl.length - 1, V.wi + 1); render(); },
  filter: v => { V.filter = v; $("#l").innerHTML = wordsList(); document.querySelectorAll(".pill").forEach(b => b.classList.toggle("on", b.dataset.v === v)); },
  login: () => {
    // Không dùng redirect: trên github.io trình duyệt điện thoại chặn lưu trữ bên thứ ba, quay về sẽ như chưa đăng nhập.
    const go = a => a.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    const fail = e => { const c = e && e.code || ""; toast(/popup-closed|cancelled/.test(c) ? "Đã hủy đăng nhập" : /popup-blocked/.test(c) ? "Trình duyệt chặn cửa sổ đăng nhập. Bấm nút Đăng nhập lần nữa." : "Không đăng nhập được, kiểm tra mạng rồi thử lại"); };
    if (fbLoad.a) return go(fbLoad.a).catch(fail);
    toast("Đang tải phần đăng nhập…"); fbLoad().then(go).catch(fail);
  },
  logout: () => { fbLoad().then(a => a.signOut()).then(() => { localStorage.removeItem("hsk14_fb"); SYNC.user = null; SYNC.t = 0; toast("Đã đăng xuất. Tiến độ vẫn còn trên máy này."); render(); }); },
  syncnow: () => { SYNC.err = ""; pull(); render(); },
  backup: () => {
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    const fallback = () => { $("#rs").value = code; $("#rs").select(); toast("Hãy tự chép mã trong ô bên dưới"); };
    try { navigator.clipboard.writeText(code).then(() => toast("Đã chép mã sao lưu"), fallback); } catch (e) { fallback(); }
  },
  restore: () => {
    try { const o = JSON.parse(decodeURIComponent(escape(atob($("#rs").value.trim())))); if (!validBackup(o)) throw 0; Object.assign(S, o); resetCache(); dropLists(); save(); V.sel = null; toast("Đã khôi phục tiến độ"); render(); }
    catch (e) { toast("Mã sao lưu không hợp lệ"); }
  },
  reset: () => {
    if (!V.resetArm) { V.resetArm = 1; render(); setTimeout(() => { if (V.resetArm) { V.resetArm = 0; if (tab === "plan") render(); } }, 4000); return; }
    V.resetArm = 0; ["done", "known", "weak", "steps", "log", "wrote", "srs", "read", "mine"].forEach(k => S[k] = {}); S.gsrs = {}; S.wrongq = []; S.assess = []; S.exams = []; V.ex = null; S.xp = 0; V.ls = null; dropLists(); save(); if (SYNC.user) push().catch(() => {}); toast("Đã xóa tiến độ"); render();
  }
};
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]"); if (!el || !W || el.disabled) return;
  const f = ACT[el.dataset.act]; if (f) f(el.dataset.v, el);
});
document.addEventListener("keydown", e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  const q = s => $("#m").querySelector(s), k = e.key.toLowerCase();
  if ((k === " " || k === "enter") && e.target.closest("button, a, summary")) return;
  if (tab === "flashcard" && V.ls) {
    const t = V.ls.q[V.ls.i];
    if (k === "enter" && q('[data-act="lnext"]')) { e.preventDefault(); ACT.lnext(); }
    else if (t && t.opts && /^[1-4]$/.test(k)) ACT.lopt(String(+k - 1));
  } else if (tab === "flashcard" && V.deck && V.deck[V.i]) {
    if (k === " " || k === "enter") { e.preventDefault(); ACT.flip(null, q(".flip")); }
    else if (k === "1") ACT.mark("0"); else if (k === "2") ACT.mark("1"); else if (k === "s") say(V.deck[V.i][0]);
  } else if (tab === "quiz" && !V.quiz && exQ()) {
    if (/^[1-4]$/.test(k) && exQ().opts) ACT.xpick(String(+k - 1));
  } else if (tab === "quiz" && V.quiz) {
    if (k === "enter" && q('[data-act="qnext"]')) { e.preventDefault(); ACT.qnext(); }
    else if (/^[1-4]$/.test(k) && V.quiz.pick === null && V.quiz.opts && +k <= V.quiz.opts.length) ACT.pick(String(+k - 1));
  }
});

/* ---------- Khởi động ---------- */
let seenDay = today();
document.addEventListener("visibilitychange", () => { if (!document.hidden && today() !== seenDay) { seenDay = today(); V.sel = null; render(); } });
fromHash(); render();
Promise.all([fetch("words.json").then(r => r.json()), fetch("grammar.json").then(r => r.json()), fetch("sentences.json").then(r => r.json()), fetch("hanviet.json").then(r => r.ok ? r.json() : {}).catch(() => ({})), fetch("reading.json").then(r => r.ok ? r.json() : {}).catch(() => ({})), fetch("radicals.json").then(r => r.ok ? r.json() : RAD).catch(() => RAD), fetch("examples.json").then(r => r.ok ? r.json() : {}).catch(() => ({})), fetch("extra.json").then(r => r.ok ? r.json() : {}).catch(() => ({}))])
  .then(([w, g, s, h, rd, rad, ex, xt]) => { XT = Object.assign(XT, xt); W = w; G = g; ST = s; HV = h; RD = rd; RAD = rad; EX = ex; loadExam(); render(); })
  .catch(() => { $("#m").innerHTML = '<div class="loading">Không tải được dữ liệu. Kiểm tra mạng rồi tải lại trang.</div>'; });
try { if ("serviceWorker" in navigator && location.protocol === "https:" && !/claude|claudeusercontent/.test(location.host)) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (e) {}
})();

"use strict";
/* Kids Diary — standalone, private, yours.
   IMPORTANT: This code lives in a public GitHub repo. It contains NO memories.
   All entries/photos live on this device (IndexedDB) and in backups YOU export
   or save to YOUR Google Drive. Never commit diary data to the repo. */

/* ---- Google Drive sync configuration (optional, added later) ----
   To enable Drive sync, create your OWN OAuth client ID in Google Cloud
   Console and paste it here. Never put a client SECRET or API key here.
   See README.md "Google Drive sync (optional)". */
const CONFIG = {
  GOOGLE_OAUTH_CLIENT_ID: "", // <-- paste your own client ID here to enable Drive sync
  DRIVE_FOLDER_NAME: "Kids Diary Backups"
};

const CHILD_KEYS = ["piper", "preston", "trevor", "together"];
const NOTEBOOKS = [
  { key: "all",      emoji: "📚", pattern: "pattern-gingham", color: "#f7b8c9", stickers: ["💗", "🌸", "⭐"] },
  { key: "piper",    emoji: "🎻", pattern: "pattern-polka",   color: "#ffc7da", stickers: ["🎀", "🌸", "💗"] },
  { key: "preston",  emoji: "🎮", pattern: "pattern-stripes", color: "#9fd8d2", stickers: ["⭐", "💙", "✨"] },
  { key: "trevor",   emoji: "🌉", pattern: "pattern-cross",   color: "#b9e2ae", stickers: ["🌿", "⭐", "💚"] },
  { key: "together", emoji: "💛", pattern: "pattern-scallop", color: "#ffe0ae", stickers: ["🌼", "💗", "⭐"] },
  { key: "favorites",emoji: "⭐", pattern: "pattern-stars",   color: "#e2c9f5", stickers: ["⭐", "🌸", "💜"] }
];
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const PROMPTS = [
  { emoji: "🌟", text: "One moment to keep from today…" },
  { emoji: "😂", text: "Something funny someone said…" },
  { emoji: "📸", text: "A photo to add, and why you love it…" },
  { emoji: "🌱", text: "Something they learned or tried for the first time…" },
  { emoji: "💛", text: "A kind thing they did for someone…" },
  { emoji: "🎵", text: "A song, show, or game they are into right now…" },
  { emoji: "🗣️", text: "A new word or phrase they said, exactly how they said it…" },
  { emoji: "🍽️", text: "What they ate, cooked, or asked for seconds of…" },
  { emoji: "🤗", text: "A hug, a cuddle, or a quiet moment together…" },
  { emoji: "🏆", text: "Something they are proud of…" },
  { emoji: "🌧️", text: "A hard moment, and how you got through it together…" },
  { emoji: "🔮", text: "Something you want to remember about who they are right now…" },
  { emoji: "👟", text: "Where you went together, even somewhere small…" },
  { emoji: "🎨", text: "Something they made, drew, built, or imagined…" },
  { emoji: "💬", text: "A question they asked that made you think…" },
  { emoji: "🎻", text: "Violin today — a song, a practice moment, or how she played…" },
  { emoji: "🌉", text: "Bridge day — what he built, and how it went…" },
  { emoji: "🎮", text: "A game he played, and who he played with…" },
  { emoji: "🏫", text: "Co-op day — friends, classes, or a moment from today…" },
  { emoji: "📚", text: "Something from schoolwork today — proud, funny, or hard…" },
  { emoji: "🎄", text: "A holiday moment to keep…" },
  { emoji: "🇵🇪", text: "Un momento en español que quiero guardar…" },
  { emoji: "💬", text: "Algo gracioso que dijeron hoy…" },
  { emoji: "💛", text: "Algo lindo que hicieron por alguien…" },
  { emoji: "🌟", text: "Un momento de hoy que no quiero olvidar…" },
  { emoji: "👨‍👩‍👧‍👦", text: "All of us together — what we did, even something small…" },
  { emoji: "🙏", text: "Something I am grateful for about them today…" }
];

function defaultSettings() {
  return {
    title: "Kids Diary",
    subtitle: "Little moments, kept forever",
    font: "hand",
    bgColor: "#fdf3ee",
    bgImage: "",
    accent: "#e2607f",
    children: {
      piper:    { name: "Piper",    color: "#ffc7da" },
      preston:  { name: "Preston",  color: "#9fd8d2" },
      trevor:   { name: "Trevor",   color: "#b9e2ae" },
      together: { name: "Together", color: "#ffe0ae" }
    },
    dictationLang: "en-US",
    lastBackup: "",
    promptDismissedOn: ""
  };
}
let state = { settings: defaultSettings(), entries: [] };
let view = { screen: "home", notebook: "all", page: 0, search: "" };
let promptIndex = Math.floor((Date.now() / 86400000)) % PROMPTS.length;

/* ---------- Storage layer ----------
   All persistence goes through Storage so Google Drive sync can be
   added later without touching the UI. Today: IndexedDB on-device,
   with a localStorage fallback. */
const Storage = {
  db: null,
  async open() {
    if (!("indexedDB" in window)) return null;
    if (this.db) return this.db;
    this.db = await new Promise((resolve) => {
      const req = indexedDB.open("kids-diary", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("kv");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return this.db;
  },
  async load() {
    const db = await this.open();
    if (db) {
      const val = await new Promise((resolve) => {
        const tx = db.transaction("kv", "readonly").objectStore("kv").get("state");
        tx.onsuccess = () => resolve(tx.result || null);
        tx.onerror = () => resolve(null);
      });
      if (val) return val;
    }
    try {
      const raw = localStorage.getItem("kids-diary-state");
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },
  async save(data) {
    const db = await this.open();
    if (db) {
      const ok = await new Promise((resolve) => {
        const tx = db.transaction("kv", "readwrite");
        tx.objectStore("kv").put(data, "state");
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
      if (ok) return true;
    }
    try {
      localStorage.setItem("kids-diary-state", JSON.stringify(data));
      return true;
    } catch (e) {
      toast("Storage is full on this device — export a backup, then remove some photos.");
      return false;
    }
  }
};

/* Google Drive sync stub — intentionally not active until the owner
   creates their own OAuth client ID (see README). No credentials here. */
const DriveSync = {
  configured() { return Boolean(CONFIG.GOOGLE_OAUTH_CLIENT_ID); },
  async syncNow() {
    if (!this.configured()) {
      toast("Drive sync isn't set up yet — see Protect my memories.");
      return false;
    }
    /* Future: load Google Identity Services, request an access token with
       scope drive.file, then upload/download the backup JSON in the
       appDataFolder (private to this app) or DRIVE_FOLDER_NAME. */
    toast("Drive sync setup is incomplete.");
    return false;
  }
};

/* ---------- Helpers ---------- */
const $ = (sel, el) => (el || document).querySelector(sel);
const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const todayISO = () => {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};
function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}
let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}
async function persist() { await Storage.save(state); }
function childName(key) {
  if (key === "all") return "All of us";
  if (key === "favorites") return "Favorites";
  return (state.settings.children[key] || {}).name || key;
}
function childColor(key) {
  const nb = NOTEBOOKS.find((n) => n.key === key);
  if (state.settings.children[key]) return state.settings.children[key].color;
  return nb ? nb.color : "#f6c9d4";
}
function entriesFor(notebook) {
  let list = state.entries.slice();
  if (notebook === "favorites") list = list.filter((e) => e.favorite);
  else if (notebook !== "all") list = list.filter((e) => e.child === notebook);
  if (view.search) {
    const q = view.search.toLowerCase();
    list = list.filter((e) =>
      (e.title + " " + e.note + " " + childName(e.child)).toLowerCase().includes(q));
  }
  return list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
}
function applySettings() {
  const s = state.settings;
  document.title = s.title || "Kids Diary";
  document.body.className = "font-" + (s.font || "hand");
  document.documentElement.style.setProperty("--accent", s.accent || "#e2607f");
  document.body.style.backgroundColor = s.bgColor || "#fdf3ee";
  document.body.style.backgroundImage = s.bgImage ? "url(" + s.bgImage + ")" : "";
}

/* Render note text: lines starting "- [ ]" / "- [x]" become checklists. */
function renderNote(note) {
  return String(note || "").split("\n").map((line) => {
    const m = line.match(/^\s*-\s*\[( |x|X)\]\s*(.*)$/);
    if (m) return '<span class="check">' + (m[1].toLowerCase() === "x" ? "☑" : "☐") + " " + esc(m[2]) + "</span>";
    return esc(line);
  }).join("\n");
}

/* ---------- Home: bookshelf ---------- */
function render() {
  applySettings();
  if (view.screen === "diary") renderDiary();
  else renderHome();
  window.scrollTo(0, 0);
}
function promptCardHTML() {
  if (state.settings.promptDismissedOn === todayISO()) return "";
  const p = PROMPTS[promptIndex % PROMPTS.length];
  return '<section class="prompt-card" aria-label="Today\'s gentle prompt">' +
    '<div class="p-emoji">' + p.emoji + "</div><div>" +
    "<h3>A little prompt for today</h3><p>" + esc(p.text) + "</p>" +
    '<div class="prompt-actions">' +
    '<button class="btn primary small" data-action="prompt-write">Write this memory</button>' +
    '<button class="btn small" data-action="prompt-shuffle">↻ Another idea</button>' +
    '<button class="btn ghost small" data-action="prompt-dismiss">Not today</button>' +
    "</div></div></section>";
}
function renderHome() {
  const s = state.settings;
  const lately = entriesFor("all").slice(0, 4);
  $("#app").innerHTML =
    '<main class="wrap">' +
    '<div class="topbar"><div><h1 class="diary-title">' + esc(s.title) + "</h1>" +
    '<p class="diary-subtitle">' + esc(s.subtitle) + "</p></div>" +
    '<div class="spacer"></div>' +
    '<button class="btn small" data-action="open-customize">🎨 Customize</button>' +
    '<button class="btn small" data-action="open-protect">💾 Protect my memories</button></div>' +
    promptCardHTML() +
    '<div class="searchbar"><input id="search" type="search" placeholder="Search memories…" value="' + esc(view.search) + '" aria-label="Search memories"></div>' +
    '<h2 class="shelf-label">Your cozy little bookshelf</h2>' +
    '<section class="shelf" aria-label="Notebooks">' +
    NOTEBOOKS.map((nb) => {
      const count = entriesFor(nb.key).length;
      return '<button class="notebook nb-' + nb.key + " " + nb.pattern + '" style="background-color:' + esc(childColor(nb.key)) + '" data-action="open-notebook" data-key="' + nb.key + '" aria-label="Open ' + esc(childName(nb.key)) + ' notebook, ' + count + (count === 1 ? " memory" : " memories") + '">' +
        '<span class="nb-spine" aria-hidden="true"></span>' +
        nb.stickers.map((st, i) => '<span class="nb-sticker sticker-' + (i + 1) + '" aria-hidden="true">' + st + "</span>").join("") +
        '<span class="nb-label"><span class="nb-emoji">' + nb.emoji + "</span>" +
        '<span class="nb-name">' + esc(childName(nb.key)) + "</span></span>" +
        '<span class="nb-count">' + count + (count === 1 ? " memory" : " memories") + "</span></button>";
    }).join("") +
    "</section>" +
    '<h2 class="shelf-label">Lately</h2>' +
    (lately.length
      ? '<section class="lately">' + lately.map((e) =>
          '<button class="lately-card" data-action="open-entry" data-id="' + e.id + '">' +
          (e.photos && e.photos[0] ? '<img src="' + e.photos[0] + '" alt="">' : "") +
          '<div class="lc-title">' + esc(e.title || "Untitled memory") + (e.favorite ? ' <span class="fav-star">★</span>' : "") + "</div>" +
          '<div class="lc-meta">' + esc(childName(e.child)) + " · " + esc(fmtDate(e.date)) + "</div>" +
          "</button>").join("") + "</section>"
      : '<p class="empty-note">No memories yet. Tap <strong>+ Add a memory</strong> and write your first page — a sentence is plenty. 💛</p>') +
    '<p class="hint" style="margin-top:22px">🔒 Your memories live on this device and in backups you export — never in the public GitHub code. ' +
    (s.lastBackup ? "Last backup: " + esc(s.lastBackup) + "." : "You haven't exported a backup yet.") + "</p>" +
    "</main>" +
    '<button class="fab" data-action="add-entry">＋ Add a memory</button>';
  const search = $("#search");
  search.addEventListener("input", () => {
    view.search = search.value;
    const pos = search.selectionStart;
    renderHome();
    const again = $("#search");
    again.focus();
    again.setSelectionRange(pos, pos);
  });
}

/* ---------- Diary: spiral pages ---------- */
function pageHTML(entry) {
  if (!entry) {
    return '<article class="page"><p class="page-date">A FRESH PAGE</p>' +
      '<h2 class="page-title">This notebook is waiting…</h2>' +
      '<p class="page-note">Add your first memory for ' + esc(childName(view.notebook)) + ".</p>" +
      '<div class="sticker-row">🌸 💛 ✨</div>' +
      '<div class="page-actions"><button class="btn primary" data-action="add-entry">＋ Add a memory</button></div></article>';
  }
  const photos = (entry.photos || []).map((src, i) =>
    '<button class="polaroid" data-action="lightbox" data-id="' + entry.id + '" data-index="' + i + '" aria-label="See photo bigger">' +
    '<img src="' + src + '" alt="Diary photo"></button>').join("");
  return '<article class="page">' +
    '<p class="page-date">DATE · ' + esc(fmtDate(entry.date).toUpperCase()) + "</p>" +
    '<h2 class="page-title">' + esc(entry.title || "Untitled memory") +
    (entry.favorite ? ' <span class="fav-star">★</span>' : "") + "</h2>" +
    '<span class="page-child" style="background:' + esc(childColor(entry.child)) + '">' + esc(childName(entry.child)) + "</span>" +
    (photos ? '<div class="photos">' + photos + "</div>" : "") +
    (entry.note ? '<div class="page-note">' + renderNote(entry.note) + "</div>" : "") +
    '<div class="sticker-row">🌸 💛 ✨</div>' +
    '<div class="page-actions">' +
    '<button class="btn small" data-action="edit-entry" data-id="' + entry.id + '">✏️ Edit</button>' +
    '<button class="btn small" data-action="toggle-fav" data-id="' + entry.id + '">' + (entry.favorite ? "★ Favorited" : "☆ Favorite") + "</button>" +
    '<button class="btn small danger" data-action="delete-entry" data-id="' + entry.id + '">Delete</button>' +
    "</div></article>";
}
function renderDiary() {
  const list = entriesFor(view.notebook);
  if (view.page > Math.max(0, list.length - 1)) view.page = Math.max(0, list.length - 1);
  if (view.page < 0) view.page = 0;
  const current = list[view.page];
  const next = list[view.page + 1];
  const currentMonth = current ? Number((current.date || "").slice(5, 7)) - 1 : -1;
  const monthsWith = new Set(list.map((e) => Number((e.date || "").slice(5, 7)) - 1));
  $("#app").innerHTML =
    '<main class="wrap">' +
    '<div class="diary-head"><button class="btn small" data-action="go-home">← Bookshelf</button>' +
    "<h1 class=\"diary-title\" style=\"font-size:32px\">" + esc(childName(view.notebook)) + "</h1>" +
    '<div class="spacer" style="flex:1"></div>' +
    '<button class="btn primary small" data-action="add-entry">＋ Add a memory</button></div>' +
    '<div class="spread-wrap">' +
    '<nav class="month-tabs" aria-label="Months">' +
    MONTHS.map((m, i) =>
      '<button class="month-tab' + (i === currentMonth ? " active" : "") + (monthsWith.has(i) ? " has-entries" : "") +
      '" data-action="jump-month" data-month="' + i + '">' + m + "</button>").join("") +
    "</nav>" +
    '<section class="book" id="book">' + pageHTML(current) +
    '<div class="page second">' + (next
      ? pageHTML(next).replace(/^<article class="page">/, "").replace(/<\/article>$/, "")
      : '<p class="page-date">THE END — FOR NOW</p><h2 class="page-title">More pages to come 💛</h2>') +
    "</div></section></div>" +
    '<div class="flip-bar">' +
    '<button class="btn" data-action="prev-page" ' + (view.page <= 0 ? "disabled" : "") + ">← Previous</button>" +
    '<span class="page-num">' + (list.length ? "Page " + (view.page + 1) + " of " + list.length : "No pages yet") + "</span>" +
    '<button class="btn" data-action="next-page" ' + (view.page >= list.length - 1 ? "disabled" : "") + ">Next →</button>" +
    "</div>" +
    '<p class="hint" style="text-align:center">Swipe, use the buttons, or press ← → on a keyboard to flip pages.</p>' +
    "</main>";
  const book = $("#book");
  let startX = null;
  book.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
  book.addEventListener("touchend", (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (dx < -50) flip(1);
    else if (dx > 50) flip(-1);
    startX = null;
  }, { passive: true });
}
function flip(dir) {
  const list = entriesFor(view.notebook);
  const nextPage = Math.min(Math.max(0, view.page + dir), Math.max(0, list.length - 1));
  if (nextPage !== view.page) { view.page = nextPage; renderDiary(); }
}
document.addEventListener("keydown", (e) => {
  if (view.screen !== "diary" || $("#modal-root").firstChild) return;
  if (e.key === "ArrowRight") flip(1);
  if (e.key === "ArrowLeft") flip(-1);
});

/* ---------- Modals ---------- */
function openModal(html) {
  $("#modal-root").innerHTML =
    '<div class="modal-backdrop" data-action="backdrop"><div class="sheet" role="dialog" aria-modal="true">' + html + "</div></div>";
}
function closeModal() { stopDictation(); $("#modal-root").innerHTML = ""; }

let draft = null; // entry being added/edited
function openEntryForm(entry, presetPrompt) {
  const isNew = !entry;
  draft = entry
    ? JSON.parse(JSON.stringify(entry))
    : { id: uid(), child: CHILD_KEYS.includes(view.notebook) ? view.notebook : "together",
        title: "", note: "", date: todayISO(), favorite: false, photos: [], createdAt: Date.now() };
  const p = PROMPTS[promptIndex % PROMPTS.length];
  openModal(
    "<h2>" + (isNew ? "Add a memory" : "Edit memory") + "</h2>" +
    '<div class="suggestion-box"><p>' + p.emoji + " <strong>Need an idea?</strong> " + esc(p.text) + "</p>" +
    '<button class="btn small" data-action="form-shuffle">↻ Another idea</button> ' +
    '<button class="btn small" data-action="form-use-prompt">Use as my start</button>' +
    '<p class="hint" style="margin-top:8px">Just a suggestion — write anything, or skip it. A sentence is plenty.</p></div>' +
    '<div class="field"><label>Whose notebook?</label><div class="chip-row" id="child-chips">' +
    CHILD_KEYS.map((k) =>
      '<button class="chip' + (draft.child === k ? " selected" : "") + '" data-action="pick-child" data-key="' + k + '">' +
      esc(childName(k)) + "</button>").join("") + "</div></div>" +
    '<div class="field"><label for="f-title">Title</label>' +
    '<input type="text" id="f-title" value="' + esc(draft.title) + '" placeholder="A title for this page">' +
    dictateRow("f-title") + "</div>" +
    '<div class="field"><label for="f-note">The memory</label>' +
    '<textarea id="f-note" placeholder="Write it like you\'d tell a friend…\nTip: lines like - [ ] brush teeth become a checklist.">' + esc(draft.note) + "</textarea>" +
    dictateRow("f-note") + "</div>" +
    '<div class="field"><label for="f-date">Date</label>' +
    '<input type="date" id="f-date" value="' + esc(draft.date) + '"></div>' +
    '<div class="field"><label>Photos</label>' +
    '<label class="btn small" for="f-photos">📷 Add photos from this phone</label>' +
    '<input type="file" id="f-photos" accept="image/*" multiple hidden>' +
    '<div class="photo-thumbs" id="photo-thumbs"></div>' +
    '<p class="hint">Photos are shrunk a little before saving so the diary stays light. Your originals stay in your cloud.</p></div>' +
    '<div class="field"><label><input type="checkbox" id="f-fav" ' + (draft.favorite ? "checked" : "") + "> ⭐ Favorite</label></div>" +
    '<div class="sheet-actions">' +
    (isNew ? "" : '<button class="btn danger" data-action="delete-entry" data-id="' + draft.id + '">Delete</button>') +
    '<div class="spacer"></div>' +
    '<button class="btn ghost" data-action="close-modal">Cancel</button>' +
    '<button class="btn primary" data-action="save-entry">Save memory 💛</button></div>'
  );
  if (presetPrompt) $("#f-note").value = "";
  renderDraftPhotos();
  $("#f-photos").addEventListener("change", async (e) => {
    for (const file of e.target.files) {
      const dataUrl = await compressImage(file);
      if (dataUrl) draft.photos.push(dataUrl);
    }
    renderDraftPhotos();
    toast("Photo added 📸");
  });
}
function renderDraftPhotos() {
  $("#photo-thumbs").innerHTML = draft.photos.map((src, i) =>
    '<span class="thumb"><img src="' + src + '" alt="">' +
    '<button data-action="remove-photo" data-index="' + i + '" aria-label="Remove photo">×</button></span>').join("");
}
function compressImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1000;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

/* Voice dictation (English / Español) */
let recognition = null;
function dictateRow(targetId) {
  const lang = state.settings.dictationLang || "en-US";
  return '<div class="dictate-row">' +
    '<button class="btn small mic-btn" data-action="dictate" data-target="' + targetId + '">🎤 Dictate</button>' +
    '<button class="btn small ghost" data-action="toggle-lang">' + (lang === "es-ES" ? "Español" : "English") + " ⇄</button>" +
    '<span class="hint">or type — whatever is easier</span></div>';
}
function stopDictation() {
  if (recognition) { try { recognition.stop(); } catch (e) {} recognition = null; }
  document.querySelectorAll(".mic-btn.listening").forEach((b) => {
    b.classList.remove("listening"); b.textContent = "🎤 Dictate";
  });
}
function startDictation(btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    toast("Voice dictation isn't available in this browser — typing works, or use your keyboard's 🎤 key.");
    return;
  }
  if (recognition) { stopDictation(); return; }
  const target = document.getElementById(btn.dataset.target);
  recognition = new SR();
  recognition.lang = state.settings.dictationLang || "en-US";
  recognition.interimResults = false;
  recognition.continuous = true;
  btn.classList.add("listening");
  btn.textContent = "⏹ Stop — listening…";
  recognition.onresult = (e) => {
    let text = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) text += e.results[i][0].transcript;
    }
    if (text) target.value = (target.value ? target.value.replace(/\s*$/, " ") : "") + text.trim();
  };
  recognition.onerror = (e) => {
    stopDictation();
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      toast("Microphone is blocked — allow it in your browser settings, or type instead.");
    } else if (e.error !== "aborted") {
      toast("Dictation stopped (" + e.error + ") — you can type instead.");
    }
  };
  recognition.onend = () => stopDictation();
  try { recognition.start(); } catch (e) { stopDictation(); }
}

/* Customize */
function openCustomize() {
  const s = state.settings;
  openModal(
    "<h2>🎨 Customize your diary</h2><p class=\"hint\">Every part is editable. Changes save on this device and travel in your backups.</p>" +
    '<div class="field"><label>Diary title</label><input type="text" id="c-title" value="' + esc(s.title) + '"></div>' +
    '<div class="field"><label>Subtitle</label><input type="text" id="c-subtitle" value="' + esc(s.subtitle) + '"></div>' +
    '<div class="field"><label>Font style</label><select id="c-font">' +
    [["hand", "Handwritten headings"], ["serif", "Journal serif"], ["rounded", "Rounded & friendly"]]
      .map(([v, label]) => '<option value="' + v + '"' + (s.font === v ? " selected" : "") + ">" + label + "</option>").join("") +
    "</select></div>" +
    '<div class="field"><label>Background color</label><div class="color-row">' +
    '<input type="color" id="c-bg" value="' + esc(s.bgColor) + '"></div></div>' +
    '<div class="field"><label>Background photo</label>' +
    '<label class="btn small" for="c-bgphoto">🖼️ Choose a photo</label>' +
    '<input type="file" id="c-bgphoto" accept="image/*" hidden> ' +
    '<button class="btn small ghost" data-action="clear-bgphoto">Remove photo</button></div>' +
    '<div class="field"><label>Button / accent color</label><div class="color-row">' +
    '<input type="color" id="c-accent" value="' + esc(s.accent) + '"></div></div>' +
    '<h3 class="section-title">Notebooks</h3>' +
    CHILD_KEYS.map((k) =>
      '<div class="color-row"><input type="text" id="c-name-' + k + '" value="' + esc(s.children[k].name) + '" aria-label="Name for ' + k + '">' +
      '<input type="color" id="c-color-' + k + '" value="' + esc(s.children[k].color) + '" aria-label="Color for ' + k + '"></div>').join("") +
    '<div class="sheet-actions"><button class="btn ghost" data-action="reset-settings">Reset to defaults</button>' +
    '<div class="spacer"></div><button class="btn ghost" data-action="close-modal">Cancel</button>' +
    '<button class="btn primary" data-action="save-settings">Save look</button></div>'
  );
  $("#c-bgphoto").addEventListener("change", async (e) => {
    if (e.target.files[0]) {
      state.settings.bgImage = await compressImage(e.target.files[0]);
      applySettings();
      toast("Background photo set — tap Save look to keep it.");
    }
  });
}

/* Protect: export / import / keepsake / Drive */
function backupObject() {
  return {
    app: "kids-diary", version: 1, exportedAt: new Date().toISOString(),
    settings: state.settings,
    entries: state.entries.map((e) => ({ ...e, photoCount: (e.photos || []).length }))
  };
}
function download(filename, content, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function exportBackup() {
  download("kids-diary-backup-" + todayISO() + ".json",
    JSON.stringify(backupObject(), null, 2), "application/json");
  state.settings.lastBackup = todayISO();
  await persist();
  toast("Backup saved — " + state.entries.length + " memories. Keep it in your cloud 💾");
}
function keepsakeHTML() {
  const byChild = CHILD_KEYS.map((k) => {
    const list = state.entries.filter((e) => e.child === k)
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    if (!list.length) return "";
    return "<h2>" + esc(childName(k)) + "</h2>" + list.map((e) =>
      '<article><p class="date">' + esc(fmtDate(e.date)) + (e.favorite ? " ★" : "") + "</p>" +
      "<h3>" + esc(e.title || "Untitled memory") + "</h3>" +
      (e.photos || []).map((src) => '<img src="' + src + '" alt="">').join("") +
      "<p>" + esc(e.note).replace(/\n/g, "<br>") + "</p></article>").join("");
  }).join("");
  return "<!doctype html><html><head><meta charset=\"utf-8\"><title>" + esc(state.settings.title) +
    "</title><style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;padding:0 20px;color:#4a3428;background:#fffaf2}" +
    "h1{font-size:40px}h2{margin-top:48px;border-bottom:2px solid #e8a2b8;padding-bottom:6px}" +
    "article{margin:28px 0}.date{color:#8a6f61;letter-spacing:.1em;font-size:13px}" +
    "img{max-width:100%;border-radius:8px;margin:8px 0}p{line-height:1.7}</style></head><body>" +
    "<h1>" + esc(state.settings.title) + "</h1><p>" + esc(state.settings.subtitle) + "</p>" +
    (byChild || "<p>No memories yet.</p>") + "</body></html>";
}
function openProtect() {
  const s = state.settings;
  openModal(
    "<h2>💾 Protect my memories</h2>" +
    '<div class="protect-box"><strong>Where your memories live:</strong> on this device, inside this app — ' +
    "never in the public GitHub code. If this phone is lost or the app disappears, your backup file is your copy. " +
    "Export regularly and keep the file in your cloud (Google Drive / iCloud).</div>" +
    "<p>" + state.entries.length + " memories saved here. " +
    (s.lastBackup ? "Last backup: <strong>" + esc(s.lastBackup) + "</strong>." : "<strong>No backup exported yet.</strong>") + "</p>" +
    '<div class="sheet-actions" style="justify-content:flex-start">' +
    '<button class="btn primary" data-action="export-backup">⬇ Download backup file</button>' +
    '<button class="btn" data-action="export-keepsake">📖 Download keepsake (read/print)</button>' +
    '<button class="btn" data-action="import-backup">⬆ Restore from backup</button></div>' +
    '<p class="hint">The backup includes every memory\'s words, dates, child, favorites, your customization, and the diary photos. ' +
    "Restoring adds memories and skips exact duplicates; you'll be asked before anything is replaced.</p>" +
    '<h3 class="section-title">☁️ Google Drive sync</h3>' +
    (DriveSync.configured()
      ? '<p class="hint">Drive sync is configured. Your backup will save to your own Google Drive.</p>' +
        '<button class="btn" data-action="drive-sync">Sync to my Google Drive</button>'
      : '<div class="warn-box">Not set up yet. To turn it on, create your own free Google OAuth client ID ' +
        "(steps in the README) and paste it into <code>CONFIG.GOOGLE_OAUTH_CLIENT_ID</code> in app.js. " +
        "Until then, the backup download above is your protection — save it to Drive yourself in one tap from your downloads.</div>") +
    '<div class="sheet-actions"><div class="spacer"></div>' +
    '<button class="btn" data-action="close-modal">Done</button></div>'
  );
}
async function importBackupFile(file) {
  let data;
  try { data = JSON.parse(await file.text()); }
  catch (e) { toast("That file doesn't look like a Kids Diary backup."); return; }
  if (!data || data.app !== "kids-diary" || !Array.isArray(data.entries)) {
    toast("That file doesn't look like a Kids Diary backup.");
    return;
  }
  const replace = confirm(
    "Restore " + data.entries.length + " memories from this backup?\n\n" +
    "OK = ADD them to this diary, skipping exact duplicates (safe).\n" +
    "Cancel = stop. (To replace everything instead, delete entries first, then restore.)");
  if (!replace) return;
  const seen = new Set(state.entries.map((e) => e.child + "|" + e.date + "|" + e.title + "|" + e.note));
  let added = 0, skipped = 0;
  for (const e of data.entries) {
    const key = e.child + "|" + e.date + "|" + e.title + "|" + e.note;
    if (seen.has(key)) { skipped++; continue; }
    state.entries.push({ ...e, id: e.id || uid(), photos: e.photos || [] });
    seen.add(key);
    added++;
  }
  if (data.settings) {
    const keep = state.settings.lastBackup;
    state.settings = { ...defaultSettings(), ...data.settings, lastBackup: keep };
  }
  await persist();
  closeModal();
  render();
  toast("Restored " + added + " memories" + (skipped ? ", skipped " + skipped + " duplicates" : "") + " 💛");
}

/* ---------- Actions ---------- */
document.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === "backdrop" && e.target !== btn) return;
  switch (action) {
    case "backdrop": case "close-modal": closeModal(); break;
    case "go-home": view.screen = "home"; render(); break;
    case "open-notebook":
      view.screen = "diary"; view.notebook = btn.dataset.key; view.page = 0; render(); break;
    case "open-entry": {
      const entry = state.entries.find((x) => x.id === btn.dataset.id);
      if (entry) {
        view.screen = "diary"; view.notebook = "all";
        view.page = Math.max(0, entriesFor("all").findIndex((x) => x.id === entry.id));
        render();
      }
      break;
    }
    case "prev-page": flip(-1); break;
    case "next-page": flip(1); break;
    case "jump-month": {
      const m = Number(btn.dataset.month);
      const idx = entriesFor(view.notebook).findIndex((x) => Number((x.date || "").slice(5, 7)) - 1 === m);
      if (idx >= 0) { view.page = idx; renderDiary(); }
      else toast("No memories in " + MONTHS[m] + " in this notebook yet.");
      break;
    }
    case "add-entry": openEntryForm(null); break;
    case "edit-entry": openEntryForm(state.entries.find((x) => x.id === btn.dataset.id)); break;
    case "pick-child":
      draft.child = btn.dataset.key;
      document.querySelectorAll("#child-chips .chip").forEach((c) =>
        c.classList.toggle("selected", c.dataset.key === draft.child));
      break;
    case "remove-photo":
      draft.photos.splice(Number(btn.dataset.index), 1); renderDraftPhotos(); break;
    case "save-entry": {
      draft.title = $("#f-title").value.trim();
      draft.note = $("#f-note").value.trim();
      draft.date = $("#f-date").value || todayISO();
      draft.favorite = $("#f-fav").checked;
      if (!draft.title && !draft.note && !draft.photos.length) {
        toast("Write a little something first — even one sentence 💛");
        break;
      }
      const i = state.entries.findIndex((x) => x.id === draft.id);
      if (i >= 0) state.entries[i] = draft; else state.entries.push(draft);
      await persist();
      closeModal();
      view.screen = "diary"; view.notebook = draft.child; view.page = 0;
      render();
      toast("Memory saved 💛");
      break;
    }
    case "delete-entry": {
      if (!confirm("Delete this memory? This can't be undone. (Your exported backups still have it.)")) break;
      state.entries = state.entries.filter((x) => x.id !== btn.dataset.id);
      await persist();
      closeModal();
      render();
      toast("Memory deleted.");
      break;
    }
    case "toggle-fav": {
      const entry = state.entries.find((x) => x.id === btn.dataset.id);
      if (entry) { entry.favorite = !entry.favorite; await persist(); render(); }
      break;
    }
    case "lightbox": {
      const entry = state.entries.find((x) => x.id === btn.dataset.id);
      const src = entry && entry.photos[Number(btn.dataset.index)];
      if (src) {
        $("#modal-root").innerHTML =
          '<div class="lightbox" data-action="backdrop"><img src="' + src + '" alt="Diary photo">' +
          '<button class="btn" data-action="close-modal">✕ Close</button></div>';
      }
      break;
    }
    case "prompt-write": openEntryForm(null, true); break;
    case "prompt-shuffle": promptIndex++; renderHome(); break;
    case "prompt-dismiss":
      state.settings.promptDismissedOn = todayISO(); await persist(); renderHome(); break;
    case "form-shuffle": {
      promptIndex++;
      const note = $("#f-note").value, title = $("#f-title").value;
      const child = draft.child, photos = draft.photos;
      openEntryForm(state.entries.find((x) => x.id === draft.id) || null);
      draft.child = child; draft.photos = photos;
      $("#f-note").value = note; $("#f-title").value = title;
      document.querySelectorAll("#child-chips .chip").forEach((c) =>
        c.classList.toggle("selected", c.dataset.key === child));
      renderDraftPhotos();
      break;
    }
    case "form-use-prompt": {
      const p = PROMPTS[promptIndex % PROMPTS.length];
      const noteEl = $("#f-note");
      noteEl.value = p.text.replace(/…$/, " ") + noteEl.value;
      noteEl.focus();
      break;
    }
    case "dictate": startDictation(btn); break;
    case "toggle-lang":
      state.settings.dictationLang =
        state.settings.dictationLang === "es-ES" ? "en-US" : "es-ES";
      await persist();
      document.querySelectorAll('[data-action="toggle-lang"]').forEach((b) =>
        b.textContent = (state.settings.dictationLang === "es-ES" ? "Español" : "English") + " ⇄");
      toast(state.settings.dictationLang === "es-ES" ? "Dictado en español 🎤" : "Dictation in English 🎤");
      break;
    case "open-customize": openCustomize(); break;
    case "clear-bgphoto":
      state.settings.bgImage = ""; applySettings(); toast("Background photo removed."); break;
    case "reset-settings":
      if (confirm("Reset title, colors, font, and names to defaults? Your memories stay.")) {
        const keep = { lastBackup: state.settings.lastBackup, dictationLang: state.settings.dictationLang };
        state.settings = { ...defaultSettings(), ...keep };
        await persist(); closeModal(); render();
      }
      break;
    case "save-settings": {
      const s = state.settings;
      s.title = $("#c-title").value.trim() || "Kids Diary";
      s.subtitle = $("#c-subtitle").value.trim();
      s.font = $("#c-font").value;
      s.bgColor = $("#c-bg").value;
      s.accent = $("#c-accent").value;
      for (const k of CHILD_KEYS) {
        s.children[k].name = $("#c-name-" + k).value.trim() || s.children[k].name;
        s.children[k].color = $("#c-color-" + k).value;
      }
      await persist(); closeModal(); render();
      toast("Diary look saved 🎨");
      break;
    }
    case "open-protect": openProtect(); break;
    case "export-backup": await exportBackup(); openProtect(); break;
    case "export-keepsake":
      download("kids-diary-keepsake-" + todayISO() + ".html", keepsakeHTML(), "text/html");
      toast("Keepsake saved — open it in any browser to read or print 📖");
      break;
    case "import-backup": $("#import-file").click(); break;
    case "drive-sync": await DriveSync.syncNow(); break;
  }
});
$("#import-file").addEventListener("change", async (e) => {
  if (e.target.files[0]) await importBackupFile(e.target.files[0]);
  e.target.value = "";
});

/* ---------- Init ---------- */
(async function init() {
  const saved = await Storage.load();
  if (saved && saved.settings && Array.isArray(saved.entries)) {
    state = {
      settings: { ...defaultSettings(), ...saved.settings,
        children: { ...defaultSettings().children, ...(saved.settings.children || {}) } },
      entries: saved.entries
    };
  }
  render();
})();

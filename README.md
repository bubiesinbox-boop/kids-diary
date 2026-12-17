# Kids Diary 📔

A cozy, private diary for your kids' memories — a pastel bookshelf of notebooks
(All of us, Piper, Preston, Trevor, Together, Favorites), spiral-bound pages you
flip through, month tabs, photos taped in as polaroids, sticky-note checklists,
voice dictation in English/Español, gentle entry prompts, and full customization.

## 🔒 The most important thing: where your data lives

- **This GitHub repo contains only code.** It is public. **Never** put diary
  entries, photos, backups, or API keys/secrets in this repo.
- Your memories and photos live **on your device** (browser IndexedDB) and in
  **backup files you export** (save them to your Google Drive / iCloud).
- Use **💾 Protect my memories → Download backup file** regularly. That file is
  your copy if a phone is lost or this app ever disappears. Restore it anytime
  with **Restore from backup** (duplicates are skipped automatically).
- The **keepsake** download is a readable page of all your memories you can
  open in any browser, print, or save as PDF — no app needed.

## Deploy to GitHub Pages (free)

1. Create a new **public** repository on GitHub, e.g. `kids-diary`.
2. Upload these files to the repo root: `index.html`, `styles.css`, `app.js`,
   `manifest.webmanifest`, `icon.svg`, `icon-192.png`, `icon-512.png`,
   `README.md`. (No build step.)
3. In the repo: **Settings → Pages → Build and deployment → Source: Deploy from
   a branch → Branch: `main`, folder: `/ (root)` → Save.**
4. After a minute your diary is live at
   `https://YOUR-USERNAME.github.io/kids-diary/`.

> Anyone with the link can open the *empty app* — but they only ever see their
> own device's data. Your memories are never uploaded anywhere by this code.

## Put it on your phones like an app

- **iPhone (Safari):** open the link → Share button → **Add to Home Screen**.
  It gets its own Kids Diary icon and opens full-screen.
- **Android (Chrome):** open the link → ⋮ menu → **Add to Home screen /
  Install app**.
- Each phone keeps its own copy of the data. To move memories between phones,
  export a backup on one and restore it on the other (until Drive sync is on).

## Using it

- **Add a memory:** ＋ button → pick a notebook, write or 🎤 dictate
  (English/Español toggle), add photos from your library/camera, save.
- **Ideas when you're stuck:** a gentle prompt card on the home screen and in
  the entry form — shuffle it, use it as a starting line, or dismiss it.
  A sentence is plenty.
- **Checklists:** lines like `- [ ] brush teeth` in a memory become ☐ items.
- **Customize:** title, subtitle, font, background color or photo, accent
  color, and each notebook's name and color — everything is editable.
- **Flip pages:** swipe, arrow buttons, ←/→ keys, or tap a month tab.

## Google Drive sync (optional, next step)

Automatic sync needs **your own** free Google OAuth client ID:

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → create a
   project (e.g. "Kids Diary").
2. **APIs & Services → Library →** enable **Google Drive API**.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID →
   Web application.** Add your GitHub Pages origin
   (`https://YOUR-USERNAME.github.io`) under *Authorized JavaScript origins*.
4. Copy the **client ID** (it looks like `1234567890-abc….apps.googleusercontent.com`)
   and paste it into `CONFIG.GOOGLE_OAUTH_CLIENT_ID` at the top of `app.js`.
   A client ID is not a secret and is safe in public code. **Never** add a
   client secret or API key.
5. The sync code itself (Google Identity Services sign-in + saving the backup
   JSON to Drive's private `appDataFolder`) is the next build step — the
   storage layer in `app.js` is already structured for it (`Storage` /
   `DriveSync`).

Until then, exporting a backup and saving it to Drive yourself gives you the
same protection with one extra tap.

## Storage notes

- Entries, settings, and compressed photos are stored in IndexedDB
  (localStorage fallback). Photos are shrunk to max 1000px JPEG before saving,
  so hundreds of memories fit comfortably. Your original photos stay in your
  cloud untouched.
- Clearing browser site data deletes the on-device copy — another reason to
  keep exported backups.

## Files

| File | What it is |
|---|---|
| `index.html` | Page shell + PWA meta |
| `styles.css` | Bookshelf / spiral-page / polaroid styling |
| `app.js` | App logic, storage layer, prompts, dictation, export/import |
| `manifest.webmanifest` | Installable-app manifest |
| `icon.svg`, `icon-192.png`, `icon-512.png` | App icons |

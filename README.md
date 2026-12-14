# GrihaTech — uPVC door & window quotations

Android app for pricing uPVC doors and windows on **Okotech Ö5 / Ö7 / Ö10** profiles and sending the customer a PDF quotation.

## What it does (v2 — EvA costing)
- **Quotations list** with search, status (Draft / Sent / Approved / Lost) and monthly totals.
- **Add Window / Ventilator / Door**, enter width × height in mm and quantity; the price is worked out at once.
- **39 typologies**
  - **Windows:** fixed, casement 1 / 2 shutter, casement + fixed, casement-fixed-casement, casement with fixed top, fixed + top hung, tilt & turn, top hung, bottom hung, sliding 2-track, 2.5-track + mesh, 3-track with mesh, 3-track, 2-track 4 shutter, 4-track, sliding + fixed top, 3-track mesh + fixed top, 2-track + fixed side.
  - **Ventilators:** louver + exhaust fan, louver, bathroom openable (fan + fixed + openable), fixed + exhaust fan, top hung, fixed.
  - **Doors:** casement, French, door + fixed side, door + fixed top, bathroom door (glass top, PVC panel bottom), sliding 2-track, 3-track + mesh, 3-track, 2-track 4 shutter, 4-track, sliding + fixed top, slide & fold, lift & slide.
- **Costing the EvA way**: a bill of materials is worked out from the size (frame, sash, interlock, mullion and beading metres, steel kg, glass and mesh area, hardware sets), then EvA's *project price structure*: profile + 5% wastage, reinforcement + 3%, hardware, glass + 3%, mesh, fabrication labour ₹30/sq ft, installation labour ₹30/sq ft, 10% profit = basic value; discount, transportation, loading & unloading, GST.
- **Rates** screen mirrors EvA's masters: price structure, profile ₹/m (Ö5 / Ö7 / Ö10), reinforcement kg/m and ₹/kg, hardware sets, glass and mesh ₹/sq m.
- **Accuracy:** with GrihaTech's EvA rates, the Mukesh Ji quote (GRI-QT-00000137, 16 items) comes to ₹1,27,366 in the app against ₹1,27,321 in EvA (each window within ₹5).
- **PDF quotation** with elevations, sizes, area, unit price, totals, terms and bank details — share to WhatsApp / email.
- **Backup / restore** as a JSON file.

Ö5 profile, RI, glass, mesh and price-structure rates come from EvA. Rates marked **CHECK** in the app (Ö7, Ö10, 2-track frame, door sash, tilt & turn / door / lift & slide hardware, most glass types) are estimates — set your own.

---

## Get the APK on your phone

### Option A: GitHub builds it for you (no software to install)
1. Create a free account at github.com and a new **private** repository named `grihatech`.
2. Upload this folder to it. Either connect GitHub to Claude and ask Claude to push it, or use **Add file → Upload files** on github.com.
3. Open the **Actions** tab. The *Build GrihaTech APK* workflow runs automatically and takes about 5 minutes.
4. Open **Releases** on your phone (signed in to GitHub), download **GrihaTech.apk** and open it.
5. Android will ask to allow installs from your browser or Files app. Allow it once, then tap **Install**.

Every later change pushed to `main` builds a new release. See *Signing key* below for how updates install.

### Option B: Android Studio on a Windows PC
1. Install Node.js LTS and Android Studio.
2. In this folder, run `npm install` and then `npm run sync`.
3. Open the `android` folder in Android Studio.
4. Choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**, or connect your phone with USB debugging on and press **Run**.

## Signing key
The repository is public, so the signing key is **not** stored in it. Each GitHub build creates a new key, which means a newer APK won't install over an older one. To update, first share a backup (Settings → Share backup file), uninstall, install the new APK, and restore the backup.

To get updates that install over the top and keep your data, do this once:
1. Make the repository **private** (Settings → Danger Zone → Change visibility).
2. Ask Claude to add a fixed signing key, `android/app/grihatech.jks`, to the repository.

## Project layout
| Path | What it is |
|---|---|
| `src/body.html` | Screens and styling |
| `src/engine.js` | Typologies, bill of materials and EvA-style costing |
| `src/app.js` | Screens logic, drawings, PDF, storage |
| `src/native.js` | Android share sheet and back button |
| `build.mjs` | Builds `www/` (Android) and `dist/artifact.html` (web) |
| `android/` | Android Studio project (app ID `in.grihatech.quote`) |
| `.github/workflows/build-apk.yml` | Cloud APK build |

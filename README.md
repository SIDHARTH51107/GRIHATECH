# GrihaTech — uPVC door & window quotations

Android app for pricing uPVC doors and windows on **Okotech Ö5 / Ö7 / Ö10** profiles and sending the customer a PDF quotation.

## What it does
- **Quotations list**: search by customer, phone, site or quote number. Filter by Draft / Sent / Approved / Lost. Shows this month's count, quoted value and approved value.
- **Quote editor**:
  - Customer, site, date and validity.
  - Items, discount, installation (₹/sq ft), transport, and GST (CGST + SGST, or IGST).
  - Grand total, with the amount in words.
- **Item configurator** with 18 types:
  - **Windows:** sliding 2/3/4-track, sliding with mesh, sliding with fixed top, casement 1 and 2 shutter, combination, fixed, tilt & turn, ventilator.
  - **Doors:** sliding 2/3/4-track, sliding with mesh, casement, French, slide & fold.
  - For each item you set the series, width × height in mm, quantity, colour/lamination, glass, mesh, grill, hardware and an optional special rate.
  - It draws an elevation with dimensions and shows the full price breakdown.
  - It warns when a height is beyond what Okotech lists for the chosen series.
- **Rates**:
  - Per-sq-ft rate for every type and series, lamination (one or both sides), premium hardware, and minimum chargeable area.
  - Editable glass, mesh and grill lists.
  - Each item keeps the rates from the day it was added. Use **Current rates** inside a quote to re-price it.
- **PDF quotation**:
  - Company header with logo and GSTIN, customer and site, and the Okotech series specs used.
  - An elevation drawing per item.
  - Tax split, terms, bank details and signature blocks.
  - Shared through WhatsApp, email or Drive using the Android share sheet.
- **Backup / restore**: a JSON file that you can share anywhere.

Data is stored on the phone. Share a backup regularly, because uninstalling the app deletes its data.

## Okotech data used (from okotech.in)
| Series | Wall thickness | Section | Max window height | Max door height |
|---|---|---|---|---|
| Ö5 | 2.0 ± 0.2 mm | casement width 45 mm | 1500 mm | 1800 mm |
| Ö7 | 2.2–2.5 mm | 60 × 52 mm, multi-chamber | 1600 mm | 2400 mm |
| Ö10 | 2.8 ± 0.2 mm | multi-chamber | 1700 mm | 3000 mm |

- **Laminations:** Golden Oak, Walnut, Rustic Oak, Dark Oak, Mahogany, Grey, Black.
- **Glass:** clear, frosted, tinted, laminated.
- **Mesh:** SS, fibre, pet-resistant.

Okotech publishes no profile codes, weights or prices, so the **rates in the app are samples**. Enter your own under **Rates**.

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
| `src/app.js` | Pricing, drawings, PDF, storage |
| `src/native.js` | Android share sheet and back button |
| `build.mjs` | Builds `www/` (Android) and `dist/artifact.html` (web) |
| `android/` | Android Studio project (app ID `in.grihatech.quote`) |
| `.github/workflows/build-apk.yml` | Cloud APK build |

# DeckSync handoff

Offline-first boat and dive manifest for dive shops and boat captains in Mabini / Anilao, Batangas.
Vite, React, TypeScript, Tailwind v4. There is no server and no account: all data stays on the tablet.

```
npm install
npm run dev       # local development
npm test          # logic tests (Node 24 or newer, no test framework)
npm run build     # type check, then production build in dist/
npm run preview   # serve dist/ to check offline behaviour
```

## Completed

- **Roster:** per-dive Pier / Out / Returned, pinned headcount, buddy teams, medical and allergy alerts, tank and diver pass status.
- **Passenger types:** Certified diver, Intro / DSD (uncertified) and Snorkeler / non-diver. They are counted separately, with crew, in the pinned bar and on the A4 manifest.
- **Check-in:** passenger form with a canvas signature pad and timestamp. Under-18s need a parent or guardian's name.
- **Storage:** IndexedDB, a localStorage recovery copy, saved trips, JSON backup and restore.
- **QR check-in cards** and boarding-tag verification, by camera or pasted text.
- **Tablet-to-tablet sync** over WebRTC, set up by scanning two QR codes.
- **Print:** A4 manifest, plus 58 mm and 80 mm strips with a deck checklist and cut-off boarding tags.
- **Installable app** that opens with no connection after the first visit.

Checked on 12 December 2026 in desktop Chrome on Windows: 11 logic tests; layouts at 375, 768, 1024 and 1440 px; offline
reload; recovery after a crash; sync between two browser windows with all web requests blocked; sync in every
pairing of Chrome and Firefox; the scanner with a
simulated camera; PDF output of all three print formats; tag QR codes at 203 dpi.

## Status and decisions

Live at https://decksync.vercel.app, from `main` at https://github.com/Billyammm/decksync. The live site passed the same desktop
browser checks on 12 December 2026. **Not yet tried on real tablets, a real camera, two devices on a hotspot, Safari or a thermal printer.**

### Where things are

| Path | Responsibility |
|---|---|
| `src/types/manifest.ts` | All data types |
| `src/utils/manifest.ts` | Rules as pure functions: headcount, capacity, status blocks, merge, validation |
| `src/utils/qrWebRtc.ts` | QR text formats and the WebRTC sync |
| `src/storage/db.ts` | IndexedDB, recovery copy, backup files |
| `src/hooks/useTrip.ts` | The open trip: load, save, switch, receive |
| `src/data/` | Sample trip, blank trip, waiver wording |
| `src/components/` | Screens. `CoastGuardManifest` and `ThermalStrip` are the printed documents |
| `src/styles/index.css` | Colour, size and font tokens, shared button and field styles |
| `src/styles/print.css` | Page setup and both print layouts |

### Data

`Trip` holds `details` (vessel, crew, dive sites, clearances, pass fee), `divers[]` and `removed` (diver ID to removal time).
Each `Diver` has three independently timestamped parts: details (`updatedAt`), `waiver.updatedAt`, and `dives[diveSiteId].at`.

- IndexedDB `decksync`, store `trips`, keyed by trip ID: `{ id, savedAt, trip }`.
- localStorage `decksync.recovery`: the open trip without signature images. It is used only if newer than IndexedDB.
- Backup file: `{ app: "decksync", version: 1, exportedAt, trips }`. Importing merges and never overwrites.
- `Diver.kind` is `diver`, `intro` or `non-diver`. `Diver.supervisorId` is the `CrewMember.id` of a Dive Master or Instructor. It is
  optional, and shows as not assigned if that person leaves the crew list.
- QR text starts with `DS1` and a letter: `D` diver card, `O` offer, `A` answer, `T` boarding tag (IDs only).

Data from files, QR codes and other tablets must go through `parseTrip` or `parseDiver`. Add any new field there,
or it will be dropped on import and sync.

### Rules agreed

- **Roll call is per dive.** Nobody can go Out while still Out on another dive, without a signed waiver, or when the boat is over its limit.
- **Intro / DSD divers follow the same waiver and roll-call rules as everyone else.** A missing supervisor is shown but does not block them from going Out.
- **The capacity limit counts passengers only.** Crew are counted separately in total souls on board.
- **Sync keeps the newest edit.** Details, waiver and each dive are compared separately, so correcting a phone number on one
  tablet cannot undo a "Returned" on the other. A removed diver stays removed unless someone changed them later.
- **A different trip is never mixed in.** It opens, and the earlier one stays in Saved trips.
- **App updates wait** until DeckSync is fully closed, so a reload cannot interrupt a check-in.

### Technical choices

- WebRTC uses `iceServers: []` and waits for ICE gathering to complete, or 2 seconds, before making each QR.
- **SDP compaction** (`compactSdp` / `expandSdp` in `src/utils/qrWebRtc.ts`) runs before `lz-string`. It keeps only the lines a data
  channel needs, drops TCP candidates and optional candidate extras, removes the fingerprint's colons, and swaps fixed wording for
  single characters. In Chrome, a sync code went from about 830 to 380 characters, and the QR from 97 to 77 squares wide, with
  medium instead of low error correction. Firefox codes are about 485 characters.
- **If `SDP_PHRASES` changes, change the `DS1` prefix too.** Both tablets need the same list to read each other's codes.
- On-screen QRs have a white margin of 6 squares (the standard minimum is 4).
- `@page` cannot be scoped by a body class, and `80mm auto` is not valid CSS. The classes `print-mode-a4` and
  `print-mode-thermal` choose the layout, and `PrintDrawer` sets the strip's page size from its measured height.
- PDFs come from the browser's "Save as PDF", so there is no `jspdf`.
- `npm audit` reports 4 moderate issues in `vite-plugin-pwa`'s build tools. They are not in the shipped app. The suggested
  fix is a downgrade, so it was not applied.

## Next steps

**Before real use**

1. Open https://decksync.vercel.app once on each tablet while online, then add it to the home screen. Cameras and offline use require HTTPS.
2. Try it at the pier: camera scanning in sunlight, sync over a phone hotspot, wet-hand signing, iPad Safari.
3. Print on the actual 58 mm or 80 mm printer. It needs a system print driver. Some drivers limit page length, and a
   12-passenger strip is about 66 cm long.
4. Confirm the manifest layout and required fields with the local PCG station and the Mabini tourism office.
5. Have a lawyer review `src/data/waiver.ts`. The current wording is a draft.
6. Set the real diver pass fee under Trip. The sample's ₱200 is not an official rate.
7. Set a passcode on every tablet. Medical notes and signatures are stored unencrypted there and in backup files.

**Known limits**

- Both tablets must be on the same network to sync, with clocks roughly right. Some hotspots and guest Wi-Fi networks block devices from seeing each other.
- Start PSI is recorded once per diver, not per tank.
- To fill in a check-in card on their own phone, a diver needs DeckSync already opened there.

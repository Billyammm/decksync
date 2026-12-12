# DeckSync

An offline boat and dive manifest for dive shops, resorts and boat captains in Mabini / Anilao, Batangas.
It runs on a tablet at the pier and keeps working with no internet connection.

**Live demo:** https://decksync.vercel.app (opens on a sample trip with made-up people)

## What it does

- **Roll call for every dive.** Mark each person Pier, Out or Returned with one tap. Anyone still out from an earlier dive is flagged.
- **Check-in and waivers.** Record certification, emergency contact, medical notes, tanks and rental gear, then sign on screen.
  Nobody can be marked Out without a signed waiver.
- **Passenger limit.** New check-ins stop when the boat is full. Crew are counted separately.
- **QR check-in.** Fill in a diver's details on a phone, then scan the QR at the pier.
- **Tablet-to-tablet sync.** Two tablets on the same Wi-Fi or hotspot combine their manifests by scanning two QR codes. No internet or server is needed.
- **Printing.** An A4 passenger and crew manifest, or a 58 mm / 80 mm thermal checklist with boarding tags.
- **Backup.** Save every trip to a file and restore it on another device.

## Install on a tablet

1. Open the live demo link while online and wait a few seconds.
2. Add it to the home screen from the browser menu.
3. It now opens without a connection.

## Privacy

DeckSync has no accounts and no server database. Passenger details, medical notes and signatures stay on the device unless
you sync, print, export a backup or show a check-in QR. They are not encrypted, so use a device passcode and keep backup files private.

## Status

Working demo, tested in desktop Chrome, with sync also tested in Firefox. It has not yet been tested on real tablets, in Safari or with a thermal printer.
The waiver wording and manifest layout are drafts. They are not official Philippine Coast Guard or Mabini tourism forms, and
need review before use with real passengers.

## Development

Requires Node 24 or newer. Built with React, TypeScript, Vite and Tailwind CSS.

```
npm install
npm run dev       # local development
npm test          # logic tests
npm run build     # type check and production build
npm run preview   # serve the production build
```

See [HANDOFF.md](HANDOFF.md) for the architecture, data format, design decisions and next steps.

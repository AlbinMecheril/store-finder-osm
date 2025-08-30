# Store Finder (OpenStreetMap, Live Data)

This is a ready-to-run React + Vite + Leaflet app that **fetches real stores live from OpenStreetMap (via Overpass API)**
for the Wellingborough ↔ Northampton corridor. No API keys needed.

## How to run (Windows)
1. Install **Node.js LTS** from https://nodejs.org (if not already installed).
2. Download this ZIP and unzip it somewhere simple, e.g. `C:\Users\<you>\Documents\Store_Finder`.
3. Open **Command Prompt** and run:
   ```bat
   cd C:\Users\<you>\Documents\Store_Finder
   npm install
   npm run dev
   ```
4. Open the link shown in the terminal (usually http://localhost:5173).
5. Allow location in the browser for nearest-first sorting.

## Features
- Live fetch from OpenStreetMap Overpass API (no keys needed).
- Map view with markers + numbered nearest-first list.
- Navigate button (opens Google Maps directions).
- Check-In button (persists per user locally in your browser).
- Simple multi-user: change the **User** field at the top to track check-ins separately.

## Notes
- Overpass is a shared public service; if it rate-limits, just try Refresh Stores again in a minute.
- Check-ins are stored in your browser (localStorage). Upgrading to a shared database is easy later.

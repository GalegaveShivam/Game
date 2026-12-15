# Old Hyderabad — Open World Prototype (Phase 1)

A playable Three.js + TypeScript + Vite 3D open-world prototype inspired by **Old Hyderabad, India**, centered around **Charminar** with geographically accurate landmark placement.

## Geographical Layout
- **Charminar** (`0, 0`): Central intersection with 4 grand Qutb Shahi pointed arches, vaulted dome interior, 1889 clock dials, and 4 octagonal minarets.
- **Laad Bazaar (Choodi Bazaar)** (West): Vibrant bangle, pearl, and attar market street directly west of Charminar.
- **Chowmahalla Palace** (Far West): Asaf Jahi courtyard, Khilwat Mubarak hall, and Khilwat Clock Tower at the western end of Laad Bazaar.
- **Mecca Masjid** (South-West): Eastern granite portal, walkable courtyard (`sahn`), central ablution pool (`hauz`), 5-arched prayer hall (`liwan`), and twin minarets.
- **Gulzar Houz & Char Kaman** (North): Patthar Gatti road passing under Charminar Kaman to the octagonal fountain plaza.
- **Sardar Mahal Road & Nimrah Cafe** (East & South-East): Traditional Deccani shopfronts, Irani chai tables, and heritage buildings.

## Controls
- `W A S D` / Arrow Keys: Move / Drive & Steer
- `Mouse` (Click or Drag): Rotate camera
- `Scroll Wheel`: Zoom camera
- `Shift`: Sprint (on foot) / **Nitro Boost** (in vehicle)
- `Space`: Jump (on foot) / Handbrake (in vehicle)
- `Q` / `Left Click`: Punch / Swing Lathi / Fire Gun
- `1`–`4`: Switch Weapons (`Fists`, `Bamboo Lathi`, `9mm Pistol`, `Pump Shotgun`)
- `X`: Reload firearm
- `F`: Enter / Exit nearby Auto-Rickshaw, Sedan Car, Motorbike, TSRTC Bus, or Bicycle
- `G`: Start Auto-Rickshaw Fare or Hot Biryani Express delivery job
- `M`: Open **Hyd-Phone** (GPS Waypoints, Summon Auto/Bike, Clear Wanted, Weather, Time)
- `V`: Toggle Monsoon Rain & wet streets
- `Z`: Toggle First-Person / Third-Person Camera
- `T`: Cycle Time of Day (`Day` / `Sunset` / `Night`)
- `R`: Toggle Hyderabad Street Radio
- `H`: Honk horn / Ring bicycle bell
- `E`: Enter **Ammu-Nation**, inspect landmarks, climb Charminar upper balcony, or buy Chai / Biryani / Fruit
- `Esc` / `P`: Pause Menu (with Mouse Sensitivity slider)

## Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser.

For a production build check:
```bash
npm run build
```
@Hyd

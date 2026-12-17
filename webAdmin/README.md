# BeeSync Admin · India

React admin portal for BeeSync apiary operations.

## Start the apps

Terminal 1, backend:

```powershell
cd E:\BeeSync\backend
node src/server.js
```

Terminal 2, admin portal:

```powershell
cd E:\BeeSync\webAdmin
npm install
npm run dev
```

Open `http://localhost:5173`. The backend URL defaults to `http://localhost:4000` and can be changed in the portal sidebar.

## Apiary register

- Add a site with an Indian state/UT, district, village, PIN code, and GPS point.
- GPS points are checked against India latitude/longitude bounds.
- Edit site details or GeoJSON boundary from the same register.
- Remove an apiary from the active register when it has no hives. The backend archives it so inspection and movement history stays intact.
- A site with hives must have those hives moved first.

The map uses OpenStreetMap tiles and the saved GeoJSON for apiaries, Sentinel observations, drone survey footprints, and hive movements. The remaining pages show sync conflicts, harvest totals, and field audit flags from the BeeSync API.

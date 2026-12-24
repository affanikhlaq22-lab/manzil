# Manzil · منزل

An interactive map of Karachi with six animated Ajrak minibuses on three illustrative routes. Search by stop, inspect an arrival, or follow a vehicle.

## Run from GitHub

Use Node.js 24. Open a terminal in the cloned repository and run

```sh
npm ci
npm run build
npm start
```

After the first build, you can also open **Start-Manzil.cmd** on Windows. The launcher starts a loopback-only server and opens the map in your default browser. Keep the server window open during use. Use a browser with WebGL 2 and hardware acceleration available.

## Passenger demo

Select a painted bus or a stop directly on the map. Search for W-11, Numaish, Clifton or another stop in the three sample routes. Open a route to see its assigned vehicles and stop sequence. Select the bookmark to save a route in this browser. The layers button controls labels, stops and day mode. Choose Track bus to follow the vehicle. Drag the map to leave camera follow mode.

The location button asks the browser for your position and recenters within the Karachi demo area. The demo keeps your position in the current page. No passenger or driver accounts are provisioned.

## Data and scope

The passenger experience uses a local clock, six simulated vehicles and three illustrative routes. It has no live GPS connection. Times, service, stop names, stop placement, boarding directions and occupancy are examples for interaction testing. Do not rely on them for travel.

The local street and coastline extract is limited to central Karachi and its surroundings. It uses OpenFreeMap vector tiles through z12, enlarged for closer views. The map and fonts are bundled for local use. Street geometry is based on [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL, provided by [OpenFreeMap](https://openfreemap.org/) using the [OpenMapTiles](https://openmaptiles.org/) schema. Route GeoJSON uses driving paths from [OSRM](https://project-osrm.org/) over OpenStreetMap, with approximate waypoints. These paths do not establish official services. The supplied vector extract and derived route data are available in public/geo and src under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

## Development

Use Node 24 and run **npm ci** followed by **npm run dev**. Run **npm run build** to type-check and regenerate dist. Launch the production app with **npm start**. Run **npm test** after building with Microsoft Edge installed. The test launches a temporary local server and captures screenshots.

The supplied Windows package contained compiled JavaScript, static assets and a server. This version preserves the launcher and the compiled restricted workspaces at /crew, /organization and /admin. The rebuilt passenger entry lives in src/main.tsx. Map style and interaction are in src/style.ts and src/TransitMap.tsx. The original staff pages retain their original unconfigured access state.

The VehicleFeed interface in src/transit.ts supplies per-vehicle snapshots. A future Supabase adapter would need authenticated trip updates, marker creation and removal as trips change, GPS age checks and explicit live-state UI before any real-service rollout.


# Vehicles

[Workshop](../../../dev/vehicles.html), with every model side by side. `sheet.py` puts renders of all of them on one page.

The player cab and 21 traffic designs have three meshopt GLBs each. The cab has 76,066 / 6,516 / 1,888 triangles. Traffic peaks at 35,446 triangles for the second cab. The 66 models and the shared WebP surface mask total 12,819,972 bytes. The cab, the bus, both other taxis, the bicycles and the moped are generated here, and so are all lettering and masks. The other designs are adapted from models by others: [London traffic](adapt/README.md).

## Hookup

Construct `new CabView(city)` and `new TrafficView(city)` from `src/view/cab` and `src/view/traffic`. Await `load()`, update the camera before calling both `update(sim, alpha, frame)` methods, then render. Call `dispose()` when leaving the scene. Both views contribute to the same `CityView.setVehicleLights` list.

Use `cab.node(name)` after loading to look up a near-cab node. Coordinates are metres relative to the vehicle centre on the road, with +Y up and −Z forward. Left and right are from the driver's perspective.

| Nodes | Use |
| --- | --- |
| `DriverEye`, `SeatDriver`, `SeatL`, `SeatC`, `SeatR` | Right-hand camera and cushion anchors. The bench faces −Z. |
| `TipUpL`, `TipUpR` | Rear-facing folding seat hinges. Rotate +π/2 around X to deploy. |
| `DoorFL`, `DoorFR`, `DoorRL`, `DoorRR` | Hinge pivots. The sim's single `doorsOpen` value drives the left rear door. |
| `WheelFL`, `WheelFR`, `WheelRL`, `WheelRR` | Spin about X, front steer about Y. Two-wheelers use FL and RL. |
| `SteeringWheel`, `IndicatorStalk`, `WiperL`, `WiperR`, `SpeedNeedle`, `PowerNeedle`, `GearCursor` | Animated controls and instruments |
| `RearViewMirror`, `MeterScreen`, `PlateFront`, `PlateRear` | Call `cab.setMirror(cabin.texture)` and `cab.setFare(pence)`. Render the cabin before the main scene. |
| `RoofLight`, `BrakeHigh` | Orange availability sign and centre brake lamp |
| `Head`, `Tail`, `Brake`, `Reverse`, `IndicatorF`, `IndicatorR` | Append L or R for the cab lamp nodes. Emergency vehicles also have `SirenL` and `SirenR`. |
| `Rider` | Saddle anchor. Read `traffic.riderMatrix(vehicle.id)` after update for a visible two-wheeler's world transform. |
| `RouteFront`, `RouteRear` | Default bus lettering. The view displays `Vehicle.label` on live front and rear blinds. |

## Rebuild and inspect

From the repository root with npm dependencies installed, Python 3, NumPy and Pillow:

```sh
python3 -B tools/assets/vehicles/build.py
python3 -B tools/assets/vehicles/grain.py
/Applications/Blender.app/Contents/MacOS/Blender -b -t 4 -P tools/assets/vehicles/render.py -- cab-0 bus-0 ev-0
VIEWS='driver bench' /Applications/Blender.app/Contents/MacOS/Blender -b -t 4 -P tools/assets/vehicles/render.py -- cab-0
npm run check
```

Pass model names to `build.py` to rebuild a subset. The packer writes to `public/models/vehicles`. Raw review GLBs and Blender renders stay under `/tmp/bl-cars`. Use `SIZE`, `SAMPLES` and `VIEWS` to adjust the review renders.

Run `npm run dev -- --port 25184` and open `/dev/vehicles.html`. The hash keeps the screenshot script's appended slash out of the filename.

```sh
npm run shot -- --base 'http://127.0.0.1:25184/dev/vehicles.html#' --vehicle 100 --drive 1 --size 1320x820 --wait 2 --hud 0 --out /tmp/bl-cars/mixed.png
```

To remake the sheet, render each traffic model at level 0 from front and rear. Capture the workshop to `/tmp/bl-cars` at 1320×820 with `--hud 0` for `studio.png` (default), `wet.png` (rear, night and rain), `cockpit.png` (driver, drive and rain), `bench.png` (bench) and `doors.png` (door). Then run `python3 -B tools/assets/vehicles/sheet.py`.

## Checks and limits

Blender 5.3 review covered front, rear and side views of the first 19 designs, plus the driver and bench. Chrome on Apple M3 Pro rendered 100 moving vehicles at mixed detail in 58 draws and 484,898 triangles, with a 60 fps sample at 1320×820. This is a short workshop measurement without the city or crowds. The workshop uses its own lights and a flat floor.

The ordinary cars share body details, traffic glass uses opaque reflections and the bus interior uses seat silhouettes. The wiper mask approximates water clearing. Blue beacons respond to the siren flag. Sound and rider characters belong to the audio and people systems.

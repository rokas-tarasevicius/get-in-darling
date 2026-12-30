# Cab road test

Drive the first three checks on a real screen before adjusting the feel. The measurements below use the simulation clock at 60 Hz. They cannot tell us whether the camera, key travel and vibration feel right together.

1. Leave Old Compton Street at 20 mph, hug the left kerb beneath the awnings and turn back with the Savoy button. Watch the rear bumper as the street closes in.
2. At 30 mph, feed in a bend, release the steering and reverse the correction. Try the same thing at 20 mph on snow. Allow about twice the dry braking distance. The rear should settle without a second correction.
3. Drive the last tunnel with mirror up and headlights off. The camera follows the tail lights until either switch changes or the cab leaves the tunnel. Test a phone upright and on its side. Check a real pad for the delay between a short press and a hold.

## Handling

Run `node tools/run.mjs dev/drive/feel.ts` from the project root. These are stock cab measurements. Braking starts with the command and excludes human reaction time. Stopping distances average twelve starts at different positions so the tyres cross different patches. Key braking uses the actual keyboard ramp.

| Road | 0–20 mph (s) | Full stop from 20 (m) | Key stop from 20 (m) | Full stop from 30 (m) | Turn-in (s) | Peak roll (°) | Settle (s) | Savoy diameter (m) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Dry | 1.57 | 5.14 | 6.73 | 10.92 | 0.25 | 4.22 | 0.22 | 7.51 |
| Wet | 2.08 | 6.42 | 7.28 | 13.82 | 0.27 | 3.00 | 0.25 | 7.51 |
| November rain and leaves | 3.22 | 7.25 | 8.10 | 15.22 | 0.33 | 3.09 | 0.27 | 7.54 |
| Ice on wet road | 4.63 | 11.71 | 12.17 | 25.68 | 0.85 | 1.90 | 0.62 | 7.51 |
| Settled snow, 31 December | 4.02 | 9.58 | 10.02 | 21.00 | 0.32 | 1.90 | 0.57 | 7.51 |

Turn-in is the time to reach 90% of the yaw rate at one second, entering at 30 mph with 60% steering. Release after 1.2 seconds. Settling ends once yaw stays below 0.05 rad/s and roll below half a degree. These are single runs, so crossing an ice patch during the turn can change the result. The ice run sets `weather.ice = 1`. Normally the cab derives ice from wetness and temperature. A settled layer of snow masks it.

On dry road the cab reaches 60 mph in 8.57 seconds and runs out of power at 84 mph. The arcade targets in the cab tests are a response under a third of a second, 3–7° lean on hard lock and a 30 mph stop in 9.5–12 m. The dry cab meets those targets. Ice needs much more anticipation. These targets are design choices.

The London 25-foot circle is 7.62 m kerb to kerb. We measured the outside front tyre during a continuous Savoy turn with steering assistance off. A dry half turn took 1.97 seconds and snow took 2.82. [LEVC quotes 8.45 m between vertical planes for the TX](https://www.levc.com/new-models/tx-taxi-overview/). Our square collision box sweeps 9.13 m at its outer front corner in the dry. Allow for that extra width near walls. The assisted turn can shuffle to fit. We found no comparable published TX measurements for the steering step or brake test.

### Keyboard

A simulated driver starts within 40 cm and 0.1 rad of the centre of the left lane on a 6.4 m straight road. It looks six metres ahead every quarter second, taps the steering for 67–150 ms and uses the accelerator key to target 20 mph. A clip means any outside tyre edge reaches the pavement. Each trial runs eight seconds from rest, with a fixed seed for 100 trials per setting.

| Conditions | Distance (km) | Clips / 100 | Within 25 cm / 100 |
| --- | ---: | ---: | ---: |
| Dry | 6.42 | 0 | 8 |
| Dry, lane help | 6.44 | 0 | 7 |
| Snow | 5.33 | 0 | 8 |
| Snow, lane help | 5.36 | 0 | 8 |

This checks the key ramps and small corrections. Corners, late decisions and distraction from dialogue need a human drive.

## Controls and jump

| Action | Key | Pad, hold for 0.34 s | Touch |
| --- | --- | --- | --- |
| Flip mirror | U | Camera | Mirror |
| Headlights off or auto | O | Taxi light | Lights |
| Brass horn | Y | Horn | Brass |
| Jump | T | Boost | Jump |

Short pad presses retain their ordinary actions. Hold prompts follow the bound buttons. G enables 20 mph cruise with lane and braking help. Either pedal cancels. For one thumb, choose the one-handed layout in either orientation. Touch to go, slide sideways to steer, pull down to brake. The steering keys and touch controls can be used without holding another key.

Story sets `cabKit(world.cab).fittings` and `darkTunnel`. The cab emits `cabAction` on changes, including take-off and touchdown. The optional `passenger` marker takes priority over street hails. Leave it undefined to stop automatically at a hail when available for hire with braking help or cruise enabled. Set it to null to ignore hails. The crowd comes from traffic unless the story supplies `people`.

The red button releases the springs once per press. A blocked approach or landing leaves the cab on the road. On the flat at 9 m/s it was airborne for 0.88 s, with 6.51° of nose lift and 0.90 m under the lowest tyre at peak clearance. A test across Tower Bridge at about 12 m/s measured 1.01 m under the lowest tyre and touchdown about 11 m beyond the joint. The test follows the moving road surface. A changing crowd or an unexpected turn by another vehicle can defeat a prediction.

## Cameras

Run `node tools/run.mjs dev/drive/streets.ts` and repeat with `--film`. The sweep follows the left lane on the longest available stretch of each of 40 streets, including both underpasses, squares and bridges, at 8 m/s and 30 pictures per second. Every fifth run includes a following bus. Old Compton Street runs 60 cm nearer the kerb. With the updated bridge openings and parking each camera covered 21,327 frames. Neither put the lens in a wall or the bus. The cab stayed visible throughout in chase. The longest cinematic interruption was seven frames (0.23 s) at Euston Underpass and Tower Bridge.

The sweep checks geometry. Separate Chrome pictures covered the left awning on Old Compton Street, a jump over the Malet Street hump, the raised bridge, the Strand Underpass blackout and the return to the driving seat. The blackout hides the instruments but keeps the controls live and the story readable. Run `node dev/drive/tunnel.mjs` to check both lenses in real Chrome, including the HUD over the camera.

## Following and passing

Run `npm test -- tests/sim/drive-traffic.test.ts` for two brisk driving checks in the full cab. Each also runs after a zero-distance tow to exercise the local recovery manoeuvres.

- Approach a stationary car or follow one travelling at 8, 12 or 14 m/s until it stops abruptly. The main driver left 1.93 m bumper to bumper. Recovery left 2.04–2.24 m.
- Pass five parked cars while a van comes the other way on an 8 m street. The cab kept 39–43 cm between its side and the parked cars. Recovery kept 22–59 cm. Neither touched the van or the parked cars.

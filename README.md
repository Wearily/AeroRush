# Aero Rush

[Play Aero Rush on GitHub Pages](https://wearily.github.io/AeroRush/)

A Frutiger Aero arcade racer built with Three.js and original Blender models. There are 16 races across five circuits. The 2.31 km island circuit runs through Aqua Vista, Crystal City, Reef Passage, Bliss Valley and Orchid Park. Two optional routes extend over the water. The game starts in practice with two pace cars. All cars run in the same direction.

## Play

Run `npm start` with Python 3 installed and open http://localhost:3000. The game directory is a standalone static website. Use HTTPS or localhost for WebGPU. A browser with hardware-accelerated WebGL 2 can run the fallback. A lost WebGPU device reloads the game in WebGL 2 for the remainder of that tab's session, clearing the current drive.

- WASD or arrow keys steer, accelerate and brake. Hold brake at a stop for reverse.
- Steer and hold Space above 12 m/s to initiate a slide. Keep Space held as you change direction for up to 100 ms of leeway through neutral steering. Release Space and briefly countersteer to catch the rear, then straighten as grip returns. Shift boosts under throttle. The turbo meter glows lime as you drift and the percentage above the dial shows how much of the tank that slide has refilled.
- Draft behind a moving rival to gain speed and refill boost. Pull alongside as the slipstream bar fills. Side arrows turn orange when another car is very close.
- On a standard gamepad, use the left stick for steering and the right and left triggers for throttle and brake. With Xbox labels, A boosts, B drifts, X uses an item, Y recovers and Start pauses.
- Start on the right. Use the entire track to overtake. At the two Aqua Vista forks, steer left onto the longer lime route with boost pads. Follow the white line on the map for the main racing line. Lime marks the alternatives.
- Hold Q to look back from in front of the car. Release Q to return to the chase view. C toggles chase distance. R recovers the car on the right. The minimap rotates with the car’s heading. M opens the north-up map. Escape or P pauses. Weather options are in Pause.
- Sound starts on a key press or tap. Tap the speaker to toggle mute. Press N to skip, or open Pause → Aero Radio for track controls, repeat, music, engine and overall game sound levels, and local file import. Personal additions stay on this page and clear when you reload or switch worlds. In Garage, drag the background to inspect a car, choose a paint and press Drive.
- Select Race to choose a world, then an event or Free drive. Switching worlds loads a new page and keeps your car, paint and rival setting. Full circuits run for at least two laps. Sprints cover just the highlighted section. Quick races default to Expert. Tap Rivals to cycle through Relaxed, Sport, Expert and Ace.
- After the finish, the results stay fixed while the car drives on through five moving camera shots. Free drive returns manual control at the current position.

## Aqua Link multiplayer

1. Open Race, choose a world, then select Aqua Link. Tap any world or event to preview its scene and route. Press **Start** to open the lobby. Each world includes two extra multiplayer Grands Prix. The picker and lobby show total race distance in kilometres.
2. Select **Copy link** and send the same private link to up to five friends. Opening it loads the right world and joins the room automatically.
3. Set a driver name, choose a car and pick a paint in the lobby. Everyone sees your selections. Your browser remembers your last driver name. Clear the name field to forget it. Names appear above human rivals on the track. The host can then press **Start race**. AI drivers fill every open seat. A full room or a race in progress rejects new arrivals.
4. Keep the host tab open. If a guest leaves mid-race, an AI driver takes over that car. If the host leaves, the session ends. Each guest can select **Ready for rematch** as soon as they finish. The host can select **Start rematch** after crossing the line. Anyone who has not opted in sits out that round with an AI substitute and can select **Join next race** to return without another invite.
5. After finishing, the host can choose **Change course**. Browse events freely. Press **Start** to end the round for everyone and confirm the selected event. The same world keeps the current connections. A different world reloads and reconnects the group automatically. Wait for the returning drivers before pressing **Start race**. Use the new lobby link for late arrivals.

Aqua Link races include car-to-car contact, drafting, power-ups and each driver's car and paint. The clock continues while the menu is open. Each player's browser records their finish time. Cars continue on autopilot beyond the line and can no longer interfere with drivers still racing. Multiplayer results do not affect career progress.

The invite contains a random room key in the URL fragment. Anyone with the link can join an open seat. Only share it with people you trust, as direct connections can reveal IP addresses. PeerJS Cloud handles signaling for direct WebRTC connections. When a direct link takes too long, the guest also tries the [encrypted WebSocket relay](relay/README.md) on Vercel. The lobby shows the selected route and estimated latency. The host browser runs AI and distributes movement and race events. A dropped lobby connection automatically retries once. If the host still has the room open, **Retry invite** reconnects without reloading. Restrictive networks, relay capacity and service outages can still prevent connections.

## Frame timing

Add `?fps=1` to the page URL (or `&fps=1` after a world parameter) for a live frame counter. The overlay reports average frames per second and the longest frame interval over the last second of active play. A steady 60 FPS leaves about 16.7 ms per frame.

## Personal bests

Finish a race in any position to set a time. Each course, event and difficulty has its own best time in this browser. Quick races, Career and Aqua Link keep separate records. Aqua Link uses the host’s difficulty. The course selector shows the time to beat, and results compare your finish with the previous best to the hundredth of a second. Ties keep the existing record. Clearing site data removes saved records.

## Career

Open Race → Career. The tour has 15 levels in five chapters. Aqua Vista starts on Sport, the middle chapters use Expert and Aurora Sound uses Ace. Finish to unlock the next race. Each finish earns one star, a podium earns two and a win earns three. Replay levels to improve star ratings and times. The game keeps your best rating and fastest time separately in this browser. Quick races remain available regardless of career progress.

Unlock Lagoon Mint at 6 stars, Lotus Pink at 18, Polar Indigo at 32 and Solar Gold at 45. Select unlocked paints in Garage.

## Courses

| World | Length | Events |
| --- | --- | --- |
| Aqua Vista | 2.31 km | Vista Grand Prix, Reef Rush, Orchid Sprint, Island Loop |
| Cloudline Peaks | 2.95 km | Summit Circuit, Silver Ascent, Cloudbreak Downhill |
| Sunset Marina | 2.44 km | Twilight Grand Prix, Harbour Dash, Marina Loop |
| Lotus Lagoon | 2.50 km | Petal Sprint, Lily Circuit, Lagoon Cup |
| Aurora Sound | 3.23 km | Polar Run, Halo Circuit, Northern Lights GP |

## Power-ups

Purple dots on the chart mark pickup rows. Drive through a question mark to receive one random power-up. The nine powers have equal odds and consecutive pickups can repeat. Only the collected question mark disappears, then returns after 2.5 seconds. The host resolves contested pickups in multiplayer. Rivals use the same odds. Press E or tap its name to activate it. The countdown shows how long the effect lasts. The player can collect these in free drive and races.

| Pickup | Effect |
| --- | --- |
| Vista Rush | 2.4 seconds of extra acceleration |
| Bubble Shield | Blocks all three attacks, clears ongoing effects without restoring lost speed, deflects rivals and softens barrier impacts for 7 seconds |
| Leaf Grip | Increases cornering grip and braking for 6 seconds |
| Solar Cell | Refills nitro immediately and lets you boost without spending it for 3.5 seconds |
| Orchid Drift | Increases boost recharge during slides and reduces drift drag for 6 seconds |
| Sky Current | Reduces aerodynamic drag and extends the slipstream to 83 m for 5 seconds |
| Prism Lock | Disables nitro on the nearest rival up to 110 m ahead for 2.2 seconds. Their boost tank stays charged |
| Lagoon Wake | Slows pursuers within 42 m behind and 7 m to either side by 15% and stops them drafting for 2 seconds |
| Reef Pulse | Cuts nearby drivers’ speed by 35%, adds drag for 2.5 seconds, and restores 45% of a boost tank. Purple tags mark affected human rivals |

After a hit, drivers are immune to further attacks for 3 seconds (6 seconds for Reef Pulse).

## Build

Run `npm ci`, `npm run build` and `npm test`. The src directory contains the Three.js scene, TSL materials, gameplay, track and dynamics. The HUD and menus are styled in game/index.html. The tests exercise driving controls, route geometry, collisions, alternate routes and simulated races. They do not measure frame rate.

Run `npm run benchmark` for 15 reproducible two-lap Sport races across all five worlds. The scripted player uses digital steering and spends pickups immediately. The benchmark counts position changes between the player and individual rivals after they clear each other by 4.5 metres. Proximity uses distance along the course, including parallel routes.

Run `npm run icons` to rebuild the favicon, launcher icons and tile artwork. Set `CHROMIUM` to your browser executable if it differs from `/usr/bin/chromium`.

The original Blender models and generators are in studio. To regenerate the assets from the project root run these commands in order. The optional cloud texture baker requires NumPy, SciPy and Pillow. Prebuilt assets are included.

```sh
blender -b --factory-startup --python studio/foundry.py
blender -b --factory-startup --python studio/lod.py
blender -b --factory-startup --python studio/vista.py
blender -b --factory-startup --python studio/distance.py
python3 studio/cloud.py
npm run build
```

The arcade model uses integration steps no longer than 1/120 second. Steering changes the vehicle’s absolute heading in world space. Releasing the controls or crossing a fork never changes yaw. Tyre grip, speed, handbrake slip and barrier impacts affect the line you take. The chassis and chase camera respond separately to smoothed banking and elevation. At high speed the car can lift off crests and compress its suspension on landing. Rivals use the same driving physics, plan braking from upcoming bends, pass slower traffic and use pickups. Driving is confined to the circuit and its branches. The road uses a reduced-resolution planar reflection aligned with the local road surface, which can misalign on distant slopes. Garage selections last until reload.


## Music

The opening track in game/music/main.mp3 is the supplied recording. Sunstream and Tidal Glass are original stereo synth arrangements. Run `python3 studio/radio.py` with NumPy, SciPy and FFmpeg installed to regenerate the two arrangements. The browser streams one song at a time. Web Audio synthesizes the drivetrain, wind, tyre scrub, impacts and nearby opponents.

# Grand Prix — Pencil Racing

A 3D formula racing game that looks like a moving colored-pencil drawing on squared notebook paper. The whole game is one HTML file. It works offline and needs no installation.

![A red and yellow car at speed on the straight, drawn in colored pencil](docs/screenshot.jpg)

## Play

**[Play online](https://faizalam70806.github.io/grand-prix-pencil-racing/grand-prix.html)**, or download `grand-prix.html` and open it to play offline.

It runs in computer and phone browsers with WebGL2 (on a computer, keep hardware acceleration turned on). Press **Enter** or tap **START RACE** to begin.

- Three laps of a 3.85 km circuit against two AI rivals
- Easy, Medium and Hard
- Onboard, cockpit and chase cameras
- Adjusts its drawing resolution to keep the frame rate up

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake and reverse |
| A / D or ← / → | Steer |
| C | Change camera |
| T | Reset car to track |
| R | Restart race |
| Esc | Pause |
| M | Toggle sound |
| 1 / 2 / 3 | Select difficulty (in the menus) |
| Enter | Start race |

On a phone or tablet, on-screen controls appear: slide your left thumb to steer, and use your right thumb for gas and brake. The buttons at the top right reset the car, change the camera and pause. Hold the phone sideways for the best view.

## Build

`grand-prix.html` is generated from the files in `src/`. After editing them, rebuild with Node.js (no packages needed):

```bash
node src/build.js
```

| File | Contents |
| --- | --- |
| `src/core.js` | Circuit, car physics, AI drivers, race rules |
| `src/gfx.js` | Pencil shaders, textures, renderer, particles |
| `src/models.js` | Cars, track and scenery |
| `src/audio.js` | Synthesised sound |
| `src/ui.js` | Menus, HUD and results |
| `src/touch.js` | On-screen controls for phones and tablets |
| `src/main.js` | Input, cameras, effects, game loop |

## Third-party work

Three.js (MIT) and the Patrick Hand, Gochi Hand and Cabin Sketch fonts (SIL Open Font License 1.1) are included. Their licenses are in `licenses/`.

<div align="center">

# Shorelines

**A small, quiet 3D world you can walk through in your browser, and the way into Glen Ang's portfolio.**

[![Play now](https://img.shields.io/badge/PLAY_NOW-Shorelines-2ea44f?style=for-the-badge)](https://shoreline.glenang.workers.dev)

[Play](https://shoreline.glenang.workers.dev) · [Portfolio](https://glenang.com)

![The ruins at low water](public/share.jpg)

</div>

## About

You are a field researcher on a mangrove coast, with a camp, a camera and a dog. Beside the camp is a half-drowned town. Each place on the shore holds a tablet that opens one part of the portfolio.

| Place in the game | What it opens |
|---|---|
| The Hut | [XUNO, objects for the home](https://glenang.com/xuno) |
| Field Survey | [Photography](https://glenang.com/photography) |
| The Ruins | [Architecture](https://glenang.com/architecture) |
| Test Station | [Artworks](https://glenang.com/art) |
| Campfire | [About Glen](https://glenang.com/about) |

## Screenshots

| | |
|---|---|
| ![The dog at camp](public/log/dog.webp) | ![A heron among the mangroves](public/log/heron.webp) |
| ![The camp at night](public/log/lights.webp) | ![The stair down into the sea](public/log/stair.webp) |

## Features

- Walk, run, jump and crouch in first person
- Meet the animals, and pet the dog and cat
- Change the time of day and the tide
- Take photographs, read the field journals and collect achievements
- Play on a computer or a phone
- Every sound is made in code, so there are no audio files

## Controls

| Key | Action |
|---|---|
| WASD or arrows | Walk |
| Shift, Space | Run, jump |
| X | Crouch |
| Mouse | Look around (click once to hold, Esc to free) |
| E | Open, use or pet |
| C, M | Camera, map |
| L, T, U | Time of day, tide, sound |
| J | Achievements |
| R, H | Restart, hide the interface |

On a phone, use the joystick to walk, drag to look, and open Options for the rest.

## Built with

- [Three.js](https://threejs.org) for the 3D
- [Vite](https://vite.dev) for building
- [Blender](https://www.blender.org) and Python for the models
- [Cloudflare](https://www.cloudflare.com) for hosting

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
git clone https://github.com/xunzhe20/Shorelines-public.git
cd Shorelines-public
npm ci
npm run dev
```

Then open http://localhost:5184. `npm run build` writes the finished site to `dist/`.

## Project layout

| Folder | What it holds |
|---|---|
| `src/` | The game code |
| `public/` | Pictures and 3D files the game loads |

## Credits and rights

Concept, direction and design by **Glen Ang**.

© Glen Ang. The artwork, models, images and writing here may not be reused without permission.

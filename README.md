<div align="center">

# 📍 Co-Ordinate Geometry

**Play air traffic controller: guide each aircraft to its target and discover the coordinate plane on the way.**

[![Live demo](https://img.shields.io/badge/▶_Play-live_demo-00C7B7?style=for-the-badge)](https://co-ordinate-geometry.vercel.app)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![SVG](https://img.shields.io/badge/SVG-FFB13B?style=flat-square&logo=svg&logoColor=black)

<img src="assets/start%20screen.webp" width="100%" alt="Co-Ordinate Geometry title screen: an aircraft flying a dotted route across a coordinate grid laid over a blue ocean between two green islands">

</div>

## About

Co-Ordinate Geometry is a browser maths game for school learners meeting the
coordinate plane for the first time. The learner is the air traffic controller:
they move an aircraft across an ocean chart by choosing how far to go
horizontally and vertically. Only after they have flown it does the game put
names to what they did: x-axis, y-axis, origin, the order (x, y) and the four
quadrants.

## Highlights

- **Movement first, words second.** Eight flight missions come before any
  vocabulary, followed by a final check where the coordinate is given and the
  learner works out the route.
- **A plane that unfolds.** The chart starts as quadrant I only, opens out to
  all four quadrants, and widens for the final activity. Direction controls
  switch on only once there is airspace in that direction.
- **Help that grows with each attempt.** A first miss simply sends the
  aircraft back to try again; from the second miss, a hint on the chart shows
  the distance to fly, horizontal first and then vertical.
- **A guided lesson arc.** The learner taps where the axes meet, drags axis
  labels into place, builds the point (2, 3) one number at a time and taps
  points to find each quadrant's sign pattern.
- **Three short cinematics.** The aircraft's approach as the world appears
  around it, a briefing from Swifty the guide, and a runway landing into the
  first mission.
- **Voiced throughout.** Every line is spoken with the browser's speech
  synthesis and shown on screen, over recorded flight sounds and background
  music.
- **Runs on modest hardware.** A byte-weighted preloader fetches everything
  before START, a lite mode switches on automatically on slow devices, and
  `prefers-reduced-motion` is respected.

## How to play

1. Wait for the loading bar, then press **START**.
2. Watch Swifty's briefing and the aircraft land.
3. Use the arrow controls to set how many squares to fly **right, left, up**
   or **down**.
4. Press **GO** and watch the flight. Missed? Adjust and try again.
5. Follow the lesson: tap, drag and place labels when asked.
6. Land the final aircraft to reach **Mission complete**.

**Keyboard:** arrow keys add a step (hold Shift to remove one), Space flies,
R resets, M mutes, P toggles lite mode.

## Tech stack

- Plain HTML, CSS and JavaScript: no framework, no build step
- SVG for the coordinate grid, axes, target and flight path
- Web Speech API (SpeechSynthesis) for the voice-over
- Web Audio API for interface sounds, with Ogg/Opus recordings for flight and music
- WebP artwork on a fixed 1920×1080 stage scaled to any screen
- Lilita One, bundled locally as WOFF2

## Run locally

```bash
git clone https://github.com/aniketchauhan-star/Co-Ordinate-Geometry.git
cd Co-Ordinate-Geometry
npx serve .
```

Then open the printed local address. Any static server works, for example
`python3 -m http.server 8000`.

After changing anything in `assets/` or `sfx/`, refresh the preloader's size
table with `python3 tools/sizes.py --write`.

## Project structure

```
Co-Ordinate-Geometry/
├── index.html      # the 1920×1080 stage with every screen and layer
├── styles.css      # all visuals and animation
├── js/
│   ├── game.js     # state machine, flight animation, missions, keyboard
│   ├── grid.js     # SVG coordinate plane, target and flight path
│   ├── ui.js       # control dock, mission panel, drag-and-drop labels
│   ├── levels.js   # mission targets and grid stages
│   ├── lesson.js   # the discover and apply lesson arcs
│   ├── script.js   # every line the game shows or says
│   ├── intro.js, briefing.js, arrival.js   # the three cinematics
│   ├── audio.js, voice.js                  # sound, music, voice-over
│   └── preload.js  # byte-weighted asset preloader
├── assets/         # WebP artwork and the bundled font
├── sfx/            # flight sounds and background music (Ogg/Opus)
└── tools/sizes.py  # regenerates the preloader's size table
```

## Credits

- Design & development: **Aniket Chauhan**, UI/UX Designer & Developer
- Font: [Lilita One](https://scripts.sil.org/OFL) by Juan Pablo del Peral
  (Huerta Tipográfica), SIL Open Font License 1.1. See `assets/fonts/OFL.txt`

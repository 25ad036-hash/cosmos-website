# COSMOS

A cinematic 3D space website built with **Vite**, **vanilla JavaScript**, **Three.js**, and **GSAP**.

## Stage 1 Features

- **Deep Space Background (`#02030a`)**: Full-screen WebGL canvas with ~8,000 twinkling stars in white, pale blue, and pale yellow.
- **Mouse Parallax**: Smooth, damped camera movement responding to pointer motion across the 3D scene.
- **Glowing 4-Arm Spiral Galaxy**: ~60,000 shader-rendered particles forming four spiral arms, transitioning from a warm yellow-orange core (`#ff9e00`) to cyan-blue (`#4cc9f0`) and violet-purple (`#7b2ff7`) outer edges with slow celestial rotation.
- **Cinematic Hero & Navbar**:
  - Orbitron headings and Inter body typography via Google Fonts.
  - Glassmorphic navbar (`Home | Solar System | Galaxy | Deep Space | Facts | Quiz`).
  - Hero overlay with `"JOURNEY THROUGH THE COSMOS"`, subtitle, and glowing `"Begin the Journey"` CTA button animated with GSAP.
- **Mobile Optimization**: Automatically reduces star and galaxy particle counts and caps pixel ratio on mobile devices for smooth frame rates.

## Stage 2 Features

- **Interactive 3D Solar System (`#solar-system`)**:
  - Animated glowing Sun with custom GLSL solar plasma shader and volumetric corona halo.
  - 8 procedurally textured planets (Mercury through Neptune) orbiting at distinct speeds along faint orbit rings and rotating on their axes (including Saturn's concentric rings, Uranus's sideways axial tilt, and Earth's orbiting Moon).
  - Hovering a planet displays its floating name label; clicking a planet smoothly zooms and tracks it in 3D space.
  - Glassmorphism info panel (slides in from the right on desktop; bottom sheet on mobile) with planetary stats, `"Back to system"` control, and a live `"Weight on this planet"` calculator.
  - Reduced texture resolution, geometry segments, and star counts on mobile devices.

## Stage 3 Features

- **Milky Way Galaxy Section (`#galaxy`)**:
  - 80,000-particle (25,000 on mobile) 4-arm procedural spiral galaxy with a yellow-orange core fading to blue-purple edges, additive blending, and slow rotation.
  - GSAP `ScrollTrigger` flies the camera smoothly from outside the galaxy toward its spiral arms as you scroll in.
  - Glowing `"You are here"` Orion Arm marker tracking the arm in 3D space plus a glassmorphic Milky Way facts panel.
- **Astronauts Section (`#astronauts`)**:
  - Procedural 3D astronaut (spacesuit torso, helmet with reflective gold/blue visor, backpack, arms, legs) floating and rotating in zero gravity with pointer-driven tilt, a glowing background Earth, and a swaying tether line.
  - Scroll-triggered fade-in `"Astronaut Facts"` glass cards (Yuri Gagarin, Neil Armstrong & Buzz Aldrin, Valentina Tereshkova, Rakesh Sharma) and a `"Life in Space"` strip.
- **Continuous Smooth Scrolling**: Powered by **Lenis** synchronized with GSAP `ScrollTrigger` across Hero, Solar System, Galaxy, and Astronauts.

## Tech Stack

- [Vite](https://vite.dev/)
- [Three.js](https://threejs.org/)
- [GSAP](https://gsap.com/) + `ScrollTrigger`
- [Lenis](https://lenis.darkroom.engineering/)
- Vanilla JavaScript (ES Modules) & CSS3

## Setup & Running Locally

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- `npm`

### Installation

```bash
npm install
```

### Start Development Server

```bash
npm run dev
```

Open the local URL printed in the terminal (typically `http://localhost:5173`) in your browser.

### Production Build

```bash
npm run build
npm run preview
```

## Project Structure

```text
cosmos-website/
├── index.html                     # HTML shell, Google Fonts, navbar, and Stage 1–3 sections
├── package.json                   # Project scripts and dependencies
├── README.md                      # Setup and documentation
└── src/
    ├── main.js                    # Lenis + ScrollTrigger bootstrap, scenes, and UI events
    ├── style.css                  # Cinematic dark-space styling and responsive layout
    ├── data/
    │   └── planets.js             # Planet stats, gravity multipliers, and orbital parameters
    ├── scene/
    │   ├── SpaceScene.js          # Hero Three.js renderer, camera, parallax, and loop
    │   ├── SolarSystemScene.js    # Interactive 3D Solar System scene, raycasting, and tracking
    │   ├── GalaxySectionScene.js  # 80k-particle Milky Way fly-in & Orion Arm marker
    │   ├── AstronautScene.js      # Procedural 3D astronaut, reflective visor, Earth & tether
    │   ├── createStars.js         # Custom shader 3D twinkling starfield
    │   ├── createGalaxy.js        # Custom shader 4-arm spiral galaxy
    │   └── proceduralTextures.js  # Procedural Canvas textures for planets, Moon, and Saturn rings
    └── utils/
        └── device.js              # Mobile detection and quality/particle budget configuration
```

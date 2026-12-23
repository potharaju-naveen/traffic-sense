# Traffic Sense — Smart Traffic Signal Simulation Model

A browser-based **Smart Traffic Signal Simulation Model** built for demonstrating **automated density-based traffic signal control**, **AI-style per-direction vehicle detection & smart skip scheduling**, and **interactive 3D WebGL visualization** inside a dark-navy smart-city command center interface.

> **Note:** This is strictly a software simulation model. It does not integrate real CCTV feeds, YOLO, OpenCV, Arduino, or physical hardware (a separate informational **Hardware Guide** tab documents how to build a physical prototype).

---

## Key Features

- **Autonomous Vehicle Detection & Smart Skip Engine**
  - Detects and counts every vehicle per road (`car`, `motorcycle`, `bus`, `truck`) and ranks all four directions live (`#1` busiest → `#4` lightest).
  - Instead of blind `N → S → E → W` round-robin switching, **skips low-count directions** (e.g., skips South with 2 vehicles) and **clears the busiest roads first** (e.g., East/West with 8+ vehicles).
  - **Zero-Wait Empty-Road Switching:** As soon as the active green road clears out, switches immediately rather than sitting idle through `minGreenTime` or remaining countdown.
  - **Proactive High-Density Preemption & Dynamic Green Extension:** Cuts low-density green early to clear congestion spikes and extends green bursts (`+8s`) to flush heavy queues safely.
  - **One-Click `AI Demo (E/W Heavy)` Scenario:** Starts with `N: 2, S: 2, E: 9, W: 8` vehicles to demonstrate smart skipping instantly.

- **Interactive 3D Smart-City Visualization (Three.js / WebGL)**
  - Orbit 360°, zoom, pan, toggle **Auto Orbit**, or jump between **Isometric**, **Drone Top**, **Street Level**, and **East Approach** camera presets.
  - Floating **3D holographic approach signboards** displaying live detected vehicle counts, rank, and status (`CLEARING`, `HIGH QUEUE`, `SKIPPED`, `LOW WAIT`).
  - Toggleable **3D radar scanning laser beams** and **wireframe vehicle detection brackets**.
  - Overhead mast-arm traffic signal gantries with double-sided glowing Red/Yellow/Green LEDs, animated ground flow chevrons, skyline skyscrapers, streetlamps, trees, and dynamic density heat strips.

- **Realistic 2D Four-Way Intersection (60 FPS Canvas)**
  - Multi-lane North, South, East, and West roads with double-amber medians, lane markings, directional arrows, zebra crosswalks, glowing stop lines, induction-loop sensors, radar sweep beams, and detection brackets.
  - Collision-free car-following kinematics, stop-line braking, left-turn yield checks, headlights, glowing brake lights, and blinking turn signals.

- **Real Head-to-Head Analytics (Smart vs. Fixed-Time)**
  - Runs a **twin shadow Fixed-Time (30s) simulation** fed by the **exact same seeded vehicle arrival stream**.
  - Charts powered by **Recharts**: Average Waiting Time (Smart vs. Fixed), Vehicles Passed Over Time, Vehicle Count by Direction, Live Traffic Density by Direction, and Congestion Trends by Corridor.

- **Hardware Guide Tab (Informational Blueprint)**
  - Complete guide for building a physical prototype (Budget Sensor Build vs. AI Camera Build), filterable Bill of Materials with cost estimates, sample Arduino Mega 2560 pin mapping, software-to-hardware mapping, 6-step assembly roadmap, and safety notes.

---

## Tech Stack

- **React 18** + **Vite 6** (JavaScript)
- **Three.js** (3D WebGL visualization)
- **Tailwind CSS v4**
- **Framer Motion** (UI transitions)
- **Lucide React** (icons)
- **Recharts** (analytics charts)

---

## Local Installation & Running

### Prerequisites
- Node.js **v18+** (tested on v24.21.0)
- npm **v9+**

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
```

Then open the local URL printed by Vite (typically `http://localhost:5173`).

### Production Build

```bash
npm run build
npm run preview
```

---

## Project Structure

```text
├── index.html
├── package.json
├── vite.config.js
├── .gitignore
└── src/
    ├── main.jsx
    ├── index.css
    ├── App.jsx
    ├── simulation/
    │   ├── constants.js          # Road geometry, vehicle classes, scenarios, phase rules
    │   ├── vehicleGenerator.js   # Seeded arrival generator & bezier path sampling
    │   ├── vehiclePhysics.js     # Car-following, stop-line braking & conflict avoidance
    │   ├── queueAndDensity.js    # Detection counts, ranking, density % & tier classification
    │   ├── signalController.js   # Autonomous Smart Skip, empty-road switch & Fixed-time FSM
    │   ├── analyticsEngine.js    # Live KPIs, rolling time-series & shadow comparison
    │   └── simulationEngine.js   # Master clock orchestrating Smart & Fixed twin worlds
    └── components/
        ├── IntersectionCanvas.jsx # 60 FPS 2D canvas + radar beams & detection brackets
        ├── Intersection3DView.jsx # Three.js 3D city, gantries, holo badges & OrbitControls
        ├── TopStatsBar.jsx        # 6-card KPI summary strip
        ├── DirectionCards.jsx     # N/S/E/W rank, detected count, density & status cards
        ├── AnalyticsView.jsx      # Recharts analytics & Fixed vs Smart benchmark
        ├── AlgorithmView.jsx      # Priority matrix, preemption stats, sliders & decision log
        ├── ScenariosView.jsx      # Scenario presets, custom sliders & overlay toggles
        └── HardwareGuideView.jsx  # Informational BOM, pin map & physical build guide
```

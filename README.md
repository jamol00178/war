# SPACE WAR — Online Multiplayer 3D Space Combat Game

SPACE WAR is a browser-based, real-time 3D multiplayer space shooter built with React, TypeScript, Three.js (`@react-three/fiber`), Zustand, Tailwind CSS, Node.js, Express, Socket.IO, and MongoDB (with automatic local JSON persistence fallback if MongoDB is not running).

## Features

- **Real-Time 3D Space Arena**: Starfield, nebulae, asteroid obstacles, 3D starfighters with thrusters & spawn-protection shields, laser bolts, and explosion animations.
- **Authoritative Multiplayer (Socket.IO)**:
  - Create public or private rooms with unique 6-character Room IDs.
  - Join friends via Room ID or browse active rooms in the Lobby.
  - 2–8 players per room with live ready status, team selection, host transfer on disconnect, and session reconnection.
  - Server-authoritative 30Hz physics, laser hit detection, HP, scoring, respawns, and match timer.
- **Game Modes**:
  - **Free For All (FFA)** — Every pilot fights for themselves.
  - **Team Deathmatch (TDM)** — Alpha (Cyan) vs Beta (Rose) squadrons.
- **9 Frontend Pages**:
  1. Home Page
  2. Game Lobby
  3. Create Room
  4. Join Room
  5. Waiting Room
  6. 3D Game Arena + HUD + Radar
  7. Game Results
  8. Global Leaderboard
  9. Settings
- **Synthesized Web Audio**: Ambient space music, laser fire, explosions, UI clicks, victory & defeat fanfare, with mute and volume sliders.

## Project Structure

```
space-war/
  backend/          # Node.js + Express + TypeScript + Socket.IO + Mongoose
  frontend/         # React + Vite + TypeScript + Tailwind + Three.js (R3F) + Zustand
  README.md
```

## Local Setup & Running

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env   # Optional: configure PORT, CLIENT_ORIGIN, MONGODB_URI
npm run dev
```

The backend runs on `http://localhost:3001`.
- If MongoDB is running at `MONGODB_URI`, match results and leaderboard data are stored in MongoDB.
- If MongoDB is not available locally, the server automatically falls back to `backend/data/db.json`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in two or more browser tabs/windows to test multiplayer!

## Controls

- **W / S** or **Up / Down**: Forward / Reverse thrust
- **A / D**: Strafe Left / Right
- **E / C**: Ascend / Descend
- **Shift**: Afterburner Boost
- **Mouse** (click arena to lock pointer) or **Left / Right Arrows**: Aim / Turn
- **Space** or **Left Click**: Fire Laser Cannons
- **Esc**: Release mouse pointer lock
# war

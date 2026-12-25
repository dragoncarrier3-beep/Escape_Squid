# Third-party code and asset licenses

## Visual and audio assets

| Asset | Source | License |
|---|---|---|
| 3D environments, landmarks, runner, cyclist, bicycle, obstacles, collectibles | Built procedurally in code in this repository (Three.js primitives) | Project-owned |
| Logo (runner silhouette SVG), passport stamps, UI | Created in this repository | Project-owned |
| Music, ambience and sound effects | Synthesized at runtime with the Web Audio API (`apps/client/src/audio/useAudio.ts`) | Project-owned; no audio files |
| Fonts: Orbitron, Inter | Google Fonts (loaded at runtime) | SIL Open Font License 1.1 |
| MediaPipe Pose Landmarker Lite model (`pose_landmarker_lite.task`) | Google MediaPipe model storage, downloaded at build time | Apache License 2.0 |

No imported 3D models, textures, photographs or recorded audio are included. Landmark shapes are original,
simplified interpretations; they are not copied from commercial games or other protected assets.

### Asset requirements still open

- **Rigged, animated human characters (GLB/glTF)** for the runner, cyclist and crowd, with idle, warm-up, run,
  sprint, lane-change, jump, duck, stumble, recovery, victory and cycling clips. The procedural characters are
  placeholders. Source commissioned or properly licensed models; Mixamo's terms, for example, should be
  reviewed for this use.
- **Licensed or commissioned music** if the synthesized loop is to be replaced.
- **Brompton Experiences branding**: none is used. Any logo or trademark use requires their written approval.

## Runtime dependencies

| Package | Version | License |
|---|---|---|
| react, react-dom | 18.3.1 | MIT |
| three | 0.160.1 | MIT |
| @react-three/fiber | 8.18.0 | MIT |
| @react-three/drei | 9.122.0 | MIT |
| zustand | 4.5.7 | MIT |
| @mediapipe/tasks-vision (incl. bundled WASM runtime) | 0.10.35 | Apache-2.0 |
| socket.io-client | 4.8.4 | MIT |
| socket.io | 4.8.4 | MIT |
| express | 4.22.3 | MIT |
| cors | 2.8.6 | MIT |
| howler (declared, currently unused) | 2.2.4 | MIT |
| lucide-react (declared, currently unused) | 0.312.0 | ISC |

Development-only tooling: TypeScript (Apache-2.0), Vite (MIT), Vitest (MIT), Playwright (Apache-2.0), tsx (MIT),
concurrently (MIT). Versions are from the installed `node_modules`; run `npx license-checker --summary` for a full
transitive report before release.

## External links

The ride results card links to `https://www.bromptonexperiences.com/singapore-curated-rides/r0%3A-brompton-city-ride`
(primary) and `https://www.bromptonexperiences.com/singapore-rides` (fallback). Both were checked on 2026-12-23.
These are plain links: no referral codes, tracking parameters or player data are attached. The feature is
labeled as an integration concept; no partnership exists.

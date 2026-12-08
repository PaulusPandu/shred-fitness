# Project Rules: SHRED-Clone Fitness PWA

## Architecture & Constraints
- Zero-cost, offline-first PWA: Vite + React + TypeScript + Tailwind CSS + Dexie (IndexedDB).
- No paid external APIs, no cloud auth, no remote image hotlinking. All exercise JSON and WebP images are served locally from `/public/data/`.
- Service Worker (`vite-plugin-pwa`) must precache app shell and `exercises.json`, and use `CacheFirst` runtime caching for `/data/images/*.webp` (do NOT precache all 1,231 images on first load).
- Web Audio API oscillator beeps for rest timer countdowns (no external MP3s).

## Coding Standards
- Strict TypeScript (`noImplicitAny: true`). Keep business logic (workout generator, progressive overload math, exercise substitution) in pure unit-tested functions under `src/engine/`.
- Mobile-first responsive UI (max-width `480px` centered shell on desktop, full-bleed on mobile) with bottom tab bar: `Train`, `Programs`, `Progress`, `Profile`.

## Verification ("Done When")
Before finishing any task, run:
1. `npm run typecheck` (0 errors)
2. `npm run test` (Vitest unit tests for overload & generator engines pass)
3. `npm run build` (clean production bundle)
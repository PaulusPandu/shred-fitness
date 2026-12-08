# Setline

Install dependencies with `npm ci`. Run `npm run dev` for development. For the installable offline build, run `npm run build` followed by `npm run preview` and use the printed local URL. The initial visit must load successfully before offline use. On another device, serve the build over HTTPS so the service worker can register.

- RepDB’s free 708-exercise catalogue is stored at `public/data/exercises.json`, with English instructions, tips, and normalized gear metadata. Run `npm run import:repdb` to fetch the upstream dataset and 512 px flat WebP illustrations again. Moving exercises have start/peak frames. Holds with one upstream image use the same file for both player frames. Images cache on request and stay out of the initial service-worker precache. The visible in-app credit is required by RepDB’s free-tier license.
- Profiles, unfinished workouts, workout history and measurements live in IndexedDB. Profile backups include settings, completed workouts and measurements. Import merges by ID. Export before clearing browser data.
- The duration cap budgets planned work and rest. The player leaves session pacing to you.
- To use Coach, enable it in Profile and start Ollama with your chosen model installed on the same device as the browser. Allow the app's exact origin in `OLLAMA_ORIGINS` when needed. The app sends the question and selected track to the local server.

Run `npm run typecheck`, `npm run test` and `npm run build` to verify changes.

## Contributing

Read [AGENTS.md](AGENTS.md) before making changes. See [CONTRIBUTING.md](CONTRIBUTING.md) for the local setup and pull request workflow.

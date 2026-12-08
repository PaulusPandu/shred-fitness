# Contributing

Setline is an offline-first strength-training PWA. Keep workout records in local IndexedDB and exercise assets local; do not add cloud accounts, paid APIs, or remote image dependencies.

## Local setup

1. Install Node.js and npm.
2. Run `npm ci`.
3. Run `npm run dev` to work on the app.

Before opening a pull request, run:

```sh
npm run typecheck
npm run test
npm run build
```

Read `AGENTS.md` for project constraints. Put workout-generation, equipment-filtering, and progression logic in pure functions under `src/engine/` and cover it with unit tests. Keep user data local and preserve the RepDB attribution in the app.

Fork the repository, create a focused branch, and open a pull request with a short description of the behavior changed and the checks run. Do not commit `node_modules`, `dist`, local environment files, or browser screenshots.

# Engine: ship the runnable scene and shared clock

Agent: `engine` · Gate: foundation · Dependencies: none

Owned: `src/core/`, `src/main.ts`, `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`

Read [the production plan](https://github.com/ridermw/northstar/wiki/Production-Plan). Create a small TypeScript, Three.js and Vite project. Publish the module types, seed, quality presets and anchor table first so the five feature workers can connect. Keep rendering and simulation independent. Include a safe fallback scene, resize handling, clear load errors and disposal. Agree with the coordinator on the build and test steps for CI.

- [ ] Clean install, type check, test and production build succeed from a fresh checkout. Document commands in the handoff.
- [ ] Seek to a time twice, pause, resume and cross 360 s. Test stable poses and no double updates.
- [ ] Boot with zero feature modules and with one test module. Show a browser capture and console results. Report the contract revision to all workers.

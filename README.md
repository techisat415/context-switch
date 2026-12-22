# Context Switch

A three-person LARPATHON project for BrainOS, a browser game about completing tasks under competing demands in 180 seconds.

Use Node 26 and npm 11 (tested versions). Run `npm ci`, then `npm run dev`. Start a game and open an app to play. Finish at least four of six tasks and avoid full RAM or depleted energy. Restart draws a fresh lineup.

Run `npm run typecheck`, `npm test` and `npm run build` before merging.

No key is required. The AI event manager is a stub, so automatic notifications are unavailable. Session feedback uses local statistics. The variables in .env.example reserve server-only settings for a future provider adapter in api/. Changing them has no effect yet.

Read [ownership](AGENTS.md), [architecture](ARCHITECTURE.md) and [contracts](CONTRACTS.md) before starting a feature.

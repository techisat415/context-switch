# Context Switch

A three-person LARPATHON starter for BrainOS, a browser game about completing tasks under competing demands in 180 seconds.

Use Node 26 and npm 11 (tested versions). Run `npm ci`, then `npm run dev`. Click Start and Reset to check the Zustand connection. The placeholder has no gameplay or timer attached.

Run `npm run typecheck`, `npm test` and `npm run build` before merging.

No key is required. The AI client returns local fixtures. The variables in .env.example reserve server-only settings for a future provider adapter in api/. Changing them has no effect yet.

Read [ownership](AGENTS.md), [architecture](ARCHITECTURE.md) and [contracts](CONTRACTS.md) before starting a feature.

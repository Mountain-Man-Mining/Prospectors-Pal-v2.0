# Prospectors Pal: notes for future work

- Netlify site: Vite/React PWA in `src/`, one server function `netlify/functions/api.mts` → `server/`.
- The Anthropic API key exists only as the Netlify env var `ANTHROPIC_API_KEY`. Never read it in `vite.config.ts` or anywhere under `src/`.
- Per-user spend cap ($1.50/month default) lives in `server/handler.ts` + `server/config.ts`. Prices in config must match the model.
- Field-test logic and the mineral reference set are in `shared/` and are used by both app and server.
- Before committing: `npm test` and `npm run build` must pass.
- The pre-rebuild Gemini version is preserved on branch `v2-archive`.

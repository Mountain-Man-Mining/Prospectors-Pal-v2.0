# Prospectors Pal (v3)

Photo rock and mineral identification for Mountain Man Mining members. Works on
Android, iPhone and desktop browsers, installs to the home screen, and keeps
working with no signal (photos queue and identify when you're back in range).

## How it works

- **The app** (React, in `src/`) takes or picks a photo, shrinks it to a 1280 px
  JPEG (converting iPhone HEIC photos on browsers that can't read them), and
  sends it to the server. Finds are stored on the device in IndexedDB.
- **The server** (`netlify/functions/api.mts` → `server/`) holds your Anthropic
  API key, sends the photo to Claude, and meters what each user spends. The key
  never reaches the browser.
- **The field tests** (`shared/engine.ts`, `shared/minerals.ts`) run on the
  device. They pick the one test that separates the look-alikes, rule
  candidates out, and compute the confidence band from the evidence (photo
  match, photo quality, tests passed, look-alikes left). The model never
  grades its own confidence.

## Spending limits

| Limit | Default | Env variable |
|---|---|---|
| Per user (device) per calendar month (UTC) | **$1.50** | `USER_MONTHLY_LIMIT_USD` |
| Per network (IP address) per month | $15 | `IP_MONTHLY_LIMIT_USD` |
| Whole app per month | $100 | `GLOBAL_MONTHLY_LIMIT_USD` |
| New devices per network per day | 10 | `NEW_DEVICES_PER_IP_PER_DAY` |

Cost is computed from the token counts Anthropic returns for each call, at
Claude Sonnet 5.5 prices ($2 / $10 per million input/output tokens). A typical
scan costs about 1¢, so $1.50 is roughly 150 scans a month. Before each call
the server holds back the worst-case cost of a scan (2¢) and refunds the
difference afterward. That way a user can never go over the limit, even with
several requests at once. Failed calls are refunded.

Without accounts, "user" means a device/browser. The server signs each
device's token, so it can't be faked. Someone who clears their browser data
gets a new allowance, but the per-network and whole-app caps still bound
that. When paid subscriptions are added, tie the limit to the account
instead (in `server/handler.ts`, the `deviceId`).

Also set a monthly spend limit on the key itself in the Anthropic Console as
a final backstop.

## Deploy on Netlify

1. Push this folder to a GitHub repo and import it in Netlify (build command
   and publish folder come from `netlify.toml`).
2. In **Site configuration → Environment variables** add:
   - `ANTHROPIC_API_KEY`: your key
   - `TOKEN_SECRET`: a long random string, at least 32 characters
     (e.g. `openssl rand -base64 48`)
3. Deploy. Netlify Blobs (the usage counter storage) needs no setup.

## Local development

```
npm install
npm test          # 25 tests: spend cap, tokens, model-output checks, field-test logic
npx netlify dev   # app + functions on http://localhost:8888 (put keys in .env)
```

## Changing things

- **Model or prices:** `ANTHROPIC_MODEL`, `INPUT_PRICE_PER_MTOK`,
  `OUTPUT_PRICE_PER_MTOK`. Update the prices whenever you change the model,
  or the meter will be wrong.
- **Minerals:** add entries to `shared/minerals.ts`. The model is told to pick
  from this list, and the tests use its properties.
- **Icons:** replace the PNGs in `public/icons/` with the Mountain Man Mining
  logo (192, 512, maskable 512 with padding, 180 apple-touch, 32 favicon), or
  edit `scripts/make_icons.py`.

# Safar Express WhatsApp bot

A WhatsApp bot for **Safar Express**, a fictional city-to-city bus operator. Customers ask about trip timings, fares and seats, and reserve, change or cancel seats in chat. Google Sheets is the database, Gemini (with Groq as fallback) understands the messages, and branch staff get alerts on Telegram.

This is a learning and portfolio build. The full plan is in [`travel-bot-v1-plan.md`](travel-bot-v1-plan.md) and is built one phase at a time.

## Status

| Phase | What | State |
|---|---|---|
| 0 | Project setup: env validation, logger, retry, mutex, `/health` | done |
| 1 | External accounts and credentials (manual) | waiting on owner — see [docs/SETUP.md](docs/SETUP.md) |
| 2+ | Sheets, webhook, booking logic, LLM, reminders... | not started |

## Run it locally

Requires Node.js 22.9 or newer.

```bash
npm install
cp .env.example .env   # then fill in the values: docs/SETUP.md walks through every one
npm start              # or: npm run dev (restarts on file changes)
npm test
```

If any required variable is missing, the app refuses to start and lists the missing names (never the values).

Hosting for the demo is **$0**: the bot runs on your own machine and Meta reaches it through a free Cloudflare quick tunnel (`cloudflared tunnel --url http://localhost:3000`), set up in Phase 3. It runs as a **single instance** on purpose: the reservation lock is in-process, so two instances could double-book a seat.

## Rules the code follows

- No secrets in code or git. `.env` and service-account JSON files are git-ignored.
- Model names, the Graph API version and every limit come from env vars.
- Phone numbers are masked to the last 4 digits in logs; tokens and keys are redacted. Never log a full message body at `info` level: log its length, or a short preview at `debug`.
- Every external call goes through `withRetry` (`src/utils/retry.js`): timeout, exponential backoff with jitter, no retry on 4xx except 429.

## Layout

```
src/
  server.js          start-up, graceful shutdown, crash handling
  app.js             Express app and routes (no business logic)
  config/env.js      zod-validated environment
  utils/             logger, retry, mutex, phone
tests/               vitest
```

Further folders (`routes/`, `services/`, `jobs/`) arrive with the phases that need them.

## Data and privacy

The demo uses **fake data only**. Gemini's free tier may use submitted content to improve Google products, so real customer traffic requires billed Gemini and Groq usage. See section 1b of the plan.

# 📸 Screenshot API

A **heavy-compute** Railway template that runs a headless Chromium browser 24/7 to capture website screenshots. Perfect for **Railway Template Kickback** — the always-on Chromium process generates consistent usage, maximizing your 25% kickback.

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template/PLACEHOLDER?referralCode=nhwaani)

## Features

- **POST /api/screenshot** — capture a PNG screenshot of any URL
- **GET /api/screenshot/:id** — retrieve a captured screenshot
- **GET /health** — health check endpoint
- **API key authentication** via `ADMIN_TOKEN` header
- **Simple web UI** at `/` to try the API from your browser
- **Persistent storage** via Railway volume mounts
- **Bun + Hono** — fast runtime and lightweight HTTP framework
- **Playwright Chromium** — full browser rendering

## Prerequisites

- [Bun](https://bun.sh) ≥ 1.1
- Chromium (Playwright installs it automatically on deploy)

## Quick Start

```bash
git clone https://github.com/nhwaani/screenshot-api.git
cd screenshot-api

# Install dependencies
bun install

# Install Playwright Chromium (for local dev)
bunx playwright install chromium

# Configure
cp .env.example .env
# Edit .env — set ADMIN_TOKEN to a strong secret

# Run
bun run dev
```

## API Reference

### Authentication

All `/api/*` endpoints require a `Bearer` token in the `Authorization` header:

```
Authorization: Bearer <your ADMIN_TOKEN>
```

### `POST /api/screenshot`

Capture a screenshot of a URL.

**Request:**
```json
{ "url": "https://example.com" }
```

**Response (200):**
```json
{
  "id": "example.com_1700000000000",
  "url": "https://example.com",
  "filename": "example.com_1700000000000.png",
  "filepath": "/data/screenshots/example.com_1700000000000.png",
  "size": 123456
}
```

**Errors:**
- `400` — missing/invalid URL
- `401` — missing or wrong API token
- `500` — capture failure (timeout, unreachable URL, etc.)

### `GET /api/screenshot/:id`

Retrieve a captured screenshot as a PNG image. Use the `id` from the POST response (with or without `.png` extension).

### `GET /health`

Health check — returns server status, uptime, and configuration.

```json
{
  "status": "ok",
  "uptime": 123.45,
  "timestamp": "2026-12-10T12:00:00.000Z",
  "chromium": "bundled",
  "storage": "/data/screenshots"
}
```

## Environment Variables

| Variable          | Required | Default              | Description                               |
|-------------------|----------|----------------------|-------------------------------------------|
| `ADMIN_TOKEN`     | Yes      | —                    | API key for authenticated requests        |
| `PORT`            | No       | `8080`               | Server port                               |
| `SCREENSHOTS_DIR` | No       | `/data/screenshots`  | Screenshot storage directory (use Railway volume mount) |

## Railway Deployment

1. Click the **Deploy on Railway** button above (or create a new project from this repo).
2. Set `ADMIN_TOKEN` as a Railway environment variable (use a strong random secret).
3. Add a **Volume** named `screenshots` mounted at `/data/screenshots` for persistent storage.
4. Railway automatically installs Chromium via Playwright during the build phase.
5. The service stays **always-on** — Railway keeps the Chromium process warm, generating continuous compute usage.

### Build & Start Commands

Railway will auto-detect these from `package.json`:

- **Build:** `bun install && bunx playwright install chromium`
- **Start:** `bun run start`

## Local Development

```bash
# Install Playwright browsers (required once)
bunx playwright install chromium

# Start dev server with hot reload
bun run dev
```

## Why This Template Generates High Kickback

| Factor                | Impact                         |
|-----------------------|--------------------------------|
| Always-on process     | 24/7 CPU/memory consumption    |
| Chromium headless     | Heavy compute per screenshot   |
| No DB dependency      | Lower resource cost = better margin |
| PNG encoding          | CPU-intensive on each capture  |
| Railway Volume mount  | Persistent I/O                 |

## License

MIT

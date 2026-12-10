import { Hono } from "hono";
import { serve } from "bun";
import { env } from "bun";

import healthRoute from "./routes/health";
import screenshotRoute from "./routes/screenshot";

const app = new Hono();

// ── Auth middleware ───────────────────────────────────────────────────────────

const ADMIN_TOKEN = env.ADMIN_TOKEN || process.env.ADMIN_TOKEN;

app.use("/api/*", async (c, next) => {
  // Skip auth for health check
  if (c.req.path === "/api/screenshot" && c.req.method === "OPTIONS") {
    return next();
  }

  const authHeader = c.req.header("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!ADMIN_TOKEN) {
    return c.json({ error: "ADMIN_TOKEN not configured on server" }, 500);
  }

  if (token !== ADMIN_TOKEN) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  return next();
});

// ── Routes ───────────────────────────────────────────────────────────────────

app.route("/health", healthRoute);
app.route("/api/screenshot", screenshotRoute);

// ── Simple Web UI ────────────────────────────────────────────────────────────

const HTML_UI = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Screenshot API</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0d1117;
      color: #c9d1d9;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 2rem;
    }
    .card {
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 12px;
      padding: 2.5rem;
      max-width: 640px;
      width: 100%;
    }
    h1 {
      font-size: 1.8rem;
      margin-bottom: 0.5rem;
      color: #f0f6fc;
    }
    p.sub {
      color: #8b949e;
      margin-bottom: 1.5rem;
      font-size: 0.95rem;
    }
    label {
      display: block;
      font-size: 0.85rem;
      font-weight: 600;
      margin-bottom: 0.4rem;
      color: #c9d1d9;
    }
    input[type="text"], input[type="password"] {
      width: 100%;
      padding: 0.7rem 0.9rem;
      background: #0d1117;
      border: 1px solid #30363d;
      border-radius: 8px;
      color: #c9d1d9;
      font-size: 0.95rem;
      margin-bottom: 1rem;
      transition: border-color 0.2s;
    }
    input:focus {
      outline: none;
      border-color: #58a6ff;
    }
    button {
      width: 100%;
      padding: 0.75rem;
      background: #238636;
      border: none;
      border-radius: 8px;
      color: #fff;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
    }
    button:hover { background: #2ea043; }
    button:disabled {
      background: #21262d;
      color: #484f58;
      cursor: not-allowed;
    }
    .result {
      margin-top: 1.5rem;
      border-top: 1px solid #30363d;
      padding-top: 1.2rem;
      display: none;
    }
    .result img {
      max-width: 100%;
      border: 1px solid #30363d;
      border-radius: 8px;
    }
    .result a {
      color: #58a6ff;
      text-decoration: none;
    }
    .result a:hover { text-decoration: underline; }
    .error {
      color: #f85149;
      background: rgba(248,81,73,0.1);
      border: 1px solid #f85149;
      border-radius: 8px;
      padding: 0.75rem;
      margin-top: 1rem;
      display: none;
    }
    .info {
      color: #8b949e;
      font-size: 0.85rem;
      margin-top: 1rem;
      text-align: center;
    }
    .info code {
      background: #21262d;
      padding: 0.2rem 0.4rem;
      border-radius: 4px;
      font-size: 0.8rem;
    }
    .spinner {
      display: none;
      margin: 1rem auto;
      width: 32px;
      height: 32px;
      border: 3px solid #30363d;
      border-top-color: #58a6ff;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="card">
    <h1>📸 Screenshot API</h1>
    <p class="sub">Capture screenshots of any URL via Chromium</p>

    <form id="screenshotForm">
      <label for="url">URL</label>
      <input type="text" id="url" placeholder="https://example.com" required />

      <label for="token">Admin Token</label>
      <input type="password" id="token" placeholder="Your ADMIN_TOKEN" required />

      <button type="submit" id="captureBtn">Capture Screenshot</button>
    </form>

    <div class="spinner" id="spinner"></div>
    <div class="error" id="error"></div>
    <div class="result" id="result">
      <img id="preview" alt="Screenshot preview" />
      <p style="margin-top:0.5rem">
        <a id="downloadLink" download="screenshot.png">Download PNG</a>
      </p>
      <p class="info" id="meta"></p>
    </div>
  </div>

  <script>
    const form = document.getElementById('screenshotForm');
    const urlInput = document.getElementById('url');
    const tokenInput = document.getElementById('token');
    const btn = document.getElementById('captureBtn');
    const spinner = document.getElementById('spinner');
    const errorDiv = document.getElementById('error');
    const resultDiv = document.getElementById('result');
    const preview = document.getElementById('preview');
    const downloadLink = document.getElementById('downloadLink');
    const meta = document.getElementById('meta');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorDiv.style.display = 'none';
      resultDiv.style.display = 'none';
      spinner.style.display = 'block';
      btn.disabled = true;

      try {
        const res = await fetch('/api/screenshot', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + tokenInput.value.trim()
          },
          body: JSON.stringify({ url: urlInput.value.trim() })
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || data.detail || 'Request failed');
        }

        // Show preview
        preview.src = '/api/screenshot/' + data.id;
        downloadLink.href = '/api/screenshot/' + data.id;
        meta.textContent = 'URL: ' + data.url + ' | Size: ' + (data.size / 1024).toFixed(1) + ' KB';
        resultDiv.style.display = 'block';
      } catch (err) {
        errorDiv.textContent = 'Error: ' + err.message;
        errorDiv.style.display = 'block';
      } finally {
        spinner.style.display = 'none';
        btn.disabled = false;
      }
    });
  </script>
</body>
</html>`;

app.get("/", (c) => c.html(HTML_UI));

// ── Server ───────────────────────────────────────────────────────────────────

const PORT = parseInt(env.PORT || process.env.PORT || "8080", 10);

console.log(`[screenshot-api] Starting on port ${PORT}`);
console.log(`[screenshot-api] Chromium: ${process.env.CHROMIUM_PATH || "bundled"}`);
console.log(`[screenshot-api] Storage:  ${process.env.SCREENSHOTS_DIR || "/data/screenshots"}`);

export default {
  port: PORT,
  fetch: app.fetch,
};

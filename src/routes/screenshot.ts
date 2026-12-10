import { Hono } from "hono";
import { env } from "bun";
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";

const screenshot = new Hono();

/** Ensure the storage directory exists. */
function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

/** Generate a safe file-name from a URL. */
function urlToFilename(url: string): string {
  const sanitized = url
    .replace(/^https?:\/\//, "")
    .replace(/[^a-zA-Z0-9.-]/g, "_")
    .slice(0, 200);
  return `${sanitized}_${Date.now()}.png`;
}

// ── POST /api/screenshot ──────────────────────────────────────────────────────

screenshot.post("/", async (c) => {
  try {
    const { url } = await c.req.json<{ url?: string }>();

    if (!url || typeof url !== "string") {
      return c.json({ error: "Missing or invalid 'url' in request body" }, 400);
    }

    // Basic URL validation
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return c.json({ error: "Invalid URL" }, 400);
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return c.json({ error: "Only http/https URLs are supported" }, 400);
    }

    const dir = env.SCREENSHOTS_DIR || process.env.SCREENSHOTS_DIR || "/data/screenshots";
    ensureDir(dir);

    const filename = urlToFilename(url);
    const filepath = join(dir, filename);

    // Launch Chromium and capture screenshot
    const browser = await chromium.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--single-process",
      ],
    });

    try {
      const page = await browser.newPage({
        viewport: { width: 1920, height: 1080 },
      });

      await page.goto(url, { waitUntil: "networkidle", timeout: 30_000 });
      await page.screenshot({ path: filepath, type: "png", fullPage: false });
    } finally {
      await browser.close();
    }

    // Return the screenshot ID (filename without extension)
    const id = filename.replace(/\.png$/, "");

    return c.json({
      id,
      url,
      filename,
      filepath,
      size: existsSync(filepath) ? (await Bun.file(filepath).stat()).size : 0,
    });
  } catch (err) {
    console.error("Screenshot capture failed:", err);
    return c.json(
      { error: "Screenshot capture failed", detail: (err as Error).message },
      500,
    );
  }
});

// ── GET /api/screenshot/:id ───────────────────────────────────────────────────

screenshot.get("/:id", async (c) => {
  const id = c.req.param("id");
  const dir = env.SCREENSHOTS_DIR || process.env.SCREENSHOTS_DIR || "/data/screenshots";

  // Try with and without .png extension
  const candidates = [join(dir, id), join(dir, `${id}.png`)];
  let filepath = candidates.find((p) => existsSync(p));

  if (!filepath) {
    return c.json({ error: "Screenshot not found" }, 404);
  }

  const file = Bun.file(filepath);
  const buffer = await file.arrayBuffer();

  return c.newResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
});

export default screenshot;

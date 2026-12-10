import { Hono } from "hono";
import { env } from "bun";

const health = new Hono();

health.get("/", (c) => {
  const chromiumPath = env.CHROMIUM_PATH || process.env.CHROMIUM_PATH || "bundled";
  return c.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    chromium: chromiumPath,
    storage: env.SCREENSHOTS_DIR || process.env.SCREENSHOTS_DIR || "/data/screenshots",
  });
});

export default health;

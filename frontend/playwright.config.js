import { defineConfig } from "@playwright/test";

// A temporary database (test_amigo) that is created and destroyed around the run.
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:8011",
    channel: "chrome",
    locale: "es-PE",
    timezoneId: "America/Lima",
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "npm run --silent build && ../.venv/bin/python ../manage.py testserver --noinput --addrport 127.0.0.1:8011 e2e/empty.json",
    url: "http://127.0.0.1:8011/api/session",
    env: { DJANGO_MEDIA_ROOT: `/private/tmp/amigo-e2e-${Date.now()}` },
    gracefulShutdown: { signal: "SIGINT", timeout: 5000 },
    reuseExistingServer: false,
  },
});

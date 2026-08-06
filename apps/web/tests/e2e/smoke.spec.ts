import { test, expect } from "@playwright/test";

// Public, unauthenticated pages — safe and deterministic (no data writes).
test.describe("public pages", () => {
  test("login page renders the sign-in form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText(/sign in to faithflow/i)).toBeVisible();
    await expect(page.getByLabel(/email/i).first()).toBeVisible();
    await expect(page.getByLabel(/password/i).first()).toBeVisible();
  });

  test("signup page renders", async ({ page }) => {
    await page.goto("/signup");
    await expect(
      page.getByRole("button", { name: /create account/i }).first(),
    ).toBeVisible();
  });

  test("public church mini-site loads", async ({ page }) => {
    await page.goto("/c/grace-fellowship-olongapo");
    await expect(page.getByText(/Grace Fellowship/i).first()).toBeVisible();
  });

  test("public give page loads", async ({ page }) => {
    await page.goto("/c/grace-fellowship-olongapo/give");
    await expect(page.getByText(/give/i).first()).toBeVisible();
  });

  test("public sermons page loads", async ({ page }) => {
    await page.goto("/c/grace-fellowship-olongapo/sermons");
    await expect(page.getByText(/sermon/i).first()).toBeVisible();
  });

  test("invalid invite link shows the expired message", async ({ page }) => {
    await page.goto("/join/not-a-real-token");
    await expect(page.getByText(/invalid|expired|used/i)).toBeVisible();
  });

  test("protected route redirects unauthenticated users to login", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});

// Authenticated read-only smoke against the demo church. Credentials are
// the public demo login (already in the repo); overridable via env. These
// tests navigate and assert only — they never create or modify data.
test.describe("authenticated smoke (demo church)", () => {
  const email = process.env.E2E_EMAIL ?? "demo@faithflow.ph";
  const password = process.env.E2E_PASSWORD ?? "faithflow-demo-1234";

  test("sign in, land on the dashboard, and open key pages", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).first().fill(email);
    await page.getByLabel(/password/i).first().fill(password);
    await page.getByRole("button", { name: /^sign in$/i }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await expect(page.getByText(/weekend attendance/i)).toBeVisible();

    await page.goto("/people");
    await expect(
      page.getByRole("heading", { name: /people/i }).first(),
    ).toBeVisible();

    await page.goto("/giving");
    await expect(
      page.getByRole("heading", { name: /giving/i }).first(),
    ).toBeVisible();

    // app-wide search returns to a results page
    await page.goto("/search?q=a");
    await expect(page).toHaveURL(/\/search/);
  });
});

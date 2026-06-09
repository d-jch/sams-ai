import { expect, test } from "@playwright/test";
import { LoginPage } from "../../pages/LoginPage.ts";

test.describe("Logout", () => {
  test.beforeEach(async ({ page }) => {
    // Log in as admin first
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(
      Deno.env.get("TEST_ADMIN_USER") ?? "admin",
      Deno.env.get("TEST_ADMIN_PASS") ?? "Admin123!",
    );
    await page.waitForURL(/\/(samples|portal)/);
  });

  test("logout clears session and redirects to login", async ({ page }) => {
    await page.goto("/logout");
    await page.waitForURL(/\/login/);
    await expect(page).toHaveURL(/\/login/);
  });

  test("accessing protected route after logout redirects to login", async ({ page }) => {
    await page.goto("/logout");
    await page.waitForURL(/\/login/);
    await page.goto("/samples");
    await expect(page).toHaveURL(/\/login/);
  });
});

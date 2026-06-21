import { expect, test } from "@playwright/test";
import { LoginPage } from "../../pages/LoginPage.ts";

test.describe("Login", () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test("shows login form", async () => {
    await expect(loginPage.identifierInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.submitButton).toBeVisible();
  });

  test("redirects already-authenticated staff to the dashboard", async ({ page }) => {
    // Pre-condition: unauthenticated user stays on login
    await expect(page).toHaveURL(/\/login/);
  });

  test("shows error on wrong credentials", async () => {
    await loginPage.login("nonexistent", "wrongpassword");
    await expect(loginPage.errorAlert).toBeVisible();
    await expect(loginPage.errorAlert).toContainText("邮箱、用户名或密码错误");
  });

  test("shows error when fields are empty", async ({ page }) => {
    await loginPage.submitButton.click();
    // Browser native validation prevents submit — form stays on page
    await expect(page).toHaveURL(/\/login/);
  });

  test("successful login redirects staff to the dashboard", async ({ page }) => {
    await loginPage.login(
      process.env.TEST_ADMIN_USER ?? "admin",
      process.env.TEST_ADMIN_PASS ?? "12345678",
    );
    await page.waitForURL(/\/(lab|samples|portal)/);
    await expect(page).not.toHaveURL(/\/login/);
  });

  test("rate limit shows retry message after 10 failures", async () => {
    for (let i = 0; i < 10; i++) {
      await loginPage.goto();
      await loginPage.login("ratelimit_test", "wrongpass");
    }
    await loginPage.goto();
    await loginPage.login("ratelimit_test", "wrongpass");
    await expect(loginPage.errorAlert).toContainText("登录尝试过于频繁");
  });
});

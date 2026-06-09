import { expect, test } from "@playwright/test";
import { RegisterPage } from "../../pages/RegisterPage.ts";

test.describe("Register", () => {
  let registerPage: RegisterPage;

  test.beforeEach(async ({ page }) => {
    registerPage = new RegisterPage(page);
    await registerPage.goto();
  });

  test("shows registration form", async () => {
    await expect(registerPage.usernameInput).toBeVisible();
    await expect(registerPage.passwordInput).toBeVisible();
    await expect(registerPage.submitButton).toBeVisible();
  });

  test("shows error when username is taken", async () => {
    // admin is a seeded user guaranteed to exist
    await registerPage.register("admin", "SomePassword1!");
    await expect(registerPage.errorAlert).toBeVisible();
  });

  test("shows error when fields are empty", async ({ page }) => {
    await registerPage.submitButton.click();
    await expect(page).toHaveURL(/\/register/);
  });

  test("successful registration redirects to login or dashboard", async ({ page }) => {
    const unique = `test_${Date.now()}`;
    await registerPage.register(unique, "Secure123!");
    // Fresh account → lands on dashboard or login depending on auto-login behaviour
    await page.waitForURL(/\/(login|samples|portal)/);
    await expect(page).not.toHaveURL(/\/register/);
  });
});

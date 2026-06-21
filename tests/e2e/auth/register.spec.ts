import { expect, test } from "@playwright/test";
import { RegisterPage } from "../../pages/RegisterPage.ts";

test.describe("Register", () => {
  let registerPage: RegisterPage;

  test.beforeEach(async ({ page }) => {
    registerPage = new RegisterPage(page);
    await registerPage.goto();
  });

  test("shows registration form", async () => {
    await expect(registerPage.page.locator('input[name="username"]'))
      .toHaveCount(
        0,
      );
    await expect(registerPage.displayNameInput).toBeVisible();
    await expect(registerPage.contactPhoneInput).toHaveAttribute(
      "required",
      "",
    );
    await expect(registerPage.passwordInput).toBeVisible();
    await expect(registerPage.submitButton).toBeVisible();
  });

  test("checks password confirmation immediately", async () => {
    await registerPage.passwordInput.fill("Secure123!");
    await registerPage.passwordConfirmInput.fill("Different123!");
    await expect(registerPage.passwordMatchMessage).toContainText(
      "两次密码不一致",
    );
    await expect(registerPage.submitButton).toBeDisabled();

    await registerPage.passwordConfirmInput.fill("Secure123!");
    await expect(registerPage.passwordMatchMessage).toContainText(
      "两次密码一致",
    );
    await expect(registerPage.submitButton).toBeEnabled();
  });

  test("preserves non-sensitive fields when email is taken", async () => {
    const email = `duplicate_${Date.now()}@test.example.com`;
    await registerPage.register(email, "SomePassword1!");
    await registerPage.goto();

    await registerPage.emailInput.fill(email);
    await registerPage.passwordInput.fill("SomePassword1!");
    await registerPage.passwordConfirmInput.fill("SomePassword1!");
    await registerPage.displayNameInput.fill("张三");
    await registerPage.companyNameInput.fill("示例公司");
    await registerPage.contactPhoneInput.fill("13800138000");
    await registerPage.submitButton.click();

    await expect(registerPage.errorAlert).toBeVisible();
    await expect(registerPage.errorAlert).toContainText("邮箱已被注册");
    await expect(registerPage.emailInput).toHaveValue(email);
    await expect(registerPage.displayNameInput).toHaveValue("张三");
    await expect(registerPage.companyNameInput).toHaveValue("示例公司");
    await expect(registerPage.contactPhoneInput).toHaveValue("13800138000");
    await expect(registerPage.passwordInput).toHaveValue("");
    await expect(registerPage.passwordConfirmInput).toHaveValue("");
  });

  test("shows error when fields are empty", async ({ page }) => {
    await registerPage.submitButton.click();
    await expect(page).toHaveURL(/\/register/);
  });

  test("successful registration redirects to login or dashboard", async ({ page }) => {
    const unique = `test_${Date.now()}`;
    await registerPage.register(`${unique}@test.example.com`, "Secure123!");
    // Fresh account → lands on dashboard or login depending on auto-login behaviour
    await page.waitForURL(/\/(lab|login|samples|portal)/);
    await expect(page).not.toHaveURL(/\/register/);
  });
});

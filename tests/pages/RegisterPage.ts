import { Locator, Page } from "@playwright/test";

export class RegisterPage {
  readonly page: Page;
  readonly usernameInput: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly passwordConfirmInput: Locator;
  readonly displayNameInput: Locator;
  readonly companyNameInput: Locator;
  readonly submitButton: Locator;
  readonly errorAlert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.usernameInput = page.locator('input[name="username"]');
    this.emailInput = page.locator('input[name="email"]');
    this.passwordInput = page.locator('input[name="password"]');
    this.passwordConfirmInput = page.locator('input[name="passwordConfirm"]');
    this.displayNameInput = page.locator('input[name="displayName"]');
    this.companyNameInput = page.locator('input[name="companyName"]');
    this.submitButton = page.locator('button[type="submit"]');
    this.errorAlert = page.locator(".sams-alert-error");
  }

  async goto() {
    await this.page.goto("/register");
    await this.page.waitForLoadState("networkidle");
  }

  async register(username: string, password: string) {
    await this.usernameInput.fill(username);
    await this.emailInput.fill(`${username}@test.example.com`);
    await this.passwordInput.fill(password);
    await this.passwordConfirmInput.fill(password);
    await this.displayNameInput.fill("Test User");
    await this.companyNameInput.fill("Test Company");
    await Promise.all([
      this.page.waitForNavigation({ waitUntil: "load" }),
      this.submitButton.click(),
    ]);
  }
}

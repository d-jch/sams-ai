import { Locator, Page } from "@playwright/test";

export class RegisterPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly passwordConfirmInput: Locator;
  readonly displayNameInput: Locator;
  readonly companyNameInput: Locator;
  readonly contactPhoneInput: Locator;
  readonly passwordMatchMessage: Locator;
  readonly submitButton: Locator;
  readonly errorAlert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.locator('input[name="email"]');
    this.passwordInput = page.locator('input[name="password"]');
    this.passwordConfirmInput = page.locator('input[name="passwordConfirm"]');
    this.displayNameInput = page.locator('input[name="displayName"]');
    this.companyNameInput = page.locator('input[name="companyName"]');
    this.contactPhoneInput = page.locator('input[name="contactPhone"]');
    this.passwordMatchMessage = page.getByTestId("password-match-message");
    this.submitButton = page.locator('button[type="submit"]');
    this.errorAlert = page.locator(".alert.alert-error");
  }

  async goto() {
    await this.page.goto("/register");
    await this.page.waitForLoadState("networkidle");
  }

  async register(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.passwordConfirmInput.fill(password);
    await this.displayNameInput.fill("Test User");
    await this.companyNameInput.fill("Test Company");
    await this.contactPhoneInput.fill("13800138000");
    await Promise.all([
      this.page.waitForURL("**/*", { waitUntil: "load" }),
      this.submitButton.click(),
    ]);
  }
}

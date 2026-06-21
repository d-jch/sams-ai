/**
 * E2E test: Staff barcode receiving flow.
 *
 * Logs in as admin, navigates to the receive page, enters a barcode,
 * verifies sample details appear, and confirms receipt.
 */
import { expect, test } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage.ts";

const ADMIN_USER = process.env.TEST_ADMIN_USER ?? "admin";
const ADMIN_PASS = process.env.TEST_ADMIN_PASS ?? "12345678";

// Unique barcode per test run to avoid collisions
const BARCODE = `E2E-${Date.now()}`;

test.describe("Barcode receiving", () => {
  test("staff can scan barcode and receive a sample", async ({ page }) => {
    // Step 1: Login as admin
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(ADMIN_USER, ADMIN_PASS);
    await page.waitForURL(/\/(lab|samples|portal)/);

    // Step 2: Create a test sample via API (using browser session cookies)
    const createResult = await page.evaluate(async (barcode) => {
      const res = await fetch("/api/v1/samples", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sampleName: `E2E Receive ${barcode}`,
          barcode,
          barcodeType: "CODE128",
          sampleTypeId: 1,
        }),
      });
      return { ok: res.ok, status: res.status, data: await res.json() };
    }, BARCODE);

    // Skip if sample creation fails (e.g., missing sample:create permission)
    if (!createResult.ok) {
      test.skip(
        true,
        `Could not create sample (status ${createResult.status}); skipping barcode receive E2E`,
      );
      return;
    }

    const sampleId = createResult.data?.data?.id;
    expect(sampleId).toBeTruthy();

    // Step 3: Navigate to receive page
    await page.goto("/samples/receive");
    await page.waitForLoadState("networkidle");

    // Step 4: Enter barcode and search
    const barcodeInput = page.locator('input[placeholder*="SAM-"]');
    await expect(barcodeInput).toBeVisible();
    await barcodeInput.fill(BARCODE);
    await barcodeInput.press("Enter");

    // Step 5: Verify sample details appear
    await expect(page.getByText(BARCODE)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("待接收样本")).toBeVisible();

    // Step 6: Confirm receive
    const receiveButton = page.getByRole("button", { name: /确认接收/ });
    await expect(receiveButton).toBeVisible();
    await receiveButton.click();

    // Step 7: Verify sample appears in received list
    await expect(page.getByText("本次已接收")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("received")).toBeVisible();
  });

  test("barcode input shows error for unknown barcode", async ({ page }) => {
    // Login
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(ADMIN_USER, ADMIN_PASS);
    await page.waitForURL(/\/(lab|samples|portal)/);

    // Navigate to receive page
    await page.goto("/samples/receive");
    await page.waitForLoadState("networkidle");

    // Enter unknown barcode
    const barcodeInput = page.locator('input[placeholder*="SAM-"]');
    await expect(barcodeInput).toBeVisible();
    await barcodeInput.fill("NONEXISTENT-999");
    await barcodeInput.press("Enter");

    // Verify error message appears
    await expect(page.locator(".alert.alert-error")).toBeVisible({
      timeout: 10000,
    });
  });
});

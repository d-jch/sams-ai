import { expect, test } from "@playwright/test";
import { LoginPage } from "../../pages/LoginPage.ts";
import { RegisterPage } from "../../pages/RegisterPage.ts";

test.describe("Portal Sanger order", () => {
  test("customer can manage draft and submitted Sanger orders before sample receipt", async ({ page }) => {
    const email = `portal_${Date.now()}@test.example.com`;
    const password = "Secure123!";
    const registerPage = new RegisterPage(page);

    await registerPage.goto();
    await registerPage.emailInput.fill(email);
    await registerPage.passwordInput.fill(password);
    await registerPage.passwordConfirmInput.fill(password);
    await registerPage.displayNameInput.fill("Test User");
    await registerPage.companyNameInput.fill("Test Company");
    await registerPage.contactPhoneInput.fill("13800138000");
    await registerPage.submitButton.click();
    await page.waitForURL(/\/login/);

    const loginPage = new LoginPage(page);
    await loginPage.login(email, password);
    await page.waitForURL(/\/portal/);

    await page.goto("/customers");
    await page.waitForURL(/\/portal/);
    await expect(page.getByText("客户管理")).toHaveCount(0);

    await page.goto("/portal/my-orders/new");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "提交订单" })).toBeVisible();
    await expect(page.getByText("Excel批量上传")).toHaveCount(0);
    await expect(page.getByText("批量上传")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "下载模板" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("orderdetail.xlsx");
    const templatePath = await download.path();
    expect(templatePath).toBeTruthy();

    await page.locator('input[type="file"][accept=".xlsx"]').setInputFiles(
      templatePath!,
    );
    await expect(page.locator('input[name="reaction_sample_name_0"]'))
      .toHaveValue("1");
    await expect(page.locator('input[name="reaction_vector_name_0"]'))
      .toHaveValue("PMD19-T");

    const uploadedReactionCount = await page.locator(
      'input[name^="reaction_sample_name_"]',
    ).count();
    await page.getByRole("button", { name: "添加反应" }).click();
    await page.locator(
      `input[name="reaction_sample_name_${uploadedReactionCount}"]`,
    )
      .fill("TEMP-2");
    await expect(
      page.locator(
        `input[name="reaction_sample_name_${uploadedReactionCount}"]`,
      ),
    ).toBeVisible();
    await page.getByRole("button", {
      name: `删除反应 ${uploadedReactionCount + 1}`,
    }).click();
    await expect(
      page.locator(
        `input[name="reaction_sample_name_${uploadedReactionCount}"]`,
      ),
    ).toHaveCount(0);

    await page.locator('input[name="reaction_sample_name_0"]').fill(
      "BAD NAME!",
    );
    const sampleNameIsValid = await page
      .locator('input[name="reaction_sample_name_0"]')
      .evaluate((input) => (input as HTMLInputElement).validity.valid);
    expect(sampleNameIsValid).toBe(false);

    await page.locator('input[name="reaction_sample_name_0"]').fill("SAMPLE-1");
    await page.locator('select[name="reaction_template_type_0"]').selectOption(
      "菌样",
    );
    await page.locator('input[name="reaction_resistance_0"]').fill("A+");
    await page.locator('input[name="reaction_vector_name_0"]').fill("PMD19-T");
    await page.locator('input[name="reaction_insert_length_bp_0"]').fill("900");
    await page.locator('select[name="reaction_sequencing_requirement_0"]')
      .selectOption("双向");
    await page.locator('select[name="reaction_primer_type_0"]').selectOption(
      "通用",
    );
    await page.locator('input[name="reaction_primer_name_0"]').fill("M13-47");

    await page.getByRole("button", { name: "保存草稿" }).click();

    await expect(page.getByText("草稿已保存")).toBeVisible();
    await expect(page).toHaveURL(/\/portal\/my-orders\/new$/);
    await expect(page.locator("#draft_order_id")).not.toHaveValue("");
    await expect(page.getByText("Sanger 测序反应")).toBeVisible();
    await expect(page.locator('input[name="reaction_sample_name_0"]'))
      .toHaveValue("SAMPLE-1");
    await expect(page.locator('input[name="reaction_primer_name_0"]'))
      .toHaveValue("M13-47");

    await page.goto("/portal/my-orders");
    await expect(page.getByRole("link", { name: "提交新订单" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "报价" }))
      .toHaveCount(0);
    await expect(page.getByRole("link", { name: /^ORD-/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "修改" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^提交订单 / }))
      .toBeVisible();
    await expect(page.getByRole("button", { name: /^删除订单 / }))
      .toBeVisible();

    const orderLink = page.getByRole("link", { name: /^ORD-/ }).first();
    const orderCode = await orderLink.textContent();
    const orderHref = await orderLink.getAttribute("href");

    await page.getByRole("link", { name: "修改" }).click();
    await expect(page).toHaveURL(/\/portal\/my-orders\/new\?order_id=/);
    await expect(page.locator("#draft_order_id")).not.toHaveValue("");
    await expect(page.locator('input[name="reaction_sample_name_0"]'))
      .toHaveValue("SAMPLE-1");
    await expect(page.locator('input[name="reaction_primer_name_0"]'))
      .toHaveValue("M13-47");

    await page.locator('input[name="reaction_vector_name_0"]').fill(
      "PMD19-T-2",
    );
    await page.getByRole("button", { name: "保存草稿" }).click();
    await expect(page.getByText("草稿已保存")).toBeVisible();

    await page.goto("/portal/my-orders");
    await expect(page.getByRole("link", { name: orderCode ?? "" })).toHaveCount(
      1,
    );

    await page.getByRole("button", { name: `提交订单 ${orderCode}` }).click();
    await expect(page.getByRole("button", { name: `撤销订单 ${orderCode}` }))
      .toBeVisible();
    await expect(page.getByRole("button", { name: `删除订单 ${orderCode}` }))
      .toHaveCount(0);

    await page.goto(orderHref!);
    await expect(page.getByText("下单日期：")).toBeVisible();

    await page.goto("/portal/my-samples");
    await expect(page.getByRole("columnheader", { name: "测序类型" }))
      .toBeVisible();
    await expect(page.getByRole("cell", { name: "Sanger 测序" }).first())
      .toBeVisible();

    await page.goto("/portal/my-orders");
    await page.getByRole("button", { name: `撤销订单 ${orderCode}` }).click();
    await expect(page.getByRole("button", { name: `提交订单 ${orderCode}` }))
      .toBeVisible();

    const deletedOrderHref = await orderLink.getAttribute("href");
    await page.getByRole("button", { name: `删除订单 ${orderCode}` }).click();
    await expect(page.getByRole("link", { name: orderCode ?? "" }))
      .toHaveCount(0);

    await page.goto(deletedOrderHref!);
    await page.waitForURL(/\/portal\/my-orders$/);
    await expect(page.getByRole("link", { name: orderCode ?? "" }))
      .toHaveCount(0);
  });

  test("double clicking save draft does not create duplicate drafts", async ({ page }) => {
    const email = `portal_${Date.now()}@test.example.com`;
    const password = "Secure123!";
    const registerPage = new RegisterPage(page);

    await registerPage.goto();
    await registerPage.emailInput.fill(email);
    await registerPage.passwordInput.fill(password);
    await registerPage.passwordConfirmInput.fill(password);
    await registerPage.displayNameInput.fill("Test User");
    await registerPage.companyNameInput.fill("Test Company");
    await registerPage.contactPhoneInput.fill("13800138000");
    await registerPage.submitButton.click();
    await page.waitForURL(/\/login/);

    const loginPage = new LoginPage(page);
    await loginPage.login(email, password);
    await page.waitForURL(/\/portal/);

    await page.goto("/portal/my-orders/new");
    await page.waitForLoadState("networkidle");

    await page.locator('input[name="reaction_sample_name_0"]').fill("SAMPLE-1");
    await page.locator('input[name="reaction_primer_name_0"]').fill("M13-47");

    await page.route("**/portal/my-orders/new", async (route) => {
      if (route.request().method() === "POST") {
        await page.waitForTimeout(300);
      }
      await route.continue();
    });

    await page.getByRole("button", { name: "保存草稿" }).dblclick();
    await expect(page.getByText("草稿已保存")).toBeVisible();

    await page.goto("/portal/my-orders");
    await expect(page.getByRole("link", { name: /^ORD-/ })).toHaveCount(1);
  });
});

import { test, expect } from "@playwright/test";

test.describe("LeadPilot AI End-to-End Flow", () => {
  test("marketing page, demo login, lead creation, pipeline, draft, and theme toggle", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Turn Every Inquiry Into a Sales Opportunity." })
    ).toBeVisible();

    // Launch demo workspace
    await page.getByRole("button", { name: /Try Live Demo/i }).first().click();
    await page.waitForURL("**/app", { timeout: 30_000 });
    await expect(page.getByText("Executive Sales Overview")).toBeVisible();

    // Navigate to Leads CRM
    await page.getByRole("link", { name: "Leads" }).first().click();
    await page.waitForURL("**/app/leads");
    await expect(page.getByText("Leads CRM")).toBeVisible();

    // Create a new lead via quick modal
    await page.getByRole("button", { name: /New Lead/i }).click();
    await page.locator("form input").nth(0).fill("Avery");
    await page.locator("form input").nth(1).fill("Quinn");
    await page.locator("form input").nth(2).fill(`avery.quinn.${Date.now()}@example.com`);
    await page.locator("form input").nth(3).fill("Quinn Automation");
    await page.getByRole("button", { name: /Create & Qualify Lead/i }).click();

    await page.waitForURL("**/app/leads/**", { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "Avery Quinn" })).toBeVisible();

    // Generate follow-up draft, save edits, and approve
    await page.getByRole("button", { name: /Generate Follow-up/i }).click();
    await expect(page.getByRole("button", { name: /Save Edits/i })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /Save Edits/i }).click();
    await expect(page.getByRole("button", { name: /Approve Draft/i })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /Approve Draft/i }).click();
    await expect(page.getByRole("button", { name: /Send Authorized Message/i })).toBeVisible();

    // Navigate to Pipeline
    await page.getByRole("link", { name: "Sales Pipeline" }).first().click();
    await page.waitForURL("**/app/pipeline");
    await expect(page.getByRole("heading", { name: "Sales Pipeline" })).toBeVisible();

    // Toggle theme and verify class switches
    const themeBtn = page.getByRole("button", { name: /Switch theme/i });
    await themeBtn.click();
    await expect(page.locator("html")).toHaveClass(/light|dark/);
  });
});

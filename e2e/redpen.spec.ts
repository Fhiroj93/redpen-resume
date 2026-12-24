import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const openSample = async (page: Page) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try a sample résumé" }).click();
  await expect(page.locator(".status h1")).toHaveText(/\d+ notes/);
};

test("a sample goes from marks to a finished file", async ({ page }) => {
  await openSample(page);
  const notes = page.locator(".note-hand");
  await page.getByRole("button", { name: "Show every mark now" }).click();
  // Take the first note that offers a new line, and use it.
  const before = await notes.count();
  for (let index = 0; index < before; index++) {
    await notes.nth(index).click();
    const choice = page.locator(".slip-choices button:not(:disabled)").first();
    if (await choice.isVisible()) {
      const result = await choice.locator("span").last().textContent();
      await choice.click();
      await expect(page.locator(".page")).toContainText(result ?? "");
      break;
    }
    await page.keyboard.press("Escape");
  }
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

  await page.getByRole("button", { name: /^Clean/ }).click();
  await expect(page.locator(".download h1")).toHaveText(/1 page|2 pages/);
  for (const [button, start] of [["Download the PDF", "%PDF"], ["Word file", "PK"]] as const) {
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
    const bytes = await readFile(await download.path());
    expect(bytes.subarray(0, start.length).toString("latin1")).toBe(start);
    expect(bytes.length).toBeGreaterThan(5000);
  }
});

test("pasted text is read, marked and can be typed in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Paste the text" }).click();
  await page.getByLabel("Paste your résumé").fill("Asha Verma\nasha.verma@example.com | +91 98765 43210 | Pune\n\nExperience\nTester, Kaveri Software\nJan 2023 - Present\n- Responsible for testing the payment page\n- Wrote 40 test cases in Selenium\n\nEducation\nB.Sc. Computer Science, Pune University, 2022\n\nSkills\nSelenium, Java, SQL");
  await page.getByRole("button", { name: "Mark it up" }).click();
  await expect(page.locator(".line[data-role=name]")).toHaveText("Asha Verma");
  const line = page.locator(".line", { hasText: "Responsible for testing" });
  await expect(line).toBeVisible();
  await line.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" of a shop");
  await expect(page.locator(".line", { hasText: "the payment page of a shop" })).toBeVisible();
});

test("the lamp changes the theme and the choice stays", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  const before = await html.getAttribute("data-theme");
  await page.getByRole("button", { name: /Switch to the/ }).click();
  await expect(html).not.toHaveAttribute("data-theme", before ?? "");
  const after = await html.getAttribute("data-theme");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", after ?? "");
});

test("no accessibility problems in both themes", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const theme of ["light", "dark"]) {
    await page.goto("/");
    if ((await page.locator("html").getAttribute("data-theme")) !== theme) await page.getByRole("button", { name: /Switch to the/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const problems = async () => (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => `${theme} ${page.url()} ${id}: ${nodes.slice(0, 2).map((node) => node.target.join(" ")).join(", ")}`);
    expect(await problems()).toEqual([]);
    await page.getByRole("button", { name: "Try a sample résumé" }).click();
    await expect(page.locator(".status h1")).toHaveText(/\d+ notes/);
    expect(await problems()).toEqual([]);
    await page.goto("/privacy");
    expect(await problems()).toEqual([]);
  }
});

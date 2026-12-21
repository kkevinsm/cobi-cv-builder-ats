import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import mammoth from "mammoth";

async function download(page: Page, name: "Unduh PDF" | "Unduh DOCX") {
  const btn = page.getByRole("button", { name });
  await expect(btn).toBeEnabled({ timeout: 60_000 });
  const [dl] = await Promise.all([page.waitForEvent("download"), btn.click()]);
  const file = test.info().outputPath(dl.suggestedFilename());
  await dl.saveAs(file);
  return { file, bytes: readFileSync(file), name: dl.suggestedFilename() };
}

async function pickFont(page: Page, label: string) {
  await page.getByRole("button", { name: /^Font CV:/ }).click();
  await page.getByRole("option", { name: label }).click();
}

async function fillBasics(page: Page) {
  await page.locator("#cv-fullname").fill("Rina Wulandari");
  await page.locator("#cv-email").fill("rina@example.com");
  await page.getByRole("textbox", { name: "Paragraf" }).first().fill("Engineer yang suka membangun aplikasi web.");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Unduh PDF" })).toBeVisible();
});

test("pengunjung baru mulai dari CV kosong dan tanpa data pribadi", async ({ page }) => {
  await expect(page.locator("#cv-fullname")).toHaveValue("");
  await expect(page.locator("#cv-email")).toHaveValue("");
  await expect(page.getByRole("textbox", { name: "Paragraf" }).first()).toHaveText("");
  await expect(page.locator("body")).not.toContainText(/kevin|safrisal|wakelabs/i);
});

test("tombol Tebal/Miring/Garis bawah memformat teks tanpa tanda ** di layar", async ({ page }) => {
  const field = page.getByRole("textbox", { name: "Paragraf" }).first();
  await field.fill("Halo dunia");
  await field.click();
  await expect(page.getByRole("toolbar", { name: "Format teks" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+A");
  await page.getByRole("button", { name: /^Tebal/ }).click();
  await page.getByRole("button", { name: /^Miring/ }).click();
  await page.getByRole("button", { name: /^Garis bawah/ }).click();
  await expect(field.locator("b i u, b u i, i b u, i u b, u b i, u i b").first()).toHaveText("Halo dunia");
  await expect(field).toHaveText("Halo dunia");
  await expect(page.getByRole("button", { name: /^Tebal/ })).toHaveAttribute("aria-pressed", "true");

  const docx = await download(page, "Unduh DOCX");
  const html = (await mammoth.convertToHtml({ path: docx.file })).value;
  expect(html).toMatch(/<strong>.*<em>.*Halo dunia|<em>.*<strong>.*Halo dunia/);

  // matikan Tebal: tersisa miring + garis bawah
  await field.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.getByRole("button", { name: /^Tebal/ }).click();
  await expect(page.getByRole("button", { name: /^Tebal/ })).toHaveAttribute("aria-pressed", "false");
  await expect(field.locator("b")).toHaveCount(0);
});

test("tema gelap dan undo/redo lewat tombol", async ({ page }) => {
  await page.getByRole("button", { name: "Aktifkan mode gelap" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  const name = page.locator("#cv-fullname");
  const before = await name.inputValue();
  await name.fill("Nama Uji E2E");
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect(name).toHaveValue(before);
  await page.getByRole("button", { name: "Ulangi" }).click();
  await expect(name).toHaveValue("Nama Uji E2E");
});

test("unduh PDF dan DOCX berisi teks yang bisa diekstrak", async ({ page }) => {
  await fillBasics(page);
  await pickFont(page, "Arial (Arimo)");
  const pdf = await download(page, "Unduh PDF");
  expect(pdf.bytes.subarray(0, 4).toString()).toBe("%PDF");
  expect(pdf.bytes.byteLength).toBeLessThan(150 * 1024);
  const docx = await download(page, "Unduh DOCX");
  expect((await mammoth.extractRawText({ path: docx.file })).value).toContain("Rina Wulandari");
});

test("Calibri asli tersemat di PDF tanpa unggah apa pun", async ({ page }) => {
  await fillBasics(page);
  await pickFont(page, "Calibri");
  const pdf = await download(page, "Unduh PDF");
  const raw = pdf.bytes.toString("latin1");
  expect(raw).toMatch(/BaseFont ?\/[A-Z]{6}\+Calibri/);
  expect(raw).not.toMatch(/Carlito|Arimo/);
  expect(pdf.bytes.byteLength).toBeLessThan(150 * 1024);
});

test("impor ulang PDF hasil unduhan", async ({ page }) => {
  await fillBasics(page);
  await pickFont(page, "Arial (Arimo)");
  const pdf = await download(page, "Unduh PDF");
  await page.getByRole("button", { name: "Impor CV" }).click();
  await page.getByLabel("Pilih file CV").setInputFiles(pdf.file);
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByText(/Hasil Susunan \(\d+ section\)/)).toBeVisible({ timeout: 60_000 });
  await expect(dlg.getByRole("button", { name: "Buat CV dari hasil ini" })).toBeEnabled();
});

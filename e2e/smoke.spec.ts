import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import mammoth from "mammoth";

// Calibri tidak ikut repo (lisensi): tes memakai salinan milik mesin ini bila ada (Word untuk Mac).
const CALIBRI_DIR = process.env.CALIBRI_DIR ?? "/Applications/Microsoft Word.app/Contents/Resources/DFonts";
const calibriFiles = ["Calibri.ttf", "Calibrib.ttf", "Calibrii.ttf", "Calibriz.ttf"].map((f) => path.join(CALIBRI_DIR, f));
const hasCalibri = calibriFiles.every(existsSync);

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

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Unduh PDF" })).toBeVisible();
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
  await page.locator("#cv-fullname").fill("Nama Uji E2E");
  await pickFont(page, "Arial (Arimo)");
  const pdf = await download(page, "Unduh PDF");
  expect(pdf.bytes.subarray(0, 4).toString()).toBe("%PDF");
  expect(pdf.bytes.byteLength).toBeLessThan(150 * 1024);
  const docx = await download(page, "Unduh DOCX");
  expect((await mammoth.extractRawText({ path: docx.file })).value).toContain("Nama Uji E2E");
});

test("Calibri: pemberitahuan, muat dari file perangkat, tersemat di PDF", async ({ page }) => {
  test.skip(!hasCalibri, "Calibri tidak ada di mesin ini");
  await pickFont(page, "Calibri");
  await expect(page.getByText("Calibri belum dimuat di peramban ini")).toBeVisible();
  await page.getByLabel("Berkas font Calibri").setInputFiles(calibriFiles);
  await expect(page.getByText("Calibri belum dimuat di peramban ini")).toBeHidden();

  const pdf = await download(page, "Unduh PDF");
  const raw = pdf.bytes.toString("latin1");
  expect(raw).toMatch(/BaseFont ?\/[A-Z]{6}\+Calibri/);
  expect(raw).not.toMatch(/Carlito/);
  expect(pdf.bytes.byteLength).toBeLessThan(150 * 1024);

  // tetap ada setelah reload (tersimpan di IndexedDB)
  await page.reload();
  await expect(page.getByRole("button", { name: /^Font CV: Calibri/ })).toBeVisible();
  await expect(page.getByText("Calibri belum dimuat di peramban ini")).toBeHidden();
});

test("impor ulang PDF hasil unduhan", async ({ page }) => {
  await pickFont(page, "Arial (Arimo)");
  const pdf = await download(page, "Unduh PDF");
  await page.getByRole("button", { name: "Impor CV" }).click();
  await page.getByLabel("Pilih file CV").setInputFiles(pdf.file);
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByText(/Hasil Susunan \(\d+ section\)/)).toBeVisible({ timeout: 60_000 });
  await expect(dlg.getByRole("button", { name: "Buat CV dari hasil ini" })).toBeEnabled();
});

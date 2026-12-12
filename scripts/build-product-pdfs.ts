/**
 * Renders a product's markdown files into branded PDFs and zips them for upload.
 *
 *   npx tsx scripts/build-product-pdfs.ts products/ai-reels-studio
 *
 * Reads <dir>/content/*.md (front matter: title, subtitle) and <dir>/bundles.json:
 *   [{ "zip": "AI-Reels-Studio.zip", "files": ["01-playbook", ...] }]
 * Writes PDFs and zips into <dir>/dist/ (git-ignored). Upload the zips in Admin → Products.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { marked } from "marked";
import { chromium } from "playwright";

const dir = path.resolve(process.argv[2] ?? "products/ai-reels-studio");
const contentDir = path.join(dir, "content");
const distDir = path.join(dir, "dist");

function frontMatter(src: string) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  const meta: Record<string, string> = {};
  if (m) for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: m ? src.slice(m[0].length) : src };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const CSS = `
@page { size: A4; margin: 18mm 16mm 20mm; }
@page :first { margin: 0; }
* { box-sizing: border-box; }
body { font-family: "Segoe UI", Inter, Arial, sans-serif; color: #1b1b24; font-size: 10.5pt; line-height: 1.55; }
.cover { width: 210mm; height: 296mm; display: flex; flex-direction: column; justify-content: center; padding: 0 22mm;
  background: linear-gradient(140deg, #12002e 0%, #3b0a7a 55%, #ff3d77 130%); color: #fff; margin: 0; page-break-after: always; overflow: hidden; }
body { margin: 0; }
.cover .brand { letter-spacing: .25em; font-size: 9pt; opacity: .8; text-transform: uppercase; }
.cover h1 { font-size: 34pt; line-height: 1.1; margin: 10mm 0 6mm; border: 0; color: #fff; }
.cover p { font-size: 14pt; max-width: 140mm; opacity: .92; }
.cover .foot { margin-top: 30mm; font-size: 9pt; opacity: .7; }
h1 { font-size: 20pt; color: #3b0a7a; border-bottom: 3px solid #ff3d77; padding-bottom: 2mm; margin-top: 0; page-break-before: always; }
.cover + h1 { page-break-before: avoid; }
h2 { font-size: 14pt; color: #3b0a7a; margin-top: 7mm; page-break-after: avoid; }
h3 { font-size: 11.5pt; color: #c2185b; margin-top: 5mm; page-break-after: avoid; }
table { width: 100%; border-collapse: collapse; margin: 3mm 0 5mm; font-size: 9.5pt; page-break-inside: auto; }
tr { page-break-inside: avoid; }
th { background: #3b0a7a; color: #fff; text-align: left; padding: 2mm 2.5mm; }
td { border-bottom: 1px solid #e4e0ee; padding: 2mm 2.5mm; vertical-align: top; }
tr:nth-child(even) td { background: #f7f5fb; }
pre { background: #14121c; color: #f2eefc; padding: 4mm; border-radius: 3mm; white-space: pre-wrap; font-size: 9pt;
  page-break-inside: avoid; border-left: 4px solid #ff3d77; }
code { font-family: Consolas, "Cascadia Mono", monospace; }
blockquote { margin: 4mm 0; padding: 3mm 5mm; background: #fff1f6; border-left: 4px solid #ff3d77; border-radius: 0 2mm 2mm 0; }
blockquote p { margin: 0; }
hr { display: none; }
ul, ol { padding-left: 6mm; }
li { margin: 1mm 0; }
input[type=checkbox] { transform: scale(1.2); margin-right: 2mm; }
`;

async function main() {
  await fs.mkdir(distDir, { recursive: true });
  const files = (await fs.readdir(contentDir)).filter((f) => f.endsWith(".md")).sort();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const f of files) {
    const { meta, body } = frontMatter(await fs.readFile(path.join(contentDir, f), "utf8"));
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
      <section class="cover"><div class="brand">URL Tune Up · Digital Products</div>
      <h1>${esc(meta.title ?? f)}</h1><p>${esc(meta.subtitle ?? "")}</p>
      <div class="foot">Licensed to the buyer for personal and client use. Please don't resell or share this file.</div></section>
      ${await marked.parse(body, { gfm: true })}</body></html>`;
    await page.setContent(html, { waitUntil: "load" });
    await fs.writeFile(path.join(distDir, f.replace(/\.md$/, ".html")), html); // for quick previews
    const out = path.join(distDir, f.replace(/\.md$/, ".pdf"));
    await page.pdf({
      path: out,
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="font-size:7pt;color:#888;width:100%;text-align:center">${esc(meta.title ?? "")} · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`,
    });
    console.log("pdf ", path.relative(process.cwd(), out));
  }
  await browser.close();

  const bundlesPath = path.join(dir, "bundles.json");
  const bundles: { zip: string; files: string[] }[] = JSON.parse(await fs.readFile(bundlesPath, "utf8").catch(() => "[]"));
  for (const b of bundles) {
    const zip = path.join(distDir, b.zip);
    await fs.rm(zip, { force: true });
    // bsdtar (Windows tar.exe / macOS) writes zip when -a sees a .zip extension
    // (on Windows, call System32 tar explicitly so Git Bash's GNU tar isn't picked up)
    const tar = process.platform === "win32" ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
    execFileSync(tar, ["-a", "-c", "-f", b.zip, ...b.files.map((n) => `${n}.pdf`)], { cwd: distDir });
    console.log("zip ", path.relative(process.cwd(), zip), `(${((await fs.stat(zip)).size / 1024).toFixed(0)} KB)`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

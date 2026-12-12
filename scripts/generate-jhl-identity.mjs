import { readFile, writeFile } from "node:fs/promises"
import { URL } from "node:url"
import { chromium } from "playwright"

const identity = new URL("../public/identity/", import.meta.url)
const master = await readFile(new URL("jhl.svg", identity), "utf8")
const outline = master.match(/<path fill="#000" d="([^"]+)"/)?.[1].replace(/\s+/g, " ")
if (!outline) throw new Error("Tracé du monogramme JHL introuvable")

// Keep the coordinates of the official reference. Icons center the measured outline.
const canvas = 1254
const centered = scale => ` transform="translate(627 627) scale(${scale}) translate(-637 -625)"`
const shape = transform => `  <path fill="#000" d="${outline}"${transform}/>\n`
const background = radius => `  <rect width="${canvas}" height="${canvas}" rx="${radius}" fill="#fff"/>\n`
const svg = (transform, white = true, radius = 0) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas} ${canvas}">\n`
  + "  <title>JHL</title>\n" + (white ? background(radius) : "") + shape(transform) + "</svg>\n"

const icons = [
  ["jhl-transparent.png", canvas, svg("", false)],
  ["jhl-v1-0-1-apple-touch-180.png", 180, svg(centered(1))],
  ["jhl-v1-0-1-192.png", 192, svg(centered(1))],
  ["jhl-v1-0-1-512.png", 512, svg(centered(1))],
  ["jhl-v1-0-1-maskable-512.png", 512, svg(centered(0.9))],
]

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const [file, size, content] of icons) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent('<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + content)
    const bytes = await page.screenshot({ omitBackground: true })
    await writeFile(new URL(file, identity), bytes)
  }
} finally {
  await browser.close()
}

await writeFile(new URL("favicon.svg", identity), svg(centered(1.13), true, 162))

const android = new URL("../android/app/src/main/res/values/jhl_identity.xml", import.meta.url)
await writeFile(android, `<?xml version="1.0" encoding="utf-8"?>\n<resources>
    <!-- Tracé généré depuis public/identity/jhl.svg. -->
    <string name="jhl_monogram_path" translatable="false">${outline}</string>
</resources>\n`)

/* global AbortSignal, console, fetch, process */

import assert from "node:assert/strict"
import { Buffer } from "node:buffer"
import { createHash } from "node:crypto"
import { readFile, readdir } from "node:fs/promises"
import { extname, join, relative, resolve } from "node:path"
import { pathToFileURL, URL } from "node:url"
import { CUE_FILES } from "../src/audio/web-audio.ts"

const sha256 = (bytes, encoding = "hex") => createHash("sha256").update(bytes).digest(encoding)
const contentTypes = {
  "/": /^text\/html\b/,
  ".js": /^(application|text)\/(java|ecma)script\b/,
  ".webmanifest": /^application\/manifest\+json\b/,
  ".css": /^text\/css\b/,
  ".woff2": /^font\/woff2\b/,
  ".png": /^image\/png\b/,
  ".svg": /^image\/svg\+xml\b/,
  ".wav": /^audio\/(wav|wave|x-wav|vnd\.wave)\b/,
}

function assertIcon(bytes, size) {
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a")
  assert.equal(bytes.readUInt32BE(16), size)
  assert.equal(bytes.readUInt32BE(20), size)
}

export async function inspectPwaBuild(directory = "dist", origin) {
  const dist = resolve(directory)
  const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
    .map(entry => [relative(dist, join(entry.parentPath, entry.name)).replaceAll("\\", "/"), entry])
    .filter(([, entry]) => !entry.isDirectory())
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
  const inventory = new Map()
  for (const [path, entry] of files) {
    assert(entry.isFile(), path)
    assert.match(path, /^(index\.html|_headers|sw\.js|manifest\.webmanifest|assets\/[\w-]+-[\w-]{8}\.(css|js)|fonts\/[\w.-]+\.(woff2|txt)|identity\/[\w-]+\.(png|svg)|sounds\/[\w.-]+\.(wav|txt)|licenses\/[\w.-]+\.txt)$/)
    inventory.set(path, await readFile(join(dist, path)))
  }
  const shell = inventory.get("index.html").toString()
  const script = inventory.get("sw.js")
  const release = JSON.parse(script.toString().match(/^const release = (.+);$/m)[1])
  assert.match(release.version, /^[a-f0-9]{64}$/)
  assert(shell.includes(`<meta name="jhl-release" content="${release.version}" />`))
  assert.match(shell, /<meta name="apple-mobile-web-app-capable" content="yes"/)
  assert.match(shell, /<link rel="icon" type="image\/svg\+xml" sizes="any" href="\/identity\/favicon\.svg"/)
  const appleIcon = "/identity/jhl-v1-0-1-apple-touch-180.png"
  assert(shell.includes(`<link rel="apple-touch-icon" sizes="180x180" href="${appleIcon}"`))
  assertIcon(inventory.get(appleIcon.slice(1)), 180)
  assertIcon(inventory.get("identity/jhl-transparent.png"), 1254)
  assert.match(shell, /<link rel="manifest" href="\/manifest\.webmanifest"/)
  assert.doesNotMatch(shell, /(?:src|href)="(?:https?:)?\/\//i)

  const manifest = JSON.parse(inventory.get("manifest.webmanifest"))
  for (const [key, value] of Object.entries({
    id: "/", start_url: "/", scope: "/", name: "JHL", short_name: "JHL", display: "standalone",
    theme_color: "#f2f1f6", background_color: "#f2f1f6",
  })) assert.equal(manifest[key], value, key)
  assert.equal(manifest.icons.length, 3)
  for (const [name, size, purpose] of [["192", 192, "any"], ["512", 512, "any"], ["maskable-512", 512, "maskable"]]) {
    const src = `identity/jhl-v1-0-1-${name}.png`
    assert.deepEqual(manifest.icons.find(icon => icon.src === src), { src, sizes: size + "x" + size, type: "image/png", purpose })
    assertIcon(inventory.get(src), size)
  }
  assert.equal(inventory.get("fonts/inter-latin.woff2").subarray(0, 4).toString(), "wOF2")
  for (const name of Object.values(CUE_FILES)) {
    const wave = inventory.get("sounds/" + name)
    assert.equal(wave.subarray(0, 4).toString(), "RIFF")
    assert.equal(wave.subarray(8, 12).toString(), "WAVE")
  }
  assert.equal([...inventory.keys()].filter(path => path.endsWith(".wav")).length, Object.keys(CUE_FILES).length)
  for (const lang of ["fr", "en", "es"]) assert(inventory.has("identity/flag-" + lang + ".svg"))
  assert([...inventory.keys()].some(path => /^assets\/web-client-/.test(path)))
  const expected = [...inventory.keys()].filter(path => !path.endsWith(".txt") && path !== "_headers" && path !== "sw.js")
    .map(path => path === "index.html" ? "/" : "/" + path)
  assert.deepEqual(Object.keys(release.precache).sort(), expected.sort())
  const cachedBytes = path => inventory.get(path === "/" ? "index.html" : path.slice(1))
  for (const [path, integrity] of Object.entries(release.precache)) {
    assert.equal(integrity, "sha256-" + sha256(cachedBytes(path), "base64"), path)
  }

  if (origin) {
    await Promise.all([...expected, "/sw.js"].map(async path => {
      const url = new URL(path, origin)
      const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000) })
      assert.equal(response.status, 200, path)
      assert.match(response.headers.get("content-type") ?? "", contentTypes[path] ?? contentTypes[extname(path)], path)
      const policy = response.headers.get("content-security-policy") ?? ""
      assert.match(policy, /frame-ancestors 'none'/, path)
      assert.equal(response.headers.get("x-content-type-options"), "nosniff", path)
      assert.equal(response.headers.get("x-frame-options"), "DENY", path)
      assert.equal(response.headers.get("referrer-policy"), "no-referrer", path)
      assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow", path)
      assert.match(response.headers.get("permissions-policy") ?? "", /screen-wake-lock=\(self\)/, path)
      assert.equal(response.headers.has("set-cookie"), false, path)
      assert.equal(response.headers.get("cache-control"), path.startsWith("/assets/")
        ? "public, max-age=31536000, immutable" : "no-cache", path)
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), path === "/sw.js" ? script : cachedBytes(path), path)
    }))
    for (const path of ["/assets/absent.js", "/assets/absent.css", "/sounds/absent.wav", "/identity/absent.png", "/diagnostic-m02.html", "/_headers", "/src/main.tsx"]) {
      const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(15_000) })
      assert.equal(response.status, 404, path)
      assert.doesNotMatch(await response.text(), /<div id="root">/, path)
    }
  }

  return {
    release: release.version,
    sha256: sha256(JSON.stringify([...inventory].map(([path, bytes]) => [path, sha256(bytes)]))),
    files: inventory.size,
    bytes: [...inventory.values()].reduce((total, bytes) => total + bytes.length, 0),
    precache: {
      files: expected.length,
      bytes: expected.reduce((total, path) => total + cachedBytes(path).length, 0),
      urls: expected,
    },
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(await inspectPwaBuild("dist", process.argv[2]), null, 2))
}

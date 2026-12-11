import { createHash } from "node:crypto"
import { readFile, readdir, writeFile } from "node:fs/promises"
import { join, relative, resolve } from "node:path"
import type { Plugin } from "vite"

const sha256 = (bytes: string | Buffer, encoding: "hex" | "base64") => createHash("sha256").update(bytes).digest(encoding)
const isResource = (path: string) => path === "index.html" || path === "manifest.webmanifest"
  || /^assets\//.test(path) || /^(fonts|identity|sounds)\/(.+\.(woff2|png|svg|wav))$/.test(path)

export async function buildPrecache(outDir: string, workerSource: string) {
  const paths = (await readdir(outDir, { recursive: true, withFileTypes: true }))
    .filter(file => file.isFile())
    .map(file => relative(outDir, join(file.parentPath, file.name)).replaceAll("\\", "/"))
    .filter(isResource).sort()
  const resources = await Promise.all(paths.map(async path => {
    const bytes = await readFile(join(outDir, path))
    return { path, bytes }
  }))
  const shell = resources.find(resource => resource.path === "index.html")
  if (!shell || !resources.some(resource => resource.path === "manifest.webmanifest")) {
    throw new Error("Document ou manifeste JHL introuvable dans le build")
  }

  // Include serving policy and worker code in the cache version as well as file contents.
  const headers = await readFile(join(outDir, "_headers"))
  const version = sha256(JSON.stringify([
    sha256(workerSource, "hex"), sha256(headers, "hex"),
    ...resources.map(({ path, bytes }) => [path, sha256(bytes, "hex")]),
  ]), "hex")
  shell.bytes = Buffer.from(shell.bytes.toString().replace("</head>",
    `  <meta name="jhl-release" content="${version}" />\n  </head>`))
  const precache = Object.fromEntries(resources.map(({ path, bytes }) => [
    path === "index.html" ? "/" : "/" + path,
    "sha256-" + sha256(bytes, "base64"),
  ]))

  await writeFile(join(outDir, shell.path), shell.bytes)
  await writeFile(join(outDir, "sw.js"), `const release = ${JSON.stringify({ version, precache })};\n${workerSource}`)
}

export function productionPrecache(): Plugin {
  let outDir: string
  return {
    name: "jhl-production-precache",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    async writeBundle() {
      const workerSource = await readFile(new URL("../src/pwa/service-worker.js", import.meta.url), "utf8")
      await buildPrecache(outDir, workerSource)
    },
  }
}

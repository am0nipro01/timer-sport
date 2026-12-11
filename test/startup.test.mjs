import assert from "node:assert/strict"
import test from "node:test"
import { URL } from "node:url"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createServer } from "vite"

test("Vite sert le point d'entrée et le socle React se rend", async () => {
  const server = await createServer({
    mode: "test",
    logLevel: "error",
    server: { host: "127.0.0.1", port: 0, ws: false },
  })

  try {
    await server.listen()
    const response = await fetch(server.resolvedUrls.local[0])
    assert.equal(response.status, 200)
    const document = await response.text()
    assert.match(document, /<div id="root"><\/div>/)
    assert.match(document, /<title>JHL<\/title>/)
    const icon = await fetch(new URL("identity/jhl.svg", server.resolvedUrls.local[0]))
    assert.equal(icon.ok, true)

    const { App } = await server.ssrLoadModule("/src/App.tsx")
    const markup = renderToStaticMarkup(createElement(App))
    assert.match(markup, /<h1[^>]*>Configuration<\/h1>/)
    assert.match(markup, /<nav[^>]*aria-label="Navigation principale"/)
    assert.match(markup, /aria-label="Démarrer"/)
  } finally {
    await server.close()
  }
})

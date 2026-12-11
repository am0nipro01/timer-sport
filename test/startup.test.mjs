import assert from "node:assert/strict"
import test from "node:test"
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
    assert.match(await response.text(), /<div id="root"><\/div>/)

    const { App } = await server.ssrLoadModule("/src/App.tsx")
    const markup = renderToStaticMarkup(createElement(App))
    assert.match(markup, /<h1[^>]*>Configuration<\/h1>/)
    assert.match(markup, /alt="JHL"/)
    assert.match(markup, /data-slot="card"/)
  } finally {
    await server.close()
  }
})

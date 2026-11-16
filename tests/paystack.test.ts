import test from "node:test"
import assert from "node:assert/strict"
import { loadPaystack } from "../src/lib/paystack"

test("payment SDK loads only on demand, shares requests, and can retry network failures", async () => {
  type Script = { src: string; async: boolean; onload?: () => void; onerror?: () => void; remove: () => void }
  const scripts: Script[] = []
  let removed = 0
  const browser = { setTimeout, clearTimeout, PaystackPop: undefined as unknown }
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window")
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document")
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser })
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    createElement: () => ({ remove: () => { removed++ } }),
    head: { appendChild: (script: Script) => scripts.push(script) },
  } })
  try {
    assert.equal(scripts.length, 0)
    const first = loadPaystack()
    assert.equal(loadPaystack(), first)
    assert.equal(scripts.length, 1)
    assert.equal(scripts[0].src, "https://js.paystack.co/v2/inline.js")
    const failure = assert.rejects(first, /could not load/)
    scripts[0].onerror!()
    await failure
    assert.equal(removed, 1)
    const retry = loadPaystack()
    assert.equal(scripts.length, 2)
    class SDK { newTransaction() {} }
    browser.PaystackPop = SDK
    scripts[1].onload!()
    assert.equal(await retry, SDK)
    assert.equal(await loadPaystack(), SDK)
    assert.equal(scripts.length, 2)
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow)
    else Reflect.deleteProperty(globalThis, "window")
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument)
    else Reflect.deleteProperty(globalThis, "document")
  }
})

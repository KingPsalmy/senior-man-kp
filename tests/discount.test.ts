import test from "node:test"
import assert from "node:assert/strict"
import { bundleReadyTiers, calculateDiscount } from "../src/lib/discount"
import type { LicenseType } from "../src/lib/cart"

const entries = (count: number, license: LicenseType = "basic", price = 30000) =>
  Array.from({ length: count }, (_, i) => ({ beat_id: `${license}-${i}`, license_type: license, price }))

test("buy two get one free prompts after two and charges for two out of three in one tier", () => {
  for (const license of ["basic", "premium", "unlimited", "exclusive"] as const) {
    assert.deepEqual(bundleReadyTiers(entries(1, license)), [])
    assert.deepEqual(bundleReadyTiers(entries(2, license)), [license])
    assert.equal(calculateDiscount(entries(2, license)).discount, 0)
    assert.deepEqual(bundleReadyTiers(entries(3, license)), [])
    assert.equal(calculateDiscount(entries(3, license)).total, 60000)
    assert.deepEqual(bundleReadyTiers(entries(5, license)), [license])
    assert.equal(calculateDiscount(entries(6, license)).freeItems.length, 2)
  }
})

test("mixed tiers cannot unlock each other's free beat and duplicate entries cannot trigger a prompt", () => {
  const mixed = [...entries(2), ...entries(1, "premium", 70000)]
  assert.deepEqual(bundleReadyTiers(mixed), ["basic"])
  assert.equal(calculateDiscount(mixed).discount, 0)
  assert.deepEqual(bundleReadyTiers([entries(1)[0], entries(1)[0]]), [])
  assert.deepEqual(bundleReadyTiers([...entries(2), ...entries(2, "premium")]), ["basic", "premium"])
})

test("each completed tier bundle discounts its cheapest eligible beat without altering the cart", () => {
  const items = [...entries(3).map((item, i) => ({ ...item, price: [50000, 20000, 30000][i] })), ...entries(3, "premium", 70000)]
  const original = structuredClone(items)
  assert.deepEqual(calculateDiscount(items).freeItems, ["basic-1", "premium-0"])
  assert.equal(calculateDiscount(items).total, 220000)
  assert.deepEqual(items, original)
})

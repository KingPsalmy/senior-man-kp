import test from "node:test"
import assert from "node:assert/strict"
import { beatTime } from "../src/lib/catalog"

test("Discover sorts Neon dates and JSON dates in the same order", () => {
  const latest = new Date("2026-12-01T10:00:00Z")
  const older = "2026-12-01T10:30:00+01:00"
  const beats = [older, latest, undefined, null]
  assert.equal(beatTime(latest), beatTime(latest.toISOString()))
  assert.deepEqual(beats.sort((a,b) => beatTime(b) - beatTime(a)), [latest, older, null, undefined])
  assert.equal(beatTime("bad date"), 0)
  assert.equal(beatTime(new Date(NaN)), 0)
})

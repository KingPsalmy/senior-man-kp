import test from "node:test"
import assert from "node:assert/strict"
import { canOptimizeCover } from "../src/lib/public-media"
import { mediaType } from "../src/lib/media-key"

test("the public media route never exposes licenses, archives, paid audio or ad hoc paths", () => {
  const hash = "f".repeat(64)
  assert.equal(canOptimizeCover("/api/media/covers/" + hash + ".png"), true)
  assert.equal(mediaType("previews/" + hash + ".mp3"), "audio/mpeg")
  assert.equal(canOptimizeCover("/api/media/previews/" + hash + ".mp3"), false)
  for (const path of [
    "stems/file.zip", "wavs/" + hash + ".wav", "covers/../licenses/basic-license.pdf",
    "licenses/basic-license.pdf", "archive/covers/" + hash + ".png",
    "covers/" + hash + ".png?token=private", "covers/" + hash + ".svg", "previews/a.mp3",
  ]) {
    assert.equal(mediaType(path), null)
    assert.equal(canOptimizeCover("/api/media/" + path), false)
  }
  assert.equal(canOptimizeCover("http://127.0.0.1/private"), false)
})

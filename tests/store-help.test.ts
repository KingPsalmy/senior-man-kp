import assert from "node:assert/strict"
import test from "node:test"
import { findTopic, topics } from "../src/lib/store-help"

test("KP Bot and the FAQ share every answer", () => {
  for (const topic of topics) assert.equal(findTopic(topic.question), topic, topic.question)
  assert.match(findTopic("Which license includes stems?")!.answer, /Basic includes WAV only/)
  assert.equal(findTopic("My payment went through but no email")?.href, "/beatstore/contact")
  assert.equal(findTopic("Where’s my download?")?.href, "/beatstore/my-downloads")
  assert.equal(findTopic("Do you offer stems?")?.href, "/beatstore/licensing")
  assert.equal(findTopic("Are these royalty-free beats?")?.href, "/beatstore/licensing")
  assert.equal(findTopic("What is the weather?"), undefined)
})

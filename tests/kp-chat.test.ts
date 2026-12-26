import assert from "node:assert/strict"
import test from "node:test"
import { answerQuestion, parseConversation, type ChatModel } from "../src/lib/kp-chat"

const q = (content: string) => ({ role: "user", content })
test("only bounded alternating turns are accepted", () => {
  for (const bad of [[], [{ role: "system", content: "x" }], [q("")], [q("x"), q("y")],
    [q("a".repeat(401))], Array(9).fill(q("x"))])
    assert.throws(() => parseConversation(bad))
})

test("the store guide keeps context when AI goes offline during a stems conversation", async () => {
  const messages = parseConversation([q("Do I get stems?"), {role:"assistant",content:"Yes, from Premium"}, q("Would Basic include those too?")])
  const reply = await answerQuestion(undefined, messages)
  assert.equal(reply.source, "guide")
  assert.match(reply.answer, /Basic includes WAV only/)
})

test("KP Bot can use previous turns for a follow-up", async () => {
  const messages = parseConversation([q("Are stems available?"), { role:"assistant", content:"Yes, from Premium" }, q("And Basic?")])
  let context = false
  const model: ChatModel = { run: async (_, input) => {
    context = input.chat_template_kwargs.enable_thinking === false &&
      input.messages[0].role === "system" && input.messages[1].content === messages[0].content
    return { choices:[{ message: { content:"Basic includes WAV only" } }] }
  } }
  assert.deepEqual(await answerQuestion(model, messages), {source:"ai", answer:"Basic includes WAV only"})
  assert.ok(context)
})

test("KP Bot falls back locally on exhausted quota, no binding or an unsafe response", async () => {
  for (const model of [undefined, {run: async () => { throw Error("no quota") }},
    {run: async () => ({response:"https://example.invalid/"})}]) {
    const reply = await answerQuestion(model, parseConversation([q("How do I get a free beat?")]))
    assert.equal(reply.source,"guide")
    assert.match(reply.answer,/same license/)
  }
})

test("private details do not reach the model", async () => {
  let calls = 0
  for (const text of ["buyer@example.invalid", "https://example.invalid/download", "my OTP is 1234", "12345678"]) {
    const reply = await answerQuestion({run: async () => { calls++ }}, parseConversation([q(text)]))
    assert.equal(reply.source,"guide")
  }
  assert.equal(calls,0)
})

"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { findTopic } from "@/lib/store-help"

export default function KPBot() {
  const [input, setInput] = useState("")
  const [question, setQuestion] = useState("")
  const answer = findTopic(question)

  function ask(value: string) {
    if (!value.trim()) return
    setQuestion(value.trim())
    setInput("")
  }

  return (
    <section className="kp-help" aria-labelledby="bot-name">
      <h2 id="bot-name">
        <Image src="/kp-bot.webp" alt="" width={60} height={60} unoptimized />
        KP Bot
      </h2>
      <div role="status" aria-live="polite">
        {question && (
          <div className="kp-reply">
            <p>{answer?.answer || "I couldn’t match that to a store question — contact KP for help"}</p>
            <Link href={answer?.href || "/beatstore/contact"}>
              {answer?.link || "Contact KP"}
            </Link>
          </div>
        )}
      </div>
      <form onSubmit={event => { event.preventDefault(); ask(input) }}>
        <input aria-label="Ask KP Bot" type="text" autoComplete="off" maxLength={240}
          value={input} onChange={event => setInput(event.target.value)}
          placeholder="Ask a store question" />
        <button aria-label="Ask" disabled={!input.trim()}>Ask</button>
      </form>
      <div className="kp-quick">
        {["Which license includes stems?", "How do I get a free beat?", "Where’s my download?"].map(prompt =>
          <button key={prompt} onClick={() => ask(prompt)}>{prompt}</button>)}
      </div>
    </section>
  )
}

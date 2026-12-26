"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import kpHead from "../../../../../public/kp-head.webp"
import { ArrowUp, Minus } from "lucide-react"
import { findTopic, guideAnswer } from "@/lib/store-help"
import "./help.css"

type Turn = { role: "assistant" | "user"; content: string; guide?: boolean }
const prompts = ["Which license includes stems?", "How do I get a free beat?", "Where’s my download?"]

function Head() {
  return <Image className="kp-head" src={kpHead} alt="" width={96} height={96} unoptimized />
}

export function KPLauncher() {
  return <KPBot floating />
}

export default function KPBot({ floating = false }: { floating?: boolean }) {
  const [open, setOpen] = useState(!floating)
  const [input, setInput] = useState("")
  const [history, setHistory] = useState<Turn[]>([])
  const [waiting, setWaiting] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const pending = useRef<AbortController | null>(null)
  const started = history.length > 0

  useEffect(() => () => pending.current?.abort(), [])
  useEffect(() => {
    if (open && thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [history, open])
  useEffect(() => {
    if (!floating || !open) return
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", dismiss)
    return () => document.removeEventListener("pointerdown", dismiss)
  }, [floating, open])

  useEffect(() => {
    const viewport = window.visualViewport
    const dock = root.current
    if (!floating || !open || !viewport || !dock) return
    // Newer mobile browsers shrink the visual viewport when the keyboard opens.
    const adjust = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      dock.style.setProperty("--keyboard-inset", inset + "px")
      dock.style.setProperty("--visible-height", viewport.height + "px")
    }
    adjust()
    viewport.addEventListener("resize", adjust)
    viewport.addEventListener("scroll", adjust)
    return () => {
      viewport.removeEventListener("resize", adjust)
      viewport.removeEventListener("scroll", adjust)
      dock.style.removeProperty("--keyboard-inset")
      dock.style.removeProperty("--visible-height")
    }
  }, [open, floating])

  async function ask(value: string) {
    const text = value.trim()
    if (!text || waiting || pending.current) return
    const turns: Turn[] = [...history.slice(-20), { role: "user", content: text }]
    setInput("")
    setHistory(turns)
    setWaiting(true)
    const controller = new AbortController()
    pending.current = controller
    const timer = setTimeout(() => controller.abort(), 14000)
    try {
      const response = await fetch("/api/kp-bot", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: turns.slice(-7).map(({role,content}) => ({role,content})) }),
        signal: controller.signal, cache: "no-store",
      })
      if (!response.ok) throw Error("Guide")
      const reply = await response.json()
      if (!reply.answer || typeof reply.answer !== "string") throw Error("Guide")
      setHistory([...turns, {role:"assistant", content:reply.answer, guide:reply.source !== "ai"}])
    } catch {
      const answer = guideAnswer(text, history.at(-2)?.content) || "Chat is unavailable right now. Browse the store answers or contact KP"
      setHistory([...turns, {role:"assistant", content:answer, guide:true}])
    } finally {
      clearTimeout(timer)
      pending.current = null
      setWaiting(false)
    }
  }

  function minimize() {
    setOpen(false)
    requestAnimationFrame(() => launcher.current?.focus({preventScroll:true}))
  }

  return (
    <div ref={root} className={floating ? "kp-dock" : "kp-center"} data-open={open} data-chat={started}
      onKeyDown={e => { if (floating && open && e.key === "Escape") { e.preventDefault(); minimize() } }}>
      {floating && (
        <button ref={launcher} className="kp-launch" type="button" aria-expanded={open}
          aria-controls="kp-mini" aria-label={open ? "Minimize KP Bot" : "Ask KP Bot"}
          title={open ? "Minimize" : "Ask KP Bot"}
          onClick={() => { if (open) minimize(); else setOpen(true) }}>
          <Head />
        </button>
      )}
      {open && (
        <section id={floating ? "kp-mini" : "kp-chat"} className="kp-chat" aria-label="KP Bot">
          {!floating && (
            <div className="kp-intro">
              <div className="kp-sound"><Head /></div>
              <h1>Ask <em>KP Bot</em></h1>
            </div>
          )}
          {started && floating && (
            <header className="kp-chat-title">
              <Head /><strong>KP Bot</strong>
              <button type="button" aria-label="Minimize conversation" onClick={minimize}><Minus size={18}/></button>
            </header>
          )}
          {started && (
            <div ref={thread} className="kp-messages" role="log" aria-label="Conversation" aria-live="polite">
              {history.map((turn,i) => {
                const topic = turn.role === "assistant" && findTopic(history[i-1]?.content ?? "")
                return <div className={"kp-turn kp-" + turn.role} key={i}>
                  {turn.guide && <small>Store guide</small>}
                  <p>{turn.content}</p>
                  {topic && <Link href={topic.href}>{topic.link} ↗</Link>}
                </div>
              })}
              {waiting && <div className="kp-writing" role="status" aria-label="KP Bot is typing"><i/><i/><i/></div>}
            </div>
          )}
          <form className="kp-compose" onSubmit={e => { e.preventDefault(); void ask(input) }}>
            <input ref={field} autoFocus={floating} aria-label="Message KP Bot" maxLength={400}
              autoComplete="off" value={input} onChange={e => setInput(e.target.value)}
              placeholder={started ? "Reply to KP Bot" : floating ? "Ask KP Bot" : "Ask KP Bot about the store"} />
            <button type="submit" aria-label="Send message" disabled={!input.trim() || waiting}><ArrowUp size={21}/></button>
          </form>
          {!started && !floating && (
            <div className="kp-prompts">{prompts.map(q =>
              <button type="button" key={q} onClick={() => void ask(q)}>{q}</button>
            )}</div>
          )}
          {started && <div className="kp-chat-links">
            {floating ? <Link href="/beatstore/faq">All answers</Link> :
              <button type="button" disabled={waiting} onClick={() => { setHistory([]); setInput(""); field.current?.focus() }}>New chat</button>}
            <Link href="/beatstore/contact">Contact KP ↗</Link>
          </div>}
        </section>
      )}
    </div>
  )
}

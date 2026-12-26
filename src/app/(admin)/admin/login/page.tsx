"use client"
import Image from "next/image"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { signInStep } from "@/lib/admin-client"
import LoginBackdrop from "@/components/admin/LoginBackdrop"

export default function AdminLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError("")
    try {
      if (!sent) {
        await signInStep({ email })
        setSent(true)
        return
      }
      await signInStep({ code })
      router.replace("/admin/dashboard")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again")
    } finally { setLoading(false) }
  }

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "14px 18px",
    backgroundColor: "rgba(16,16,16,0.95)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "8px", color: "var(--text-primary)",
    fontSize: "1rem", fontFamily: "var(--font-ui)",
    outline: "none", boxSizing: "border-box",
    transition: "border-color 0.2s",
  }

  return (
    <main className="admin-login" style={{
      minHeight: "100vh", backgroundColor: "var(--bg-void)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "24px",
    }}>
      <LoginBackdrop />
      <section className="login-intro">
        <h1>Studio <em>Manager</em></h1>
        <Link href="/beatstore" className="text-link">View Beat Store ↗</Link>
      </section>
      <div className="login-card" style={{
        width: "100%", maxWidth: "420px",
        backgroundColor: "var(--bg-card)",
        border: "1px solid rgba(255,255,255,0.07)",
        borderRadius: "20px", padding: "48px 40px",
        position: "relative", overflow: "hidden",
      }}>
        {/* Gold top line */}
        <div style={{ position: "absolute", top: 0, left: "40px", right: "40px", height: "1px", background: "linear-gradient(90deg, transparent, rgba(201,168,76,0.5), transparent)" }} />

        <div className="login-identity">
          <Image unoptimized src="/media/kp-round-v3-192.png" width="52" height="52" alt="Senior Man KP" />
          Admin sign in
        </div>

        {error && (
          <div style={{
            backgroundColor: "rgba(255,50,50,0.08)",
            border: "1px solid rgba(255,50,50,0.2)",
            borderRadius: "8px", padding: "12px 16px",
            marginBottom: "24px", color: "#ff6b6b",
            fontSize: "0.88rem", fontFamily: "var(--font-ui)",
            textAlign: "center",
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div>
            <label htmlFor="admin-email" style={{ display: "block", color: "var(--text-secondary)", fontSize: "0.7rem", fontFamily: "var(--font-mono)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "8px" }}>
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              value={email}
              readOnly={sent}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              required
              autoComplete="email"
              style={inputStyle}
            />
          </div>

          {sent && <div>
            <label htmlFor="admin-code" style={{ display: "block", color: "var(--text-secondary)", fontSize: "0.7rem", fontFamily: "var(--font-mono)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "8px" }}>
              Email code · expires in 10 minutes
            </label>
            <input
              id="admin-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{8}"
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0,8))}
              autoFocus
              required
              style={inputStyle}
            />
          </div>}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%", padding: "15px",
              background: loading ? "var(--bg-elevated)" : "linear-gradient(135deg, #C9A84C, #F5D98B)",
              border: "none", borderRadius: "8px",
              cursor: loading ? "not-allowed" : "pointer",
              color: loading ? "var(--text-muted)" : "#000",
              fontSize: "0.88rem", fontWeight: 800,
              fontFamily: "var(--font-ui)", letterSpacing: "0.14em",
              textTransform: "uppercase", marginTop: "8px",
              transition: "all 0.2s",
            }}
          >
            {loading ? "Please wait…" : sent ? "Sign in" : "Send code"}
          </button>

          {sent && <button type="button" disabled={loading} onClick={() => { setSent(false); setCode(""); setError("") }}
            style={{ background: "none", border: 0, color: "var(--gold)", cursor: "pointer" }}>Change email or request another code</button>}
        </form>
      </div>
    </main>
  )
}

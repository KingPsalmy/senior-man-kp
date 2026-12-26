"use client"

import { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import Navbar from "@/components/layout/Navbar"

type DownloadData = {
  beat_title: string
  files: { label: string; url: string }[]
  license_type: string
  customer_email: string
}

function DownloadContent() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token")
  return <DownloadView key={token} token={token} />
}

function DownloadView({ token }: { token: string | null }) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">(token ? "loading" : "error")
  const [data, setData] = useState<DownloadData | null>(null)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    fetch(`/api/download?token=${encodeURIComponent(token)}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setStatus("error")
        else {
          setData(d)
          setStatus("ready")
        }
      })
      .catch(() => { if (!controller.signal.aborted) setStatus("error") })
    return () => controller.abort()
  }, [token])

  const files = data?.files ?? []

  return (
    <div
      style={{
        maxWidth: "640px",
        margin: "0 auto",
        padding: "120px 24px 80px",
      }}
    >
      {status === "loading" && (
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              border: "3px solid var(--border-dim)",
              borderTop: "3px solid var(--gold)",
              animation: "spin 1s linear infinite",
              margin: "0 auto 20px",
            }}
          />
          <p
            style={{
              color: "var(--text-muted)",
              fontFamily: "var(--font-ui)",
              fontSize: "0.85rem",
            }}
          >
            Loading your files...
          </p>
        </div>
      )}

      {status === "error" && (
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "3rem", marginBottom: "20px" }}>⚠️</div>
          <h1
            style={{
              color: "var(--text-primary)",
              fontSize: "1.5rem",
              fontWeight: 800,
              fontFamily: "var(--font-ui)",
              marginBottom: "12px",
            }}
          >
            Invalid Link
          </h1>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "0.85rem",
              fontFamily: "var(--font-ui)",
              lineHeight: 1.7,
              marginBottom: "24px",
            }}
          >
            This download link is invalid Please check your email for the
            correct link or contact support
          </p>
          <Link
            href="/beatstore/beats"
            style={{
              display: "inline-block",
              padding: "12px 28px",
              background: "linear-gradient(135deg, #C9A84C, #F5D98B)",
              borderRadius: "4px",
              textDecoration: "none",
              color: "#000",
              fontSize: "0.75rem",
              fontWeight: 800,
              fontFamily: "var(--font-ui)",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
            }}
          >
            Back to Store
          </Link>
        </div>
      )}

      {status === "ready" && data && (
        <>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              marginBottom: "32px",
            }}
          >
            <span style={{ fontSize: "1.5rem" }}>♡</span>
            <div>
              <h1
                style={{
                  color: "var(--text-primary)",
                  fontSize: "1.5rem",
                  fontWeight: 800,
                  fontFamily: "var(--font-ui)",
                  letterSpacing: "-0.02em",
                }}
              >
                Your Downloads
              </h1>
              <p
                style={{
                  color: "var(--text-muted)",
                  fontSize: "0.78rem",
                  fontFamily: "var(--font-ui)",
                }}
              >
                Download your files below, anytime
              </p>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "var(--bg-card)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "8px",
              overflow: "hidden",
              marginBottom: "20px",
            }}
          >
            <div
              style={{
                padding: "16px 20px",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <h2
                style={{
                  color: "var(--text-primary)",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.2em",
                  textTransform: "uppercase",
                }}
              >
                Files
              </h2>
            </div>

            {files.map((file) => (
              <div
                key={file.label}
                style={{
                  padding: "16px 20px",
                  borderBottom: "1px solid var(--border-subtle)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "16px",
                }}
              >
                <div>
                  <div
                    style={{
                      color: "var(--text-primary)",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      fontFamily: "var(--font-ui)",
                      marginBottom: "4px",
                    }}
                  >
                    {data.beat_title} — {file.label}
                  </div>
                  <div
                    style={{
                      color: "var(--text-muted)",
                      fontSize: "0.68rem",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    Secure download · link valid for one hour
                  </div>
                </div>
                <a
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    textDecoration: "none",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "9px 18px",
                    background: "linear-gradient(135deg, #C9A84C, #F5D98B)",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                    color: "#000",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    fontFamily: "var(--font-ui)",
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    flexShrink: 0,
                  }}
                >
                  Download ↓
                </a>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "10px",
              padding: "14px 16px",
              backgroundColor: "rgba(201,168,76,0.06)",
              border: "1px solid rgba(201,168,76,0.2)",
              borderRadius: "6px",
              marginBottom: "24px",
            }}
          >
            <span style={{ color: "var(--gold)", flexShrink: 0 }}>⚠</span>
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: "0.75rem",
                fontFamily: "var(--font-ui)",
                lineHeight: 1.6,
              }}
            >
              This link is private and should not be shared with anyone else
            </p>
          </div>

          <div style={{ display: "flex", gap: "12px" }}>
            <Link
              href="/beatstore/beats"
              style={{
                flex: 1,
                padding: "12px",
                textAlign: "center",
                background: "linear-gradient(135deg, #C9A84C, #F5D98B)",
                borderRadius: "4px",
                textDecoration: "none",
                color: "#000",
                fontSize: "0.72rem",
                fontWeight: 800,
                fontFamily: "var(--font-ui)",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              Browse More Beats
            </Link>
            <Link
              href="/beatstore/licensing"
              style={{
                flex: 1,
                padding: "12px",
                textAlign: "center",
                backgroundColor: "transparent",
                border: "1px solid var(--border-dim)",
                borderRadius: "4px",
                textDecoration: "none",
                color: "var(--text-secondary)",
                fontSize: "0.72rem",
                fontWeight: 700,
                fontFamily: "var(--font-ui)",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              View License
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

export default function DownloadPage() {
  return (
    <main
      className="legacy-page prose-page"
      style={{ backgroundColor: "var(--bg-void)", minHeight: "100vh" }}
    >
      <Navbar />
      <Suspense
        fallback={
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: "60vh",
            }}
          >
            <p
              style={{
                color: "var(--text-muted)",
                fontFamily: "var(--font-ui)",
                fontSize: "0.85rem",
              }}
            >
              Loading...
            </p>
          </div>
        }
      >
        <DownloadContent />
      </Suspense>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </main>
  )
}

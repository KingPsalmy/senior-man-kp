"use client"
import CoverImage from "@/components/ui/CoverImage"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import PageIntro from "@/components/ui/PageIntro"
import Navbar from "@/components/layout/Navbar"
import Link from "next/link"
import { getCart, LicenseType } from "@/lib/cart"
import type { CheckoutItem } from "@/lib/checkout"
import type { CartEntry } from "@/lib/guest-client"
import { calculateDiscount, itemPrice } from "@/lib/discount"
import { loadPaystack } from "@/lib/paystack"

function genreColor(genre: string) {
  const map: Record<string, string> = {
    Afrobeat: "#1a0a2e",
    "Afro Fusion": "#0a1a2e",
    Trap: "#2e0a0a",
    "R&B": "#0a2e1a",
    Amapiano: "#2e1a0a",
    Drill: "#1a1a2e",
  }
  return map[genre] || "#111111"
}

export default function CheckoutPage() {
  const router = useRouter()

  const [items, setItems] = useState<CartEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedLicenses, setSelectedLicenses] = useState<
    Record<string, LicenseType>
  >({})
  const [form, setForm] = useState({ legalName: "", artistName: "", email: "" })
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    async function load() {
      const data = await getCart()
      setItems(data)
      const licenses: Record<string, LicenseType> = {}
      data.forEach((item) => {
        licenses[item.beat_id] = item.license_type
      })
      setSelectedLicenses(licenses)
      setLoading(false)
    }
    load().catch(() => { setError("Your cart could not be loaded Please try again"); setLoading(false) })
  }, [])

  const { subtotal, discount, total, freeItems } = calculateDiscount(
    items.map((item) => ({
      ...item,
      license_type: selectedLicenses[item.beat_id] || item.license_type,
    })),
  )

  // Save this checkout attempt as "pending" for abandoned-cart tracking,
  // debounced so it doesn't fire on every keystroke.
  useEffect(() => {
    if (!form.email.trim() || !form.email.includes("@") || items.length === 0)
      return

    const timer = setTimeout(() => {
      fetch("/api/checkout/save-pending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          items: items.map((item) => ({
            beat_id: item.beat_id,
            title: item.beats?.title,
            license_type: selectedLicenses[item.beat_id] || item.license_type,
            price: itemPrice({ ...item, license_type: selectedLicenses[item.beat_id] || item.license_type }),
          })),
          subtotal,
          discount,
          total,
        }),
      }).catch(() => {})
    }, 1500)

    return () => clearTimeout(timer)
  }, [form.email, items, selectedLicenses, subtotal, discount, total])

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  function handleLicenseChange(beatId: string, license: LicenseType) {
    setSelectedLicenses((prev) => ({ ...prev, [beatId]: license }))
  }

  async function handlePayment() {
    if (
      !form.legalName.trim() ||
      !form.artistName.trim() ||
      !form.email.trim()
    ) {
      setError("Please fill in your legal name, artist name, and email")
      return
    }
    setError("")
    setPaying(true)

    try {
      const normalizedEmail = form.email.trim().toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))
        throw new Error("Please enter a valid email address")
      const PaystackPop = await loadPaystack()
      const publicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY
      if (!publicKey) throw new Error("Payments are temporarily unavailable Please try again later")
      const response = await fetch("/api/checkout/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          name: form.artistName,
          legal_name: form.legalName,
          items: items.map((item) => ({
            beat_id: item.beat_id,
            license_type: selectedLicenses[item.beat_id] || item.license_type,
          })),
        }),
      })
      const order = await response.json()
      if (!response.ok)
        throw new Error(order.error || "Could not validate your order")
      if (Math.round(order.total * 100) !== Math.round(total * 100)) {
        setItems((previous) =>
          previous.map((item) => {
            const priced = order.items.find(
              (entry: CheckoutItem) => entry.beat_id === item.beat_id,
            )
            return priced
              ? {
                  ...item,
                  beats: {
                    ...item.beats,
                    [priced.license_type + "_price"]: priced.price,
                  },
                }
              : item
          }),
        )
        throw new Error(
          "A price has changed Please review the updated total and try again",
        )
      }
      const handler = new PaystackPop()
      handler.newTransaction({
        key: publicKey,
        email: normalizedEmail,
        amount: Math.round(order.total * 100),
        currency: "NGN",
        reference: order.reference,
        metadata: { checkout: order.checkout },
        onSuccess: (result: { reference: string }) => {
          router.push(
            "/beatstore/success?reference=" +
              encodeURIComponent(result.reference) +
              "&email=" +
              encodeURIComponent(normalizedEmail),
          )
        },
        onCancel: () => setPaying(false),
        onError: () => {
          setError("Payment could not start Please check your connection and try again")
          setPaying(false)
        },
      })
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not start payment Please try again",
      )
      setPaying(false)
    }
  }

  if (loading) {
    return (
      <main
        className="legacy-page checkout-page"
        style={{ backgroundColor: "var(--bg-void)", minHeight: "100vh" }}
      >
        <Navbar />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: "60vh",
            color: "var(--text-muted)",
            fontFamily: "var(--font-ui)",
            fontSize: "1rem",
          }}
        >
          Loading...
        </div>
      </main>
    )
  }

  if (items.length === 0) {
    return (
      <main
        className="legacy-page checkout-page"
        style={{ backgroundColor: "var(--bg-void)", minHeight: "100vh" }}
      >
        <Navbar />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "60vh",
            gap: "20px",
          }}
        >
          <p
            style={{
              color: "var(--text-muted)",
              fontFamily: "var(--font-ui)",
              fontSize: "1rem",
            }}
          >
            Your cart is empty
          </p>
          <Link
            href="/beatstore/beats"
            style={{
              color: "var(--gold)",
              fontFamily: "var(--font-ui)",
              textDecoration: "none",
              fontSize: "0.95rem",
            }}
          >
            ← Browse Store
          </Link>
        </div>
      </main>
    )
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "14px 18px",
    backgroundColor: "rgba(16,16,16,0.95)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "8px",
    color: "var(--text-primary)",
    fontSize: "1rem",
    fontFamily: "var(--font-ui)",
    outline: "none",
    boxSizing: "border-box",
  }

  const labelStyle: React.CSSProperties = {
    display: "block",
    color: "rgba(245,240,232,0.55)",
    fontSize: "0.72rem",
    fontFamily: "var(--font-mono)",
    letterSpacing: "0.15em",
    textTransform: "uppercase",
    marginBottom: "8px",
  }

  return (
    <main
      className="legacy-page checkout-page"
      style={{
        backgroundColor: "var(--bg-void)",
        minHeight: "100vh",
        paddingBottom: "120px",
      }}
    >
      <Navbar />

      <PageIntro
        title="Checkout"
        description="We’ll send your receipt and download link to this email"
      />

      <div className="checkout-content" style={{ padding: "40px 48px 0" }}>
        <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
          <div
            className="checkout-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 380px",
              gap: "40px",
              alignItems: "start",
            }}
          >
            {/* Left — Beat list + details form */}
            <div
              style={{ display: "flex", flexDirection: "column", gap: "32px" }}
            >
              {/* Beat list */}
              <div
                style={{
                  backgroundColor: "var(--bg-card)",
                  border: "1px solid rgba(255,255,255,0.07)",
                  borderRadius: "16px",
                  overflow: "hidden",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: "36px",
                    right: "36px",
                    height: "1px",
                    background:
                      "linear-gradient(90deg, transparent, rgba(201,168,76,0.3), transparent)",
                  }}
                />
                {items.map((item, i) => {
                  const beat = item.beats
                  const isFree = freeItems.includes(item.beat_id)
                  const currentLicense =
                    selectedLicenses[item.beat_id] || item.license_type

                  return (
                    <div
                      key={item.beat_id}
                      className="checkout-item-row"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "18px",
                        padding: "22px 28px",
                        borderBottom:
                          i < items.length - 1
                            ? "1px solid rgba(255,255,255,0.06)"
                            : "none",
                        flexWrap: "wrap",
                      }}
                    >
                      {/* Cover */}
                      <div
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "8px",
                          flexShrink: 0,
                          background: beat?.cover_url
                            ? "none"
                            : `linear-gradient(135deg, ${genreColor(beat?.genre)}, #0a0a0a)`,
                          overflow: "hidden",
                        }}
                      >
                        {beat?.cover_url && (
                          <CoverImage width={160} sizes="64px"
                            src={beat.cover_url}
                            alt={beat.title}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        )}
                      </div>

                      {/* Info */}
                      <div
                        className="checkout-item-info"
                        style={{ flex: 1, minWidth: 0 }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            marginBottom: "4px",
                            flexWrap: "wrap",
                          }}
                        >
                          <span
                            style={{
                              color: "var(--text-primary)",
                              fontSize: "1rem",
                              fontWeight: 700,
                              fontFamily: "var(--font-ui)",
                            }}
                          >
                            {beat?.title}
                          </span>
                          {isFree && (
                            <span
                              style={{
                                fontSize: "0.62rem",
                                padding: "3px 10px",
                                backgroundColor: "rgba(201,168,76,0.15)",
                                color: "var(--gold)",
                                borderRadius: "20px",
                                fontFamily: "var(--font-mono)",
                                fontWeight: 700,
                                letterSpacing: "0.1em",
                                flexShrink: 0,
                              }}
                            >
                              FREE
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            color: "var(--text-muted)",
                            fontSize: "0.82rem",
                            fontFamily: "var(--font-mono)",
                          }}
                        >
                          {beat?.genre} • {beat?.bpm} BPM
                        </div>
                      </div>

                      {/* License selector */}
                      <select
                        className="checkout-item-select"
                        aria-label={"License for " + beat?.title}
                        value={currentLicense}
                        onChange={(e) =>
                          handleLicenseChange(
                            item.beat_id,
                            e.target.value as LicenseType,
                          )
                        }
                        style={{
                          padding: "11px 16px",
                          backgroundColor: "var(--bg-elevated)",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: "8px",
                          color: "var(--text-secondary)",
                          fontSize: "0.9rem",
                          fontFamily: "var(--font-ui)",
                          outline: "none",
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        {(
                          [
                            "basic",
                            "premium",
                            "unlimited",
                            "exclusive",
                          ] as LicenseType[]
                        ).map((license) => (
                          <option key={license} value={license}>
                            {license.charAt(0).toUpperCase() + license.slice(1)}{" "}
                            — ₦
                            {itemPrice({
                              ...item,
                              license_type: license,
                            }).toLocaleString()}
                          </option>
                        ))}
                      </select>

                      {/* Price */}
                      <div
                        className="checkout-item-price"
                        style={{
                          color: isFree
                            ? "var(--text-muted)"
                            : "var(--text-primary)",
                          fontSize: "1rem",
                          fontWeight: 700,
                          fontFamily: "var(--font-ui)",
                          textDecoration: isFree ? "line-through" : "none",
                          minWidth: "90px",
                          textAlign: "right",
                          flexShrink: 0,
                        }}
                      >
                        ₦
                        {itemPrice({
                          ...item,
                          license_type: currentLicense,
                        }).toLocaleString()}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Your Details */}
              <div
                className="checkout-details"
                style={{
                  backgroundColor: "var(--bg-card)",
                  border: "1px solid rgba(255,255,255,0.07)",
                  borderRadius: "16px",
                  padding: "36px",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: "36px",
                    right: "36px",
                    height: "1px",
                    background:
                      "linear-gradient(90deg, transparent, rgba(201,168,76,0.3), transparent)",
                  }}
                />
                <h3
                  style={{
                    color: "var(--text-primary)",
                    fontSize: "1.15rem",
                    fontWeight: 700,
                    fontFamily: "var(--font-ui)",
                    marginBottom: "8px",
                  }}
                >
                  Your Details
                </h3>
                <p
                  style={{
                    color: "rgba(245,240,232,0.55)",
                    fontSize: "0.9rem",
                    fontFamily: "var(--font-ui)",
                    marginBottom: "28px",
                    lineHeight: 1.7,
                  }}
                >
                  Your legal name goes on the license agreement; your artist
                  name goes in our emails
                </p>

                {error && (
                  <div
                    role="alert"
                    style={{
                      backgroundColor: "rgba(255,50,50,0.08)",
                      border: "1px solid rgba(255,50,50,0.2)",
                      borderRadius: "8px",
                      padding: "14px 18px",
                      marginBottom: "20px",
                      color: "#ff6b6b",
                      fontSize: "0.9rem",
                      fontFamily: "var(--font-ui)",
                    }}
                  >
                    {error}
                  </div>
                )}

                {/* Section 1 — Legal Name */}
                <div style={{ marginBottom: "8px" }}>
                  <div
                    style={{
                      color: "var(--gold)",
                      fontSize: "0.68rem",
                      fontFamily: "var(--font-mono)",
                      letterSpacing: "0.18em",
                      textTransform: "uppercase",
                      fontWeight: 700,
                      marginBottom: "16px",
                    }}
                  >
                    Legal Information
                  </div>
                  <label htmlFor="legalName" style={labelStyle}>
                    Full Name (Legal)
                  </label>
                  <input
                    id="legalName"
                    maxLength={100}
                    autoComplete="name"
                    name="legalName"
                    value={form.legalName}
                    onChange={handleChange}
                    placeholder="Your full legal name"
                    style={inputStyle}
                  />
                  <p
                    style={{
                      color: "rgba(245,240,232,0.4)",
                      fontSize: "0.8rem",
                      fontFamily: "var(--font-ui)",
                      marginTop: "8px",
                    }}
                  >
                    Used for your official license agreement
                  </p>
                </div>

                {/* Divider */}
                <div
                  style={{
                    height: "1px",
                    backgroundColor: "rgba(255,255,255,0.07)",
                    margin: "28px 0",
                  }}
                />

                {/* Section 2 — Artist Name + Email */}
                <div>
                  <div
                    style={{
                      color: "var(--gold)",
                      fontSize: "0.68rem",
                      fontFamily: "var(--font-mono)",
                      letterSpacing: "0.18em",
                      textTransform: "uppercase",
                      fontWeight: 700,
                      marginBottom: "16px",
                    }}
                  >
                    Artist Information
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "16px",
                    }}
                  >
                    <div>
                      <label htmlFor="artistName" style={labelStyle}>
                        Artist Name
                      </label>
                      <input
                        id="artistName"
                        maxLength={100}
                        autoComplete="nickname"
                        name="artistName"
                        value={form.artistName}
                        onChange={handleChange}
                        placeholder="How you're known publicly"
                        style={inputStyle}
                      />
                      <p
                        style={{
                          color: "rgba(245,240,232,0.4)",
                          fontSize: "0.8rem",
                          fontFamily: "var(--font-ui)",
                          marginTop: "8px",
                        }}
                      >
                        We’ll address you by this name in your confirmation
                        email
                      </p>
                    </div>
                    <div>
                      <label htmlFor="email" style={labelStyle}>
                        Email
                      </label>
                      <input
                        id="email"
                        maxLength={254}
                        autoComplete="email"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        placeholder="you@example.com"
                        type="email"
                        style={inputStyle}
                      />
                      <p
                        style={{
                          color: "rgba(245,240,232,0.4)",
                          fontSize: "0.8rem",
                          fontFamily: "var(--font-ui)",
                          marginTop: "8px",
                        }}
                      >
                        Your download links will be sent here immediately after
                        payment
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right — Order Summary */}
            <div
              className="checkout-summary"
              style={{
                backgroundColor: "var(--bg-card)",
                border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: "16px",
                padding: "36px",
                position: "sticky",
                top: "96px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: "36px",
                  right: "36px",
                  height: "1px",
                  background:
                    "linear-gradient(90deg, transparent, rgba(201,168,76,0.3), transparent)",
                }}
              />

              <h3
                style={{
                  color: "var(--text-primary)",
                  fontSize: "1.2rem",
                  fontWeight: 700,
                  fontFamily: "var(--font-ui)",
                  marginBottom: "28px",
                }}
              >
                Order Summary
              </h3>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                  marginBottom: "24px",
                }}
              >
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <span
                    style={{
                      color: "rgba(245,240,232,0.6)",
                      fontSize: "0.95rem",
                      fontFamily: "var(--font-ui)",
                    }}
                  >
                    Subtotal ({items.length} beat{items.length !== 1 ? "s" : ""}
                    )
                  </span>
                  <span
                    style={{
                      color: "var(--text-primary)",
                      fontSize: "0.95rem",
                      fontFamily: "var(--font-ui)",
                      fontWeight: 600,
                    }}
                  >
                    ₦{subtotal.toLocaleString()}
                  </span>
                </div>

                {discount > 0 && (
                  <div
                    style={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <span
                      style={{
                        color: "var(--gold)",
                        fontSize: "0.95rem",
                        fontFamily: "var(--font-ui)",
                      }}
                    >
                      Bundle Discount
                    </span>
                    <span
                      style={{
                        color: "var(--gold)",
                        fontSize: "0.95rem",
                        fontFamily: "var(--font-ui)",
                        fontWeight: 600,
                      }}
                    >
                      −₦{discount.toLocaleString()}
                    </span>
                  </div>
                )}

                <div
                  style={{
                    height: "1px",
                    backgroundColor: "rgba(255,255,255,0.07)",
                    margin: "4px 0",
                  }}
                />

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      color: "var(--text-primary)",
                      fontSize: "1.1rem",
                      fontWeight: 700,
                      fontFamily: "var(--font-ui)",
                    }}
                  >
                    Total
                  </span>
                  <span
                    style={{
                      color: "var(--gold)",
                      fontSize: "1.4rem",
                      fontWeight: 800,
                      fontFamily: "var(--font-ui)",
                    }}
                  >
                    ₦{total.toLocaleString()}
                  </span>
                </div>
              </div>

              {discount > 0 && (
                <div
                  style={{
                    padding: "14px 18px",
                    backgroundColor: "rgba(201,168,76,0.08)",
                    border: "1px solid rgba(201,168,76,0.2)",
                    borderRadius: "10px",
                    marginBottom: "20px",
                  }}
                >
                  <span
                    style={{
                      color: "var(--gold)",
                      fontSize: "0.9rem",
                      fontFamily: "var(--font-ui)",
                      fontWeight: 600,
                    }}
                  >
                    🎉 You saved ₦{discount.toLocaleString()} with a bundle
                    deal!
                  </span>
                </div>
              )}

              <button
                onClick={handlePayment}
                disabled={paying}
                style={{
                  width: "100%",
                  padding: "17px",
                  background: paying
                    ? "var(--bg-elevated)"
                    : "linear-gradient(135deg, #C9A84C, #F5D98B)",
                  border: "none",
                  borderRadius: "8px",
                  cursor: paying ? "not-allowed" : "pointer",
                  color: paying ? "var(--text-muted)" : "#000",
                  fontSize: "0.95rem",
                  fontWeight: 700,
                  fontFamily: "var(--font-ui)",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "16px",
                }}
              >
                {paying ? "Processing..." : `Pay ₦${total.toLocaleString()}`}
              </button>

              <Link
                href="/beatstore/cart"
                style={{
                  display: "block",
                  textAlign: "center",
                  color: "rgba(245,240,232,0.5)",
                  fontSize: "0.9rem",
                  fontFamily: "var(--font-ui)",
                  textDecoration: "none",
                }}
              >
                ← Back to Cart
              </Link>

              <div
                style={{
                  marginTop: "24px",
                  paddingTop: "24px",
                  borderTop: "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <p
                  style={{
                    color: "rgba(245,240,232,0.4)",
                    fontSize: "0.82rem",
                    fontFamily: "var(--font-ui)",
                    lineHeight: 1.7,
                    textAlign: "center",
                  }}
                >
                  🔒 Secure payment handled by Paystack
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .checkout-grid { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 768px) {
          .checkout-hero {
            padding: 90px 20px 32px !important;
          }
          .checkout-content {
            padding: 32px 16px 0 !important;
          }
          .checkout-item-row {
            padding: 16px !important;
            gap: 12px !important;
          }
          .checkout-item-select {
            order: 3;
            flex: 1 1 100% !important;
            width: 100% !important;
            margin-top: 6px !important;
            font-size: 0.85rem !important;
          }
          .checkout-item-price {
            order: 4;
            flex: 1 1 100% !important;
            text-align: left !important;
            min-width: 0 !important;
            margin-top: 2px !important;
          }
          .checkout-details {
            padding: 24px !important;
          }
          .checkout-summary {
            padding: 24px !important;
            position: static !important;
          }
        }
      `}</style>
    </main>
  )
}

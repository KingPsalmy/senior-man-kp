"use client"
import Image from "next/image"
import { mediaAssets } from "@/lib/media-assets"
import Link from "next/link"
import { ArrowUpRight, ArrowRight } from "lucide-react"
const socials = [
  { href: "https://instagram.com/kingpsalmy_", label: "Instagram" },
  { href: "https://youtube.com/@kingpsalmy", label: "YouTube" },
  { href: "https://x.com/kingpsalmy_", label: "X" },
  { href: "https://tiktok.com/@kingpsalmy_", label: "TikTok" },
  { href: "https://discord.gg/uRmK38EgcD", label: "Discord" },
]
export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Image unoptimized width={1024} height={1024} src={mediaAssets["logo-white"]} alt="Senior Man KP" />
            <p>Senior Man KP</p>
          </div>
          <div>
            <h3>Explore</h3>
            <Link prefetch={false} href="/beatstore/beats">Beat catalog</Link>
            <Link prefetch={false} href="/beatstore/licensing">License options</Link>
            <Link prefetch={false} href="/beatstore/favorites">Saved beats</Link>
          </div>
          <div>
            <h3>Support</h3>
            <Link prefetch={false} href="/beatstore/my-downloads">My downloads</Link>
            <Link prefetch={false} href="/beatstore/faq">KP Bot & FAQs</Link>
            <Link prefetch={false} href="/beatstore/contact">
              Contact <ArrowUpRight size={13} />
            </Link>
          </div>
          <div className="footer-contact">
            <h3>Custom beats &amp; collaborations</h3>
            <a href="mailto:contact@seniormankp.com">
              Email KP <ArrowRight size={16} />
            </a>
          </div>
        </div>
        <div className="footer-socials">
          {socials.map((s) => (
            <a
              href={s.href}
              key={s.label}
              target="_blank"
              rel="noopener noreferrer"
            >
              {s.label}
              <ArrowUpRight size={13} />
            </a>
          ))}
        </div>
        <div className="footer-bottom">
          <span>
          © {new Date().getFullYear()} Senior Man KP
          </span>
          <div>
            <Link prefetch={false} href="/beatstore/terms">Terms of use</Link>
            <Link prefetch={false} href="/beatstore/privacy">Privacy</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

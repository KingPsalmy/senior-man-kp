import type { Metadata } from "next"
import "./globals.css"
import SiteChrome from "@/components/layout/SiteChrome"
import "./platform.css"
import { siteUrl } from "@/lib/site-metadata"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Senior Man KP — Official Beat Store",
  description:
    "Premium beats by Senior Man KP. Browse, preview and license cinematic Afro-fusion instrumentals.",
  keywords: [
    "beats",
    "afrobeats",
    "afro-fusion",
    "buy beats",
    "Senior Man KP",
    "Nigerian producer",
  ],
  openGraph: {
    title: "Senior Man KP — Official Beat Store",
    description: "Premium beats by Senior Man KP",
    type: "website",
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      </head>
      <body>
        {children}
        <SiteChrome />

      </body>
    </html>
  )
}

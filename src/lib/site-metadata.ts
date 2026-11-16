import type { Metadata } from "next"

export const siteUrl = "https://www.seniormankp.com"

export function pageMetadata(title: string, description: string, path: string, image = "/hero-pic-left-2.png", index = true): Metadata {
  const fullTitle = `${title} | Senior Man KP`
  return {
    title: fullTitle,
    description,
    alternates: { canonical: `${siteUrl}${path}` },
    robots: { index, follow: index },
    openGraph: { title: fullTitle, description, url: `${siteUrl}${path}`, siteName: "Senior Man KP", type: "website", images: [{ url: image, alt: title }] },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [image] },
  }
}

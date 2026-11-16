import { pageMetadata } from "@/lib/site-metadata"

export const metadata = pageMetadata("Your favorites", "Return to the beats you saved", "/beatstore/favorites", undefined, false)

export default function Layout({ children }: { children: React.ReactNode }) { return children }

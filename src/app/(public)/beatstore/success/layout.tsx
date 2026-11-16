import { pageMetadata } from "@/lib/site-metadata"

export const metadata = pageMetadata("Your order", "View your payment and download status", "/beatstore/success", undefined, false)

export default function Layout({ children }: { children: React.ReactNode }) { return children }

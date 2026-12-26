import { NextRequest, NextResponse } from "next/server"
import { adminUser } from "@/lib/admin-auth"

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  // Only the empty sign-in shell and its static assets are public.
  if (["/admin/login", "/admin/auth/callback", "/admin/studio.html", "/admin/studio.js",
    "/admin/inbox.js", "/admin/studio.css", "/admin/sw.js", "/admin/studio.webmanifest",
    "/admin/kp-192.png", "/admin/kp-512.png", "/admin/kp-face-v2-192.png", "/admin/kp-face-v2-512.png"].includes(pathname)) {
    return NextResponse.next()
  }

  if (pathname.startsWith("/admin")) {
    const user = await adminUser(req)
    if (!user) return NextResponse.redirect(new URL("/admin/login", req.url))
    const response = NextResponse.next()
    response.headers.set("Cache-Control", "private, no-store")
    return response
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/admin/:path*"],
}

import { createElement } from "react"
import Script from "next/script"
import AdminSidebar from "@/components/admin/AdminSidebar"

export default function InboxPage() {
  return (
    <main className="admin-screen" style={{ minHeight: "100vh", display: "flex" }}>
      <AdminSidebar />
      <div className="admin-main" style={{ flex: 1 }}>
        <h1 style={{ marginBottom: "24px" }}>Inbox</h1>
        <Script src="/admin/inbox.js" />
        {createElement("studio-inbox", { dashboard: "" }, "Loading messages…")}
      </div>
    </main>
  )
}

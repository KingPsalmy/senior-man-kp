"use client"
import { usePathname } from "next/navigation"
import { KPLauncher } from "@/app/(public)/beatstore/faq/KPBot"
import Footer from "./Footer"
import PlayerWrapper from "@/components/player/PlayerWrapper"
import { StageEntranceTransition } from "@/components/entrance/StageEntrance"
import { isStorePath } from "@/lib/store-routes"
export default function SiteChrome() {
  const path = usePathname()
  const inStore = isStorePath(path)
  if (path.startsWith("/admin")) return null
  return (
    <>
      <StageEntranceTransition />
      <div hidden={!inStore}><PlayerWrapper /></div>
      {inStore && path !== "/beatstore/faq" && <KPLauncher />}
      {inStore && <Footer />}
    </>
  )
}

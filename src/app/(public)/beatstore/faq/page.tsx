import Link from "next/link"
import Navbar from "@/components/layout/Navbar"
import { Plus, ChevronDown } from "lucide-react"
import KPBot from "./KPBot"
import { groups, topics } from "@/lib/store-help"

export default function FAQPage() {
  return (
    <main className="kp-help-page">
      <Navbar />
      <div className="container kp-support">
        <KPBot />
        <nav className="kp-shortcuts" aria-label="Store support">
          <Link href="/beatstore/licensing">Compare licenses ↗</Link>
          <Link href="/beatstore/my-downloads">My downloads ↗</Link>
          <Link href="/beatstore/contact">Contact KP ↗</Link>
        </nav>
        <details className="kp-directory">
          <summary>Browse all answers <ChevronDown size={20}/></summary>
          {groups.map((group,i) => (
            <section className="faq-group" id={"faq-" + i} key={group}>
              <h2>{group}</h2>
              {topics.filter(q => q.group === group).map(q => (
                <details className="faq-item" key={q.question}>
                  <summary>{q.question}<Plus size={18} /></summary>
                  <p>{q.answer}<br /><Link href={q.href}>{q.link} ↗</Link></p>
                </details>
              ))}
            </section>
          ))}
        </details>
      </div>
    </main>
  )
}

import Link from "next/link"
import Navbar from "@/components/layout/Navbar"
import PageIntro from "@/components/ui/PageIntro"
import { ArrowUpRight, Plus } from "lucide-react"
import KPBot from "./KPBot"
import { groups, topics } from "@/lib/store-help"
import "./help.css"

export default function FAQPage() {
  return (
    <main>
      <Navbar />
      <PageIntro
        title="Help"
      />
      <div className="container section faq-layout">
        <aside>
          <span className="eyebrow">Frequently asked questions</span>
          <nav>
            {groups.map((group, i) => (
              <a key={group} href={"#faq-" + i}>
                {group}
                <ArrowUpRight size={15} />
              </a>
            ))}
          </nav>
          <div className="surface-panel">
            <h3>Still have a question?</h3>
            <Link className="text-link" href="/beatstore/contact">
              Get in touch
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </aside>
        <section>
          <KPBot />
          {groups.map((group, i) => (
            <div className="faq-group" id={"faq-" + i} key={group}>
              <h2>{group}</h2>
              {topics
                .filter((q) => q.group === group)
                .map((q) => (
                  <details className="faq-item" key={q.question}>
                    <summary>
                      {q.question}
                      <Plus size={18} />
                    </summary>
                    <p>{q.answer}</p>
                  </details>
                ))}
            </div>
          ))}
        </section>
      </div>
    </main>
  )
}

// Shared by the dashboard and the lightweight Studio shell. All private data is fetched after sign-in.
(function () {
  "use strict"
  if (customElements.get("studio-inbox")) return
  const node = (tag, value, cls) => {
    const el = document.createElement(tag)
    if (value) el.textContent = value
    if (cls) el.className = cls
    return el
  }
  const when = value => new Date(value).toLocaleString("en-GB", {
    day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit"
  })
  function action(label, run, cls) {
    const button = node("button", label, cls)
    button.type = "button"
    button.onclick = run
    return button
  }
  const css = `
    :host{display:block;color:#f3f2e9;font:15px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
    :host([dashboard]){max-width:920px;background:#121b15;border:1px solid #314035;padding:clamp(14px,3vw,32px);border-radius:14px;margin:auto}
    *{box-sizing:border-box}
    button,textarea{color:inherit;font:inherit;border:1px solid #3a4b3f;background:#121b15;border-radius:9px}
    button{min-height:44px;padding:9px 15px;font-weight:600;font-size:14px;cursor:pointer}
    button:hover{background:#1e3024}
    button:disabled{opacity:.55;cursor:default}
    :focus-visible{outline:2px solid #e9c479;outline-offset:2px}
    .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
    .item{width:100%;display:block;text-align:left;border:none;border-top:1px solid #314035;border-radius:0;padding:16px 0;font-size:16px}
    .item strong{flex:1;min-width:100px}
    .item.new strong:before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:#e7c681;margin:0 8px 2px 0}
    .item:hover{background:#19271f}
    time,.muted,small{color:#b3c4b7;font-size:13px;font-weight:400;display:block}
    .preview{display:block;font-size:14px;font-weight:400;color:#d6dfd7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:5px}
    h3{margin:18px 0 0;font-size:20px;line-height:1.3}
    p{margin:12px 0;white-space:pre-wrap}
    article{border-top:1px solid #314035;padding:14px 0}
    .out{background:#1a2920;border:1px solid #34483a;border-radius:12px;padding:14px;margin:12px 0 12px 6%}
    .out strong,.link,label{color:#f0ce88;font-weight:600;font-size:14px}
    .link{border:none;padding:8px 0;background:none}
    textarea{display:block;width:100%;padding:12px;margin:8px 0;resize:vertical;min-height:118px;background:#0b110d;font-size:16px}
    .send,.send:hover{background:#edcb84;color:#131911;border:0}
    .notice{color:#edcb84;margin:10px 0;font-size:14px}
    .notice:empty{display:none}
    form{margin-top:20px}
  `
  class StudioInbox extends HTMLElement {
    constructor() {
      super()
      this.attachShadow({ mode:"open" })
      this.offset = 0
    }
    connectedCallback() {
      this.main = node("div")
      this.shadowRoot.replaceChildren(node("style", css), this.main)
      this.load(this.getAttribute("message-id"))
    }
    disconnectedCallback() {
      if (this.controller) this.controller.abort()
      this.shadowRoot.replaceChildren()
      this.main = null
    }
    async api(values) {
      if (this.controller) this.controller.abort()
      const controller = this.controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 25000)
      let response, result
      this.dispatchEvent(new CustomEvent("studio-activity", { detail: 1 }))
      try {
        response = await fetch("/api/admin/studio", {
          method:"POST", credentials:"same-origin", cache:"no-store", signal:controller.signal,
          headers:{"Content-Type":"application/json"}, body:JSON.stringify({ action:"inbox", ...values })
        })
        result = await response.json()
      } catch {
        throw new Error("Check your connection and try again")
      } finally {
        clearTimeout(timer)
        this.dispatchEvent(new CustomEvent("studio-activity", { detail: -1 }))
      }
      if (response.status === 401 || response.status === 403) {
        this.shadowRoot.replaceChildren()
        this.dispatchEvent(new Event("session-ended"))
        if (this.hasAttribute("dashboard")) location.replace("/admin/login")
      }
      if (!response.ok) throw new Error(result.error || "Inbox unavailable")
      return result
    }
    async load(id) {
      const main = this.main
      main.replaceChildren(node("p", "Loading…", "muted"))
      try {
        const data = await this.api(id ? { operation:"open", id } : { operation:"list", offset:this.offset })
        if (this.main !== main) return
        main.replaceChildren()
        if (id) {
          this.thread(data)
          this.dispatchEvent(new Event("inbox-read"))
        } else this.list(data)
      } catch (err) {
        main.replaceChildren(node("p", err.message, "notice"), action("Try again", () => this.load(id)))
        if (id) main.append(action("All messages", () => this.load()))
      }
    }
    list(data) {
      const bar = node("div", "", "row")
      const unread = data.rows.filter(r => !r.read_at).length
      bar.append(node("small", unread ? unread + " unread on this page" : "Contact messages"),
        action("Refresh", () => this.load(), "link"))
      this.main.append(bar)
      if (!data.rows.length) this.main.append(node("p", "No messages yet"))
      data.rows.forEach(row => {
        const item = action("", () => this.load(row.id), row.read_at ? "item" : "item new")
        const header = node("span", "", "row")
        header.append(node("strong", row.name), node("time", when(row.created_at)))
        item.append(header, node("span", row.email, "muted"), node("span", row.preview, "preview"))
        if (!row.read_at) item.setAttribute("aria-label", "Unread message from " + row.name)
        this.main.append(item)
      })
      const page = node("div", "", "row")
      if (this.offset) page.append(action("← Newer", () => { this.offset -= 20; this.load() }))
      if (data.more) page.append(action("Older →", () => { this.offset += 20; this.load() }))
      this.main.append(page)
    }
    thread({ message, replies }) {
      const main = this.main
      const back = action("← All messages", () => {
        if (location.hash.startsWith("#message/")) location.hash = "inbox"
        else this.load()
      }, "link")
      const heading = node("h3", message.name)
      heading.tabIndex = -1
      const incoming = node("article")
      incoming.append(node("time", when(message.created_at)), node("p", message.message))
      main.append(back, heading, node("p", message.email, "muted"), incoming)
      heading.focus({preventScroll:true})
      if (heading.getBoundingClientRect().top < 0) back.scrollIntoView()
      const history = node("div")
      main.append(history)
      const form = node("form")
      const label = node("label", "Reply by email")
      const field = node("textarea")
      field.id = label.htmlFor = "reply"
      field.maxLength = 5000
      field.required = true
      field.placeholder = "Write your reply"
      const bar = node("div", "", "row")
      const send = node("button", "Send reply", "send")
      send.type = "submit"
      send.disabled = true
      const status = node("div", "", "notice")
      status.setAttribute("role", "status")
      bar.append(node("small", "Senior Man KP - Studio"), send)
      form.append(label, field, bar, status)
      main.append(form)
      let busy = false
      const show = () => {
        history.replaceChildren()
        replies.forEach(reply => {
          const out = node("article", "", "out")
          out.append(node("strong", "You"), node("time", reply.sent_at ? "Sent · " + when(reply.sent_at) : "Sending unconfirmed"),
            node("p", reply.body))
          if (!reply.sent_at) out.append(action("Retry reply", () => submit(reply, false), "link"))
          history.append(out)
        })
      }
      show()
      field.oninput = () => { send.disabled = busy || !field.value.trim() }
      async function submit(reply, composing) {
        if (busy) return
        busy = true
        send.disabled = back.disabled = field.disabled = true
        status.textContent = "Sending…"
        try {
          const result = await request({ operation:"reply", id:message.id, replyId:reply.id, body:reply.body })
          const existing = replies.findIndex(item => item.id === reply.id)
          if (existing === -1) replies.push(result.reply)
          else replies[existing] = result.reply
          show()
          if (composing || field.value.trim() === reply.body) field.value = ""
          status.textContent = "Reply sent"
        } catch (err) { status.textContent = err.message }
        finally {
          busy = false
          back.disabled = field.disabled = false
          field.oninput()
        }
      }
      const request = values => this.api(values)
      let last
      form.onsubmit = event => {
        event.preventDefault()
        const body = field.value.trim()
        if (!body || busy) return
        if (!last || last.body !== body) last = replies.find(r => !r.sent_at && r.body === body) || { id:crypto.randomUUID(), body }
        submit(last, true).then(() => { if (!field.value) last = null })
      }
    }
  }
  customElements.define("studio-inbox", StudioInbox)
})()

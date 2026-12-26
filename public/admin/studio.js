// This entry point runs without the Next.js client runtime on older phones.
(function () {
  "use strict"
  const el = id => document.getElementById(id)
  const supported = window.isSecureContext && "serviceWorker" in navigator &&
    "PushManager" in window && "Notification" in window
  let registration, subscription, current, installPrompt, working = false, generation = 0
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  const installHelp = appleMobile
    ? "In Safari, tap Share → Add to Home Screen, then open KP Beat Store from your Home Screen"
    : "In Chrome, open the ⋮ menu and choose Install app or Add to Home screen"
  el("help").textContent = installHelp
  const order = new URLSearchParams(location.search).get("order")
  let destination = order && /^[a-z0-9-]{1,64}$/i.test(order) ? order : null
  const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone
  el("installation").hidden = !!installed()
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault()
    installPrompt = event
    el("installation").hidden = false
  })
  window.addEventListener("appinstalled", () => { el("installation").hidden = true })
  el("install").onclick = async () => {
    if (!installPrompt) { el("help").hidden = !el("help").hidden; return }
    const prompt = installPrompt
    installPrompt = null
    try { await prompt.prompt() } catch { el("help").hidden = false }
  }
  // A refresh can overlap a view or inbox request. End the pulse only when
  // the last request settles, including failures, timeouts and cancellations.
  let pending = 0
  function activity(delta) {
    pending += delta
    document.body.toggleAttribute("data-loading", pending > 0)
    document.querySelector("main").setAttribute("aria-busy", String(pending > 0))
  }
  async function call(action, values) {
    activity(1)
    try { return await studioRequest(action, values) }
    finally { activity(-1) }
  }
  async function studioRequest(action, values) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 20000)
    const response = await fetch(action === "code" || action === "verify" ? "/api/admin/session" : "/api/admin/studio", {
      signal: controller.signal, method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action }, values))
    }).catch(() => { throw new Error("Check your connection and try again") })
      .finally(() => clearTimeout(timer))
    const result = await response.json()
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) showLogin()
      throw new Error(result.error || "Check your connection and try again")
    }
    return result
  }
  function showLogin(waiting = false) {
    generation++
    current = null
    clearView()
    el("unread").textContent = ""
    el("feedback").textContent = ""
    el("home").hidden = true
    el("latest").textContent = el("sales").textContent = el("history").textContent = el("selection").textContent = ""
    el("selected").hidden = true
    el("login").hidden = waiting === true
    el("status").textContent = ""
  }
  function render(id, entries, empty) {
    const container = el(id)
    container.textContent = ""
    if (!entries.length) {
      const message = document.createElement("p")
      message.textContent = empty
      container.appendChild(message)
    }
    entries.forEach(item => {
      const isMessage = item.kind === "message"
      const row = document.createElement(isMessage || item.order_id ? "a" : "div")
      row.className = "entry"
      if (item.order_id) row.href = "#sale/" + encodeURIComponent(item.order_id)
      if (isMessage) row.href = "#message/" + encodeURIComponent(item.id)
      const title = document.createElement("strong")
      title.textContent = item.title + (isMessage || item.order_id ? " ↗" : "")
      const text = document.createElement("p")
      text.textContent = item.body
      const when = document.createElement("time")
      when.textContent = new Date(item.created_at).toLocaleString("en-GB", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" })
      row.append(title, text)
      if (item.created_at) row.appendChild(when)
      container.appendChild(row)
    })
  }
  function paint(data) {
    current = data
    el("unread").hidden = !data.unread
    el("unread").textContent = data.unread ? data.unread + " new" : ""
    el("status").textContent = ""
    el("home").hidden = false
    el("login").hidden = true
    el("retry").hidden = true
    el("toggle").hidden = el("test").hidden = el("digest").hidden = true
    let note = "Sales, messages, favorites and delivery issues"
    if (!data.ready) note = "Studio alerts are temporarily unavailable · Refresh to try again"
    else if (!data.key) note = "Add the Studio push keys in Cloudflare to enable notifications"
    else if (appleMobile && !installed()) note = installHelp
    else if (!supported || !registration) note = "Push is unavailable here · Activity refreshes every minute while open"
    else if (Notification.permission === "denied") note = "Allow notifications in your browser’s site settings and refresh"
    else {
      const enabled = data.enabled && subscription && Notification.permission === "granted"
      el("toggle").hidden = false
      el("toggle").textContent = enabled ? "Turn off alerts" : "Enable notifications"
      el("test").hidden = el("digest").hidden = !enabled
      el("daily").checked = !!data.daily
      if (enabled) note = "On for this device"
    }
    el("permission").textContent = note
    const sales = data.orders.map(row => ({
      title: "₦" + Number(row.total).toLocaleString("en-NG"),
      body: row.items.map(item => item.title + " · " + item.license_type).join(", "),
      order_id: row.id, created_at: row.created_at
    }))
    // Keep notification taps in the lightweight app even on pre-Next.js browsers.
    el("selected").hidden = !destination
    if (destination) {
      const selected = sales.concat(data.alerts).find(item => String(item.order_id) === destination)
      render("selection", selected ? [selected] : [], "This sale is no longer in recent activity")
    }
    el("featured").hidden = !!destination
    render("latest", sales.slice(0, 1), "No paid orders yet")
    el("earlier").hidden = sales.length < 2
    render("sales", sales.slice(1), "")
    render("history", data.alerts, "No activity yet")
  }
  async function refresh() {
    const request = ++generation
    const endpoint = subscription && subscription.endpoint
    const data = await call("summary", { endpoint })
    if (request !== generation) return
    // The service worker may finish restoring this device during the first request.
    if (!endpoint && subscription) return refresh()
    paint(data)
    if (location.hash && !activeView) openView()
  }
  function fail(error) {
    el("status").textContent = error.message || "Check your connection and try again"
    el("retry").hidden = false
  }
  function refreshSafely() {
    if (!working) return refresh().catch(error => {
      if (!el("login").hidden && error.message === "Sign in to Studio Manager") return
      fail(error)
    })
  }
  el("signin").onsubmit = async event => {
    event.preventDefault()
    const form = event.currentTarget
    const button = form.querySelector("button")
    button.disabled = true
    el("status").textContent = "Signing in…"
    try {
      if (form.elements.code.disabled) {
        await call("code", { email: form.elements.email.value })
        form.elements.email.readOnly = true
        el("codeLabel").hidden = el("resetCode").hidden = false
        form.elements.code.disabled = false
        form.elements.code.required = true
        button.textContent = "Sign in"
        el("status").textContent = "Check your email for an 8-digit code. It expires in 10 minutes"
        form.elements.code.focus()
        return
      }
      await call("verify", { code: form.elements.code.value })
      await refresh()
    } catch (error) { fail(error) }
    finally { form.elements.code.value = ""; button.disabled = false }
  }
  el("resetCode").onclick = () => location.replace("/admin/studio.html")
  function keyBytes(key) {
    const raw = atob((key + "=".repeat((4 - key.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/"))
    return Uint8Array.from(raw, char => char.charCodeAt(0))
  }
  async function change(action) {
    if (working || !current) return
    working = true
    generation++
    const buttons = ["toggle","daily","test","logout"]
    buttons.forEach(id => { el(id).disabled = true })
    el("feedback").textContent = ""
    try {
      if (action === "logout" || (action === "toggle" && current.enabled)) {
        const endpoint = subscription && subscription.endpoint
        if (subscription) {
          await subscription.unsubscribe().catch(() => false)
          subscription = null
        }
        await call(action === "logout" ? "logout" : "disable", { endpoint })
        if (action === "logout") { showLogin(); location.replace("/admin/studio.html"); return }
      } else if (action === "test") {
        await call("test", { endpoint: subscription.endpoint })
        el("feedback").textContent = "Test accepted by the push service · Check your notification tray"
      } else {
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission()
        if (permission !== "granted") throw new Error("Allow notifications in your browser to receive alerts")
        if (!subscription) subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true, applicationServerKey: keyBytes(current.key)
        })
        await call("enable", { subscription: subscription.toJSON(), daily: el("daily").checked })
      }
      await refresh()
    } catch (error) {
      if (current) { paint(current); el("feedback").textContent = error.message || "Try again" }
      else fail(error)
    } finally { working = false; buttons.forEach(id => { el(id).disabled = false }) }
  }
  el("refresh").onclick = el("retry").onclick = refreshSafely
  el("dismiss").onclick = () => {
    destination = null
    el("selected").hidden = true
    el("featured").hidden = false
    history.replaceState(null, "", location.pathname)
  }
  el("toggle").onclick = () => change("toggle")
  el("daily").onchange = () => change("daily")
  el("test").onclick = () => change("test")
  el("logout").onclick = () => change("logout")
  window.addEventListener("pageshow", event => { if (event.persisted) { showLogin(true); refreshSafely() } })
  document.addEventListener("visibilitychange", () => { if (!document.hidden && current) refreshSafely() })
  setInterval(() => { if (!document.hidden && current) refreshSafely() }, 60000)
  let viewRequest = 0, activeView = "", offset = 0
  const titles = { inbox:"Inbox", message:"Inbox", overview:"Dashboard", library:"Beat library", purchases:"Purchases", customers:"Customers", sold:"Sold beats", sale:"Paid order" }
  const money = value => "₦" + Number(value).toLocaleString("en-NG")
  function clearView() {
    viewRequest++
    activeView = ""
    el("browse").hidden = true
    el("results").textContent = ""
    document.querySelectorAll("nav a").forEach(link => link.removeAttribute("aria-current"))
  }
  function viewEntries(view, data) {
    if (view === "overview") {
      const stats = data.stats
      return [{title:money(stats.revenue),body:"Revenue"}, {title:stats.orders,body:"Paid orders"},
        {title:stats.customers,body:"Customers"}, {title:stats.published,body:"Published beats"}]
    }
    return data.rows.map(row => {
      const created_at = row.created_at || row.latest
      if (view === "library") return { title:row.title, created_at,
        body:[row.is_exclusive_sold ? "Sold exclusively" : row.is_published ? "Published" : "Draft", row.genre, row.bpm && row.bpm + " BPM"].filter(Boolean).join(" · ") }
      if (view === "customers") return {title:row.buyer, created_at, body:money(row.spent) + " · " + row.purchases + (row.purchases === 1 ? " order" : " orders")}
      if (view === "sold") return { title:row.beats && row.beats.title || "Beat", body:row.license_type + " · " + money(row.amount_paid), created_at }
      const details = row.items.map(item => item.title + " · " + item.license_type)
      if (view === "sale" && Number(row.discount)) details.push("Discount " + money(row.discount))
      if (row.email) details.push(row.email)
      return { title:money(row.total), body:details.join("\n"), created_at, order_id:view === "purchases" ? row.id : null }
    })
  }
  async function openView(page = 0) {
    clearView()
    if (!current) return
    const parts = location.hash.slice(1).split("/")
    const view = parts[0]
    if (!Object.prototype.hasOwnProperty.call(titles, view)) {
      if (view === "home") window.scrollTo(0,0)
      if (view === "settings") el("settings").scrollIntoView()
      return
    }
    offset = page
    activeView = view
    const request = viewRequest
    const link = document.querySelector('nav a[href="#' + (view === "message" ? "inbox" : view) + '"]')
    if (link) link.setAttribute("aria-current", "page")
    el("browse").hidden = false
    el("view-title").textContent = titles[view]
    el("view-status").textContent = "Loading…"
    el("previous").hidden = el("next").hidden = true
    el("view-title").focus({preventScroll:true})
    el("browse").scrollIntoView()
    if (view === "inbox" || view === "message") {
      el("view-status").textContent = ""
      const inbox = document.createElement("studio-inbox")
      if (view === "message" && parts[1]) inbox.setAttribute("message-id", parts[1])
      inbox.addEventListener("studio-activity", event => activity(event.detail))
      inbox.addEventListener("session-ended", showLogin)
      inbox.addEventListener("inbox-read", refreshSafely)
      el("results").appendChild(inbox)
      return
    }
    try {
      const data = await call("browse", {view, offset, order:parts[1]})
      if (request !== viewRequest || !current) return
      el("view-status").textContent = ""
      render("results", viewEntries(view, data), "No records found")
      el("previous").hidden = offset === 0
      el("next").hidden = !data.more
    } catch (error) {
      if (request === viewRequest) el("view-status").textContent = error.message
    }
  }
  el("previous").onclick = () => openView(Math.max(0,offset-20))
  el("next").onclick = () => openView(offset+20)
  el("refresh").onclick = () => { refreshSafely(); if (activeView && activeView !== "inbox" && activeView !== "message") openView(offset) }
  window.addEventListener("hashchange", () => openView())
  window.addEventListener("online", refreshSafely)
  async function start() {
    // The sign-in flow must not wait on a slow or disabled background service.
    // A valid admin session is restored by the summary request before showing any login form.
    el("opening").hidden = false
    refreshSafely().finally(() => { el("opening").hidden = true })
    if ("serviceWorker" in navigator && window.isSecureContext) {
      try {
        await navigator.serviceWorker.register("/admin/sw.js", { scope: "/admin/" })
        if (supported) {
          const ready = await navigator.serviceWorker.ready
          if (!ready.pushManager) return
          subscription = await ready.pushManager.getSubscription()
          registration = ready
          if (current && !working) refreshSafely()
        }
      } catch { registration = null }
    }
  }
  start()
})()

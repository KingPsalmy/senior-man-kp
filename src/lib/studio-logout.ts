// Signing out on the laptop must not disconnect the installed phone app.
export async function disconnectStudio(allDevices = false) {
  if (allDevices) await fetch("/api/admin/studio", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "disconnectAll" }), signal: AbortSignal.timeout(5000),
  }).catch(() => {})
  if (!("serviceWorker" in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration("/admin/")
  if (registration?.scope !== location.origin + "/admin/" || !registration.pushManager) return
  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) return
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    await Promise.allSettled([
      allDevices || fetch("/api/admin/studio", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ action: "disable", endpoint: subscription.endpoint }),
      }),
      subscription.unsubscribe(),
    ])
  } finally { clearTimeout(timer) }
}

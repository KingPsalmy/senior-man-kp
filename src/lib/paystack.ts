type PaymentOptions = {
  key: string
  email: string
  amount: number
  currency: "NGN"
  reference: string
  metadata: Record<string, unknown>
  onSuccess: (transaction: { reference: string }) => void
  onCancel: () => void
  onError: (error: { message?: string }) => void
}

type PaystackConstructor = new () => { newTransaction: (options: PaymentOptions) => void }
let loading: Promise<PaystackConstructor> | undefined

// Load only when checkout is used. V1 injected an unrelated, blocked stylesheet
// into every page, including the entrance and admin login.
export function loadPaystack(): Promise<PaystackConstructor> {
  const browser = window as Window & { PaystackPop?: PaystackConstructor }
  if (typeof browser.PaystackPop === "function") return Promise.resolve(browser.PaystackPop)
  if (loading) return loading
  loading = new Promise<PaystackConstructor>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = "https://js.paystack.co/v2/inline.js"
    script.async = true
    const timer = window.setTimeout(() => fail(), 15000)
    function fail() {
      window.clearTimeout(timer)
      script.remove()
      reject(new Error("Payment service could not load Check your connection and try again"))
    }
    script.onerror = fail
    script.onload = () => {
      if (typeof browser.PaystackPop !== "function") return fail()
      window.clearTimeout(timer)
      resolve(browser.PaystackPop)
    }
    document.head.appendChild(script)
  }).catch((error) => {
    loading = undefined
    throw error
  })
  return loading
}

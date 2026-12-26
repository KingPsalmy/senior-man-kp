export const groups = ["Getting started", "Licensing", "Your purchase", "Working together"] as const
const routes = {
  beats: "Browse beats", licensing: "Compare licenses", "my-downloads": "My downloads",
  contact: "Contact KP", terms: "Read terms", cart: "View cart",
}
function topic(group: typeof groups[number], question: string, answer: string, route: keyof typeof routes, match: RegExp) {
  return { group, question, answer, href: "/beatstore/" + route, link: routes[route], match }
}

// A single set of approved answers for the assistant and the FAQ.
export const topics = [
  topic("Getting started", "Do I need an account?",
    "No — browse and save beats without signing up, then enter your email at checkout for the receipt and download link",
    "beats", /\b(account|sign ?up|register|registration|log ?in|sign ?in|without email)\b/),
  topic("Your purchase", "I paid but can’t find my downloads",
    "Check your spam folder and the email you used at checkout — if the receipt is still missing, keep your payment reference and contact KP before paying again",
    "contact", /\b(paid (but|and|twice)|charged|debited|missing|not received|didn t receive|no receipt|no email|can t find|cant find|never received|failed payment|payment failed)\b/),
  topic("Your purchase", "Can I get a refund?",
    "Digital sales are generally final — contact KP with your payment reference if there’s a problem with your payment or files",
    "terms", /\b(refund\w*|money back|cancel my order)\b/),
  topic("Your purchase", "Can I download my beats again?",
    "Reopen the link in your receipt email and choose Refresh file links if an individual file link has expired",
    "my-downloads", /\b(expir\w*|re ?download\w*|download.*again|refresh|broken link)\b/),
  topic("Licensing", "Can I upgrade my license later?",
    "Open My downloads and choose Request a license upgrade on an eligible purchase — an exclusive sale can limit upgrades",
    "my-downloads", /\b(upgrad\w*|change (my )?licen[sc]e)\b/),
  topic("Licensing", "How do I get a free beat?",
    "Add three different beats with the same license to your cart — the cheapest of the three is free, and mixed licenses don’t count together",
    "cart", /\b(bundle\w*|discounts?|free beat\w*|get (one|1) free|buy (two|2)|promos?|promotions?|bundle offers?|special offers?)\b/),
  topic("Licensing", "Which licenses include stems?",
    "Basic includes WAV only — Premium, Unlimited and Exclusive include WAV and stems",
    "licensing", /\b(stems?|wav|mp3|track ?outs?|formats?|multitracks?)\b/),
  topic("Your purchase", "How do I get my files?",
    "Open the purchase link in your receipt email or on the confirmation page — for an older receipt, use your checkout email and payment reference in My downloads",
    "my-downloads", /\b(download\w*|files?|receipt\w*|reference|access my beats)\b/),
  topic("Licensing", "What if my beat is later sold exclusively?",
    "Your existing license stays valid under its original terms — an exclusive sale stops further sales of the beat",
    "licensing", /\b(sold exclusively|sold exclusive|already licensed|someone else buys|existing licen[sc]e)\b/),
  topic("Working together", "Do you offer custom production?",
    "Yes — send KP a brief with your project, references and timeline",
    "contact", /\b(custom|collab\w*|producer|production|commission\w*)\b/),
  topic("Licensing", "Which license should I choose?",
    "Basic covers a standard release, Premium and Unlimited offer additional usage rights, and Exclusive takes the beat off the market — check the agreement for the limits on your release",
    "licensing", /\b(licen[sc]\w*|basic|premium|unlimited|exclusive|rights|usage|prices?|pricing|how much|costs?|commercial|monetiz\w*|streams?)\b/),
  topic("Getting started", "How do I buy a beat?",
    "Choose a beat and license, add it to your cart and pay through Paystack — once payment is verified, your receipt and download link go to your checkout email",
    "beats", /\b(buy|pay\w*|checkout|order|cart|purchase\w*)\b/),
]
export function findTopic(input: string) {
  const phrase = input.toLowerCase().replace(/royalty[- ]free/g, "rights").replace(/[^a-z0-9]+/g, " ").trim()
  return topics.find(item => item.match.test(phrase))
}

export function guideAnswer(question: string, previous?: string) {
  const topic = findTopic(question)
  // Retain the file-format context for short license follow-ups when AI is offline.
  if (previous && /\b(basic|premium|unlimited|exclusive)\b/i.test(question) &&
      /\b(and|also|how about|what about|too|those|them)\b/i.test(question) &&
      /\b(stems?|wav|mp3|track ?outs?)\b/i.test(previous) &&
      (!topic || topic === findTopic("license"))) return findTopic("stems")?.answer
  return topic?.answer
}

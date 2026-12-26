import { getCloudflareContext } from "@opennextjs/cloudflare"
import { requireSameOrigin } from "@/lib/guest-session"
import { answerQuestion, parseConversation, type ChatModel } from "@/lib/kp-chat"
import { rateLimit } from "@/lib/rate-limit"
import { readJson, errorResponse } from "@/lib/security"

export async function POST(request: Request) {
  try {
    requireSameOrigin(request)
    const { messages } = await readJson(request)
    const conversation = parseConversation(messages)
    let model: ChatModel | undefined
    try {
      const { env } = getCloudflareContext()
      model = (env as { AI?: ChatModel }).AI
    } catch {
      // Plain Next.js development has no Worker bindings.
    }
    if (model) await rateLimit(request, "kp-bot", 12, 120)
    return Response.json(await answerQuestion(model, conversation), {
      headers: { "Cache-Control": "private, no-store" },
    })
  } catch (error) {
    return errorResponse(error)
  }
}

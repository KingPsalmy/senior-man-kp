export async function GET() {
 return Response.json({ error: "Use your email and payment reference at /beatstore/my-downloads." }, { status: 410 })
}

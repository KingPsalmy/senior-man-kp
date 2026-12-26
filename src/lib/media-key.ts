const hash = "[a-f0-9]{64}"
const uuid = "[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}"
const name = "(?:" + hash + "|" + uuid + ")"
const cover = new RegExp("^covers/" + name + "\\.(png|jpeg|jpg|webp)$")
const preview = new RegExp("^previews/" + name + "\\.mp3$")

// Paid audio, license PDFs and archived uploads never pass this check.
export function mediaType(key: string) {
  if (preview.test(key)) return "audio/mpeg"
  const ext = cover.exec(key)?.[1]
  return ext ? "image/" + (ext === "jpg" ? "jpeg" : ext) : null
}

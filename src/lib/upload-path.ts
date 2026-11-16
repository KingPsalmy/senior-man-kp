// Catch accidental format mismatches in the admin UI before uploading.
export async function validateStemsArchive(file: Blob) {
  const header = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  const isZip = header[0] === 0x50 && header[1] === 0x4b &&
    ((header[2] === 3 && header[3] === 4) || (header[2] === 5 && header[3] === 6) || (header[2] === 7 && header[3] === 8))
  if (!isZip) throw new Error("Compress your stems into a ZIP archive Renaming a RAR file to ZIP does not convert it")
}

// Normalize display filenames without rejecting punctuation or non-ASCII names.
export function prepareAudioUpload(folder: "wavs" | "stems", title: string, filename: string) {
  const extension = folder === "wavs" ? "wav" : "zip"
  if (!filename.toLowerCase().endsWith("." + extension)) {
    throw new Error(folder === "wavs" ? "Choose a WAV file for the full audio" : "Choose a ZIP file for the stems")
  }
  const safeName = (value: string) => value.normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60)
  const name = safeName(filename.slice(0, -(extension.length + 1))) || "audio"
  const path = `${folder}/${safeName(title) || "beat"}-${crypto.randomUUID()}-${name}.${extension}`
  return { path, contentType: folder === "wavs" ? "audio/wav" : "application/zip" }
}

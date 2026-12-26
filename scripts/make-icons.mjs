import sharp from "sharp"
import pngToIco from "png-to-ico"
import fs from "node:fs"

// Render the same rounded KP mark for every surface. Only Studio CSS animates it.
const vector = fs.readFileSync("scripts/kp-mark.svg")
const icon = size => sharp(vector, { density: 192 }).resize(size).png().toBuffer()
for (const size of [192, 512]) {
  const png = await icon(size)
  fs.writeFileSync(`public/media/kp-round-v3-${size}.png`, png)
  if (size === 192) fs.writeFileSync("src/app/icon.png", png)
}
fs.writeFileSync("src/app/apple-icon.png", await icon(180))
fs.writeFileSync("src/app/favicon.ico", await pngToIco(await Promise.all([16, 32, 48].map(icon))))

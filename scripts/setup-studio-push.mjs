import { writeFileSync, existsSync } from "node:fs"
import * as webpush from "web-push"

const target = ".env.studio.local"
if (existsSync(target)) {
  console.log("Studio keys already exist in " + target + ". Keep the same pair when redeploying.")
} else {
  const { publicKey, privateKey } = webpush.generateVAPIDKeys()
  writeFileSync(target, "STUDIO_VAPID_PUBLIC_KEY=" + publicKey + "\nSTUDIO_VAPID_PRIVATE_KEY=" + privateKey + "\n", { flag: "wx", mode: 0o600 })
  console.log("Generated " + target + ". Copy these two values to the server environment and keep the file private.")
}

// OpenNext copies Next's Windows directory junction as a file symlink.
// Preserve the junction type only for local directories within the test build.
import fs from 'node:fs'
import path from 'node:path'
import { syncBuiltinESMExports } from 'node:module'
const symlink = fs.symlinkSync
fs.symlinkSync = function (target, dest, type) {
 const inside=(p,base)=>path.resolve(p).toLowerCase().startsWith(path.resolve(base).toLowerCase()+path.sep)
 if(process.platform==='win32' && !type && inside(dest,'.open-next') && inside(target,'.next/standalone') && fs.statSync(target).isDirectory()) {
  return symlink(target,dest,'junction')
 }
 return symlink(target,dest,type)
}
syncBuiltinESMExports()

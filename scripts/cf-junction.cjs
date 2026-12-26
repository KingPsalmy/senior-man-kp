// OpenNext copies Next's Windows directory junction as a file symlink.
// Preserve the junction type only for local directories within the test build.
const fs = require('node:fs')
const path = require('node:path')
const symlink = fs.symlinkSync
fs.symlinkSync = function (target, dest, type) {
 const inside=(p,base)=>path.resolve(p).toLowerCase().startsWith(path.resolve(base).toLowerCase()+path.sep)
 if(process.platform==='win32' && !type && inside(dest,'.open-next') && inside(target,'.next/standalone') && fs.statSync(target).isDirectory()) {
  return symlink(target,dest,'junction')
 }
 return symlink(target,dest,type)
}
require('node:module').syncBuiltinESMExports()

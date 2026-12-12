// Flags any user-interface font size below 12px (0.75rem). Decorative SVG
// scene text and its badges are exempt because they are part of the drawing,
// not reading text.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = process.cwd()
const SRC = join(ROOT, 'src')
const MIN_PX = 12
const EXTENSIONS = /\.(tsx|ts|css)$/

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (EXTENSIONS.test(entry)) out.push(full)
  }
  return out
}

function isSceneDecorative(line) {
  return /desk-|scene/i.test(line)
}

const problems = []

for (const file of walk(SRC)) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/)
  const isCss = file.endsWith('.css')
  let inSceneBlock = false
  lines.forEach((line, index) => {
    if (isCss && isSceneDecorative(line)) inSceneBlock = true
    if (inSceneBlock) {
      if (line.includes('}')) inSceneBlock = false
      return
    }
    if (!isCss && isSceneDecorative(line)) return
    const patterns = [
      /text-\[(\d+(?:\.\d+)?)px\]/g,
      /font-size:\s*(\d+(?:\.\d+)?)px/g,
      /font:\s*[^;]*?(\d+(?:\.\d+)?)px/g
    ]
    for (const pattern of patterns) {
      for (const match of line.matchAll(pattern)) {
        if (Number(match[1]) < MIN_PX) {
          problems.push(`${relative(ROOT, file)}:${index + 1}: ${line.trim()}`)
        }
      }
    }
  })
}

if (problems.length > 0) {
  console.error(`Found ${problems.length} font size(s) below ${MIN_PX}px:`)
  for (const problem of problems) console.error(`  ${problem}`)
  process.exit(1)
}

console.log(`No UI font sizes below ${MIN_PX}px.`)

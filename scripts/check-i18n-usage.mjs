#!/usr/bin/env node
/**
 * Static i18n usage check.
 *
 * Scans src for translation calls and fails when:
 *  - a statically used key is missing from en.json or hinglish.json, or
 *  - a key is built dynamically (template literal / variable) and the
 *    pattern is not listed in scripts/i18n-usage-allowlist.txt.
 *
 * String literals that look like dotted keys and whose first segment is a
 * real top-level locale key are also treated as used keys — this catches
 * keys stored in constants and passed to t() later.
 *
 * Usage:
 *   npm run i18n:usage
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const root = process.cwd()
const skipDirs = new Set(['node_modules', 'dist', 'locales'])
const skipFile = (name) =>
  name.endsWith('.test.ts') || name.endsWith('.test.tsx') || name.endsWith('.d.ts')

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (skipDirs.has(name)) continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (name.endsWith('.ts') || name.endsWith('.tsx')) out.push(full)
  }
  return out
}

function flatten(obj, prefix = '', out = new Set()) {
  for (const [key, value] of Object.entries(obj)) {
    const flat = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object' && !Array.isArray(value)) flatten(value, flat, out)
    else out.add(flat)
  }
  return out
}

const en = flatten(JSON.parse(readFileSync(join(root, 'src/i18n/locales/en.json'), 'utf8')))
const hi = flatten(
  JSON.parse(readFileSync(join(root, 'src/i18n/locales/hinglish.json'), 'utf8'))
)
const topLevel = new Set([...en].map((key) => key.split('.')[0]))

const allowlistPath = join(root, 'scripts/i18n-usage-allowlist.txt')
const allowlist = existsSync(allowlistPath)
  ? readFileSync(allowlistPath, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
  : []

const used = new Map() // key -> first location
const dynamics = [] // { pattern, file, line }
const KEY_RE = /^[a-z][a-zA-Z0-9_-]*(\.[a-zA-Z0-9_-]+)+$/

function note(key, where) {
  if (!used.has(key)) used.set(key, where)
}

for (const file of walk(join(root, 'src'))) {
  if (skipFile(file)) continue
  const rel = relative(root, file).split(sep).join('/')
  const text = readFileSync(file, 'utf8')
  const lines = text.split(/\r?\n/)

  lines.forEach((line, index) => {
    const where = `${rel}:${index + 1}`
    // t('key') / i18n.t("key") / translation('key')
    for (const m of line.matchAll(/\b(?:t|i18n\.t|translation)\(\s*(['"])([a-zA-Z0-9_.:-]+)\1/g)) {
      note(m[2].replace(':', '.'), where)
    }
    // t(`prefix.${x}`) — dynamic template keys
    for (const m of line.matchAll(/\b(?:t|i18n\.t|translation)\(\s*`([^`]+)`/g)) {
      const tpl = m[1]
      if (tpl.includes('${')) {
        const prefix = tpl.split('${')[0]
        dynamics.push({ pattern: tpl, prefix, where })
      } else if (KEY_RE.test(tpl)) {
        note(tpl, where)
      }
    }
    // t(variable) — key passed in, cannot be checked statically
    for (const m of line.matchAll(/\b(?:t|i18n\.t|translation)\(\s*([a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*|\[[^\]]*\])?)\s*[,)]/g)) {
      if (['true', 'false'].includes(m[1])) continue
      dynamics.push({ pattern: `${m[1]}(...)`, prefix: '', where })
    }
    // Dotted string literals whose head is a real locale section.
    for (const m of line.matchAll(/(['"])([a-z][a-zA-Z0-9_-]*(?:\.[a-zA-Z0-9_-]+)+)\1/g)) {
      const key = m[2]
      if (topLevel.has(key.split('.')[0]) && KEY_RE.test(key)) note(key, where)
    }
  })
}

const problems = []
const existsIn = (key, set) =>
  set.has(key) ||
  set.has(`${key}_one`) ||
  set.has(`${key}_other`) ||
  [...set].some((candidate) => candidate.startsWith(`${key}.`))
for (const [key, where] of [...used.entries()].sort()) {
  const missEn = !existsIn(key, en)
  const missHi = !existsIn(key, hi)
  if (missEn || missHi) {
    problems.push(
      `missing key "${key}" (${where})${missEn ? ' absent in en.json' : ''}${missHi ? ' absent in hinglish.json' : ''}`
    )
  }
}

for (const d of dynamics) {
  const allowed = allowlist.some(
    (entry) =>
      d.pattern.startsWith(entry) || d.pattern.endsWith(entry) || (d.prefix && entry === d.prefix)
  )
  if (!allowed) {
    problems.push(
      `dynamic key not allowlisted: \`${d.pattern}\` (${d.where}) — add a checked prefix to scripts/i18n-usage-allowlist.txt with a comment`
    )
  }
}

console.log(
  `${used.size} static key(s) used, ${dynamics.length} dynamic call site(s), ${allowlist.length} allowlist entr${allowlist.length === 1 ? 'y' : 'ies'}.`
)
if (problems.length > 0) {
  console.log(`\n${problems.length} problem(s):`)
  for (const p of problems) console.log(`  ${p}`)
  process.exitCode = 1
} else {
  console.log('All used keys exist in en.json and hinglish.json; dynamics allowlisted.')
}

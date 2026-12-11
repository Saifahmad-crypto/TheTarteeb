#!/usr/bin/env node
/**
 * Guard against hard-coded Hinglish copy in the translated surface.
 *
 * Phase 7a covers the shell, Home, Later, Projects, Learning, Done, Focus,
 * Namaz, settings dialogs, onboarding, About and reminders. Week, Accounts
 * and Academics are deliberately left for 7b; their strings are reported
 * separately instead of failing this check.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const ROOT = process.cwd()
const SRC = join(ROOT, 'src')

const DEFERRED = [
  'src/pages/WeekPage.tsx',
  'src/features/accounts/',
  'src/features/academics/',
  'src/lib/academics/',
  'src/lib/stats.ts',
  'src/lib/stats.test.ts'
]

const HINGLISH = new RegExp(
  '\\b(' +
    [
      'karo',
      'karein',
      'karna',
      'karke',
      'hai',
      'hain',
      'nahi',
      'raha',
      'rahe',
      'rahi',
      'gaya',
      'gayi',
      'jayega',
      'jayenge',
      'wapas',
      'abhi',
      'baad',
      'pehle',
      'hafta',
      'hafte',
      'waqt',
      'seekhna',
      'padhai',
      'hisaab',
      'chunno',
      'dabao',
      'bhoolo',
      'kaunsa',
      'kitna',
      'kaise',
      'kyun'
    ].join('|') +
    ')\\b',
  'i'
)

const QUOTED = /'([^'\\]*(?:\\.[^'\\]*)*)'|"([^"\\]*(?:\\.[^"\\]*)*)"|`([^`\\]*(?:\\.[^`\\]*)*)`/g
const JSX_TEXT = />([^<>{}]+)</g

function walk(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

function isDeferred(rel) {
  return DEFERRED.some((entry) => rel === entry || rel.startsWith(entry))
}

function relPath(full) {
  return relative(ROOT, full).split(sep).join('/')
}

function candidates(line) {
  const found = []
  for (const match of line.matchAll(QUOTED)) {
    const value = match[1] ?? match[2] ?? match[3] ?? ''
    if (!value) continue
    // Skip module paths, i18n keys, URLs, CSS classes and test ids.
    if (value.startsWith('/') || value.startsWith('.') || value.includes('/')) continue
    if (/^[a-z0-9_.:-]+$/.test(value) && !value.includes(' ')) continue
    if (value.includes('${')) continue
    found.push(value)
  }
  for (const match of line.matchAll(JSX_TEXT)) {
    const value = match[1].trim()
    if (value && /[A-Za-z]/.test(value)) found.push(value)
  }
  return found
}

function scan(file) {
  const rel = relPath(file)
  const text = readFileSync(file, 'utf8')
  const hits = []
  text.split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return
    if (trimmed.startsWith('import ')) return
    if (/Tarteeb se sukoon/i.test(line)) hits.push({ line: index + 1, value: 'Old tagline' })
    for (const value of candidates(line)) {
      if (HINGLISH.test(value)) {
        hits.push({ line: index + 1, value: value.trim() })
      }
    }
  })
  return { rel, hits }
}

const files = walk(SRC).filter((file) => /\.(ts|tsx)$/.test(file))
const violations = []
const deferred = []

for (const file of files) {
  const rel = relPath(file)
  if (rel.includes('/i18n/locales/') || rel.endsWith('.test.ts') || rel.endsWith('.d.ts')) continue
  const result = scan(file)
  if (result.hits.length === 0) continue
  if (isDeferred(rel)) deferred.push(result)
  else violations.push(result)
}

if (deferred.length > 0) {
  console.log('Deferred (Phase 7b):')
  for (const result of deferred) {
    for (const hit of result.hits) console.log(`  ${result.rel}:${hit.line}  ${hit.value}`)
  }
  console.log('')
}

if (violations.length > 0) {
  console.error('Hard-coded Hinglish found outside the 7b allowlist:')
  for (const result of violations) {
    for (const hit of result.hits) console.error(`  ${result.rel}:${hit.line}  ${hit.value}`)
  }
  process.exitCode = 1
} else {
  console.log('No hard-coded Hinglish in the 7a surface.')
}

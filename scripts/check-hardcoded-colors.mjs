#!/usr/bin/env node
/**
 * Lists hard-coded colour values left in app source, outside the token file,
 * the desk SVG and tests. Phase 8b-2 uses this to find remaining screens.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const root = process.cwd()
const excludedDirs = ['node_modules', 'dist', 'coverage', 'e2e', 'scripts', 'public']
const excludedFiles = new Set(['index.css', 'theme.css', 'theme.ts', 'subjectColors.ts', 'shareCardPalette.ts'])
const patterns = [
  { label: 'hex', regex: /#[0-9a-fA-F]{3,8}\b/g },
  { label: 'rgb/hsl', regex: /\b(?:rgba?|hsla?)\s*\((?!\s*var\()/g },
  {
    label: 'tailwind-neutral',
    regex: /\b(?:bg|text|border|ring|fill|stroke|decoration)-(?:white|black|gray|grey|slate|zinc|neutral|stone)\b/g
  }
]

function walk(dir) {
  const entries = []
  for (const name of readdirSync(dir)) {
    if (excludedDirs.includes(name)) continue
    const full = join(dir, name)
    const stat = statSync(full)
    if (stat.isDirectory()) entries.push(...walk(full))
    else if (/\.(tsx?|jsx?|css|html)$/.test(name)) entries.push(full)
  }
  return entries
}

const findings = []
for (const file of walk(join(root, 'src'))) {
  const name = file.split(sep).pop()
  if (excludedFiles.has(name)) continue
  if (/\.test\.(ts|tsx|js|jsx)$/.test(name)) continue
  const lines = readFileSync(file, 'utf8').split(/\r?\n/)
  lines.forEach((line, index) => {
    // Canvas colours built from CSS token triplets (read via getComputedStyle)
    // are token-derived, not hard-coded: `rgb(${triplet('--surface', ...)} )`.
    if (line.includes('triplet(')) return
    for (const { label, regex } of patterns) {
      regex.lastIndex = 0
      if (regex.test(line)) {
        findings.push({ file: relative(root, file), line: index + 1, label, text: line.trim() })
        break
      }
    }
  })
}

const byFile = new Map()
for (const finding of findings) {
  byFile.set(finding.file, (byFile.get(finding.file) ?? 0) + 1)
}

if (findings.length === 0) {
  console.log('No hard-coded colours found outside the token layer.')
} else {
  console.log('Hard-coded colours outside tokens, the desk SVG and tests:\n')
  for (const [file, count] of [...byFile].sort((a, b) => b[1] - a[1])) {
    console.log(`${file} (${count})`)
    for (const finding of findings.filter((entry) => entry.file === file)) {
      console.log(`  ${finding.line}: [${finding.label}] ${finding.text.slice(0, 160)}`)
    }
  }
  console.log(`\n${findings.length} finding(s) in ${byFile.size} file(s).`)
  console.log('Screens listed here are left for phase 8b-2 unless already token-audited.')
}

/**
 * Initial-JS size budget.
 *
 * The budget is the gzip size of the JS the browser must fetch before the app
 * can paint: the entry script plus every modulepreload in dist/index.html.
 * Build first. Fails when the current size exceeds the committed budget by
 * more than 5%.
 *
 *   npm run size            check
 *   npm run size -- --update  write the current size as the new budget
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const root = process.cwd()
const budgetPath = join(root, 'size-budget.json')
const html = readFileSync(join(root, 'dist/index.html'), 'utf8')

const files = new Set()
for (const match of html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)) files.add(match[1])
for (const match of html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+\.js)"/g)) files.add(match[1])

let total = 0
for (const file of files) {
  const bytes = readFileSync(join(root, 'dist', file.replace(/^\//, '')))
  total += gzipSync(bytes, { level: 9 }).length
}

const kb = (value) => `${(value / 1024).toFixed(1)} KB`
const budget = JSON.parse(readFileSync(budgetPath, 'utf8'))
const limit = Math.round(budget.initialJsGzip * 1.05)

console.log(`initial JS: ${kb(total)} gzip (${files.size} files)`)
console.log(`budget:     ${kb(budget.initialJsGzip)} (+5% = ${kb(limit)})`)

if (process.argv.includes('--update')) {
  writeFileSync(budgetPath, `${JSON.stringify({ initialJsGzip: total }, null, 2)}\n`)
  console.log('budget updated')
  process.exit(0)
}

if (total > limit) {
  console.error(`\nFAIL: initial JS grew by more than 5%.`)
  console.error('Split the new code behind a lazy route or raise the budget on purpose.')
  process.exit(1)
}

console.log('OK')

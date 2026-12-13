/**
 * Dev-only bundle audit.
 *
 *   npm run analyze
 *
 * Builds with ANALYZE=1, so Vite writes `dist/.vite/manifest.json` and the
 * visualizer writes `stats.json` (open it with the visualizer UI if needed).
 * Prints the largest chunks, their gzip size and the chunks they import.
 * Nothing here ships to production; both files are gitignored.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const root = process.cwd()
const npm = process.platform === 'win32' ? 'npx.cmd' : 'npx'

const build = spawnSync(npm, ['vite', 'build'], {
  stdio: 'inherit',
  env: { ...process.env, ANALYZE: '1' },
  shell: process.platform === 'win32'
})
if (build.status !== 0) process.exit(build.status ?? 1)

const manifestPath = join(root, 'dist/.vite/manifest.json')
if (!existsSync(manifestPath)) {
  console.error('manifest was not written')
  process.exit(1)
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const chunks = Object.entries(manifest)
  .filter(([, entry]) => entry.file.endsWith('.js'))
  .map(([key, entry]) => {
    const path = join(root, 'dist', entry.file)
    const raw = statSync(path).size
    const gz = gzipSync(readFileSync(path), { level: 9 }).length
    return { key, file: entry.file, raw, gz, imports: entry.imports ?? [], dynamicImports: entry.dynamicImports ?? [] }
  })

const kb = (value) => `${(value / 1024).toFixed(1)} KB`

console.log('\nLargest chunks (gzip)')
for (const chunk of chunks.sort((a, b) => b.gz - a.gz).slice(0, 10)) {
  console.log(`\n${chunk.file}  ${kb(chunk.raw)} raw / ${kb(chunk.gz)} gz`)
  if (chunk.imports.length) console.log(`  imports: ${chunk.imports.join(', ')}`)
  if (chunk.dynamicImports.length) console.log(`  lazy:    ${chunk.dynamicImports.join(', ')}`)
}

const entry = Object.values(manifest).find((entry) => entry.isEntry)
const initial = new Set([entry.file, ...(entry.imports ?? []).map((key) => manifest[key]?.file).filter(Boolean)])
let total = 0
for (const file of initial) {
  total += gzipSync(readFileSync(join(root, 'dist', file)), { level: 9 }).length
}
console.log(`\ninitial JS: ${kb(total)} gzip (${initial.size} files)`)
console.log(`stats.json: ${existsSync(join(root, 'stats.json')) ? 'written' : 'missing'}`)

const assets = join(root, 'dist/assets')
console.log(`assets on disk: ${readdirSync(assets).length} files`)

#!/usr/bin/env node
// Fails when the package would ship an unexpected file, a dependency, an install script or something shaped like a real key.
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

process.chdir(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const ALLOWED = ['CHANGELOG.md', 'LICENSE', 'README.md', 'package.json', 'steadmark-mcp.mjs']
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const [{ files }] = JSON.parse(execSync('npm pack --dry-run --json --ignore-scripts', { encoding: 'utf8' }))
const tracked = execSync('git ls-files', { encoding: 'utf8' }).trim().split('\n').filter(Boolean)

const problems = files.filter(f => !ALLOWED.includes(f.path) && !/^plugins\/steadmark\/(README|skills\/[\w-]+\/(SKILL|references\/[\w-]+))\.md$/.test(f.path)).map(f => `${f.path}: not in the allowed list`)
if (!files.some(f => f.path === 'steadmark-mcp.mjs')) problems.push('steadmark-mcp.mjs: missing, run npm run build first')
for (const kind of ['dependencies', 'optionalDependencies', 'peerDependencies']) if (pkg[kind]) problems.push(`package.json: ${kind} are not allowed`)
for (const script of ['preinstall', 'install', 'postinstall', 'prepare']) if (pkg.scripts?.[script]) problems.push(`package.json: the ${script} script is not allowed`)
const KEYS = [/\bsmk\d\.[\w-]{40,}/, /\beyJ[\w-]{20,}\.[\w-]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY/, /\bnpm_[A-Za-z0-9]{30,}/]
for (const path of new Set([...tracked, ...files.map(f => f.path)])) {
  const text = readFileSync(path, 'utf8')
  for (const shape of KEYS) if (shape.test(text)) problems.push(`${path}: contains something shaped like a key`)
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log(`Package is clean: ${files.map(f => f.path).join(', ')}`)

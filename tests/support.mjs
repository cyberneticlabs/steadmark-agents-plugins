import { execFile, spawn } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

export const HELPER = fileURLToPath(new URL('../steadmark-mcp.mjs', import.meta.url))
const WINDOWS = process.platform === 'win32'

/** A stand-in for SteadMark and its sign-in service. `secrets` are the ones it accepts. */
export async function fakeSteadMark(...secrets) {
  const state = { secrets: new Set(secrets), calls: [], uploads: [], mints: 0, next: [] }
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const raw = Buffer.concat(chunks)
    const answer = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(body)) }
    state.calls.push({ url: req.url, method: req.method, agent: req.headers['user-agent'] })
    if (req.url === '/token') {
      const { client_secret: secret, grant_type: grant } = JSON.parse(raw)
      if (grant !== 'client_credentials' || !state.secrets.has(secret)) return answer(401, { error: 'invalid_client' })
      return answer(200, { access_token: `token-${++state.mints}`, token_type: 'bearer', expires_in: 3600 })
    }
    if (!/^Bearer token-\d+$/.test(req.headers.authorization ?? '')) return answer(401, { message: 'no bearer' })
    const planned = state.next.shift()
    if (planned) return answer(planned.status, planned.body ?? {}, planned.headers)
    if (req.url.startsWith('/mcp/uploads/')) {
      state.uploads.push({ ticket: req.url.split('/').pop(), bytes: raw.toString() })
      return answer(200, { status: 'staged' })
    }
    const msg = JSON.parse(raw)
    if (msg.id === undefined) { res.writeHead(202); return res.end() }
    return answer(200, { jsonrpc: '2.0', id: msg.id, result: { echo: msg.method } })
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  const base = `http://127.0.0.1:${server.address().port}`
  return {
    state,
    key: (secret, clientId = 'client-1') => `smk1.${Buffer.from(JSON.stringify({ c: clientId, s: secret, t: `${base}/token`, m: `${base}/mcp`, l: 'Test · app' })).toString('base64url')}`,
    close: () => new Promise((done) => { server.closeAllConnections(); server.close(done) }),
  }
}

/** A clean computer account with stand-in `claude`, `codex` and `code` programs that write down how they were called. */
export function computer({ programs = ['claude', 'codex', 'code'] } = {}) {
  const home = mkdtempSync(join(tmpdir(), 'steadmark mcp ')) // a space on purpose
  const bin = join(home, 'bin')
  const log = join(home, 'programs.log')
  mkdirSync(bin)
  writeFileSync(join(bin, 'stub.mjs'), `import { appendFileSync } from 'node:fs'\nappendFileSync(${JSON.stringify(log)}, JSON.stringify(process.argv.slice(2)) + '\\n')\n`)
  for (const name of programs) {
    if (WINDOWS) writeFileSync(join(bin, `${name}.cmd`), `@echo off\r\n"${process.execPath}" "%~dp0stub.mjs" ${name} %*\r\n`)
    else {
      writeFileSync(join(bin, name), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, 'stub.mjs')}" ${name} "$@"\n`)
      chmodSync(join(bin, name), 0o755)
    }
  }
  const system = WINDOWS ? `${process.env.SystemRoot}\\System32` : '/usr/bin:/bin'
  // The real programs may live in /usr/bin too; the stand-ins come first, and a test that needs one missing uses an app only found on PATH.
  const env = { PATH: `${bin}${delimiter}${system}`, HOME: home, USERPROFILE: home, APPDATA: join(home, 'AppData', 'Roaming'), SystemRoot: process.env.SystemRoot ?? '', PATHEXT: process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD', comspec: process.env.comspec ?? '' }
  const path = (...parts) => join(home, ...parts)
  return {
    home,
    path,
    exists: (...parts) => existsSync(path(...parts)),
    json: (...parts) => JSON.parse(readFileSync(path(...parts), 'utf8')),
    write: (content, ...parts) => { mkdirSync(dirname(path(...parts)), { recursive: true }); writeFileSync(path(...parts), content) },
    stored: app => JSON.parse(readFileSync(path('.config', 'steadmark-mcp', `${app}.json`), 'utf8')),
    calls: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : []),
    run(args, { input, helper = HELPER } = {}) {
      return new Promise((done) => {
        const child = execFile(process.execPath, [helper, ...args], { env, cwd: home, timeout: 30_000 }, (error, stdout, stderr) => done({ code: error ? (error.code ?? 1) : 0, out: `${stdout}${stderr}` }))
        child.stdin.end(input ?? '')
      })
    },
    bridge(args, extra = {}) {
      const child = spawn(process.execPath, args, { env: { ...env, ...extra }, cwd: home, stdio: ['pipe', 'pipe', 'ignore'] })
      const waiting = new Map()
      createInterface({ input: child.stdout }).on('line', (line) => { const m = JSON.parse(line); waiting.get(m.id)?.(m); waiting.delete(m.id) })
      let id = 0
      return {
        ask: (method, params = {}) => new Promise((done, fail) => {
          const mine = ++id
          const timer = setTimeout(() => fail(new Error(`${method}: no answer`)), 15_000)
          waiting.set(mine, (m) => { clearTimeout(timer); done(m) })
          child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: mine, method, params })}\n`)
        }),
        stop: () => new Promise((done) => { child.once('exit', done); child.kill() }),
      }
    },
    dispose: () => rmSync(home, { recursive: true, force: true }),
  }
}

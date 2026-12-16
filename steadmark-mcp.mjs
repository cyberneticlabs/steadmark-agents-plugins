#!/usr/bin/env node
/**
 * steadmark-mcp: connects the AI app on this computer to SteadMark.
 *
 *   connect [connection key] --app claude-code|codex|claude-desktop|cursor|vscode
 *       Checks the key, stores it and adds SteadMark to the AI app. Without a key it asks for it, without showing it.
 *   update       replaces the stored copy of this program and refreshes the AI apps that use it; no new key is needed
 *   status       [--profile NAME]   checks the stored key
 *   disconnect   --app NAME         removes SteadMark from the AI app and forgets the key
 *   upload       <file> --ticket ID [--profile NAME]   sends a file for an evidence upload ticket
 *   install-skills <folder> [--force]   copies SteadMark's skills, for AI apps without a SteadMark plugin
 *   bridge       [--profile NAME]   the local MCP server the AI app starts: forwards each message to SteadMark
 *   token / headers   [--profile NAME]   a fresh access token, for set-ups that call SteadMark over HTTP themselves
 *
 * One file and no dependencies, on purpose: this program holds a person's credentials. See docs/protocol.md for what it sends.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, platform } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { fileURLToPath } from 'node:url'

const VERSION = '0.1.0'
const PACKAGE = '@steadmark/mcp'
const SELF = fileURLToPath(import.meta.url)
const WINDOWS = platform() === 'win32'
const WHERE_TO_CONNECT = 'SteadMark → AI agents → Connect'
const UPDATE_COMMAND = `npx -y ${PACKAGE}@latest update`
const USER_AGENT = `steadmark-mcp/${VERSION}`
const APPS = {
  'claude-code': 'Claude Code',
  'codex': 'Codex',
  'claude-desktop': 'Claude Desktop',
  'cursor': 'Cursor',
  'vscode': 'VS Code',
}
const REPOSITORY = 'cyberneticlabs/steadmark-mcp'
const PLUGIN_COMMANDS = {
  'claude-code': [`claude plugin marketplace add ${REPOSITORY}`, 'claude plugin install steadmark@steadmark'],
  'codex': [`codex plugin marketplace add ${REPOSITORY}`, 'codex plugin add steadmark@steadmark'],
}
const APP_LIST = Object.keys(APPS).join(' | ')

const argv = process.argv.slice(2)
const cmd = argv[0]
const positional = []
const opts = {}
for (let i = 1; i < argv.length; i++) {
  if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]
  else positional.push(argv[i])
}
const app = opts.app
const profile = String(opts.profile || app || 'default')

const say = msg => process.stdout.write(`${msg}\n`)
const note = msg => process.stderr.write(`steadmark: ${msg}\n`)
const die = (msg) => { process.stderr.write(`\n✗ ${msg}\n`); process.exit(1) }
const sleep = ms => new Promise(done => setTimeout(done, ms))

if (!/^[\w-]{1,64}$/.test(profile)) die(`"${profile}" is not a valid name: use letters, digits, - and _.`)

// ── What is stored on this computer ─────────────────────────────────────────────────────────────────────────────────────────────────

const dir = join(homedir(), '.config', 'steadmark-mcp')
const INSTALLED = join(dir, 'bin', 'steadmark-mcp.mjs')
const fileOf = name => join(dir, `${name}.json`)
const load = (name = profile) => { try { return JSON.parse(readFileSync(fileOf(name), 'utf8')) } catch { return null } }

/** Writes beside the target and renames, so an interruption leaves the old file whole. */
function writeWhole(path, content, mode) {
  const temporary = `${path}.${process.pid}.tmp`
  try {
    writeFileSync(temporary, content, mode ? { mode } : {})
    renameSync(temporary, path)
  }
  catch (e) {
    rmSync(temporary, { force: true })
    throw e
  }
}

/** The key file holds a secret: directory 0700, file 0600. */
function save(data, name = profile) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  try { chmodSync(dir, 0o700) } catch {}
  writeWhole(fileOf(name), JSON.stringify(data, null, 2), 0o600)
}

/** Keeps a copy of this program in a place that survives npm cache clean-ups. AI apps start that copy. */
function installCopy() {
  if (resolve(SELF) === resolve(INSTALLED)) return
  mkdirSync(dirname(INSTALLED), { recursive: true, mode: 0o700 })
  writeWhole(INSTALLED, readFileSync(SELF), 0o700)
}

// ── The connection key ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

function decodeKey(key) {
  const version = /^smk(\d+)\./.exec(key ?? '')?.[1]
  if (!version) throw new Error(`That does not look like a SteadMark connection key (it starts with "smk1."). Copy it again from ${WHERE_TO_CONNECT}.`)
  if (version !== '1') throw new Error(`This key needs a newer version of this program. Run: ${UPDATE_COMMAND}`)
  let k
  try { k = JSON.parse(Buffer.from(key.slice(5), 'base64url').toString('utf8')) }
  catch { k = null }
  if (!k?.c || !k.s || !k.t || !k.m) throw new Error(`The connection key is incomplete. Copy the whole command again from ${WHERE_TO_CONNECT}.`)
  for (const address of [k.t, k.m]) {
    const url = URL.canParse(address) ? new URL(address) : null
    const local = url && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
    if (!url || (url.protocol !== 'https:' && !(url.protocol === 'http:' && local))) throw new Error(`The connection key holds an address that is not secure (https), so it was not used. Get a new key from ${WHERE_TO_CONNECT}.`)
  }
  return { clientId: k.c, clientSecret: k.s, tokenUrl: k.t, mcpUrl: k.m, label: k.l ?? 'SteadMark' }
}

function askForKey() {
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() })
  process.stdout.write('Paste your connection key and press Enter (it is not shown): ')
  return new Promise((done) => {
    const rl = createInterface({ input: process.stdin, output: silent, terminal: Boolean(process.stdin.isTTY) })
    let answered = false
    rl.once('line', (line) => { answered = true; rl.close(); process.stdout.write('\n'); done(line.trim()) })
    rl.once('close', () => { if (!answered) { process.stdout.write('\n'); done('') } })
  })
}

// ── Talking to SteadMark ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const unreachable = (what, e) => new Error(`Could not reach ${what} (${e.cause?.code ?? e.message}). Check your internet connection.`)

async function mint(cfg) {
  let res
  try {
    res = await fetch(cfg.tokenUrl, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': USER_AGENT }, body: JSON.stringify({ grant_type: 'client_credentials', client_id: cfg.clientId, client_secret: cfg.clientSecret }) })
  }
  catch (e) { throw unreachable('the sign-in service', e) }
  const body = await res.json().catch(() => ({}))
  if (res.status === 401) throw new Error(`This connection key no longer works: it was replaced, paused or removed. Get a new one from ${WHERE_TO_CONNECT}.`)
  if (res.status === 429) throw new Error(`Too many sign-ins for this connection; try again in ${res.headers.get('retry-after') ?? 60} seconds.`)
  if (!res.ok || !body.access_token) throw new Error(`The sign-in service answered ${res.status}: ${body.error_description ?? body.error?.message ?? (typeof body.error === 'string' ? body.error : body.message) ?? 'no reason given'}`)
  return { token: body.access_token, tokenExpiresAt: Date.now() + (Number(body.expires_in) || 3600) * 1000 }
}

/** A connection that keeps its access token fresh. `persist: false` is used to check a new key before anything is stored. */
function session(cfg, { persist = true, name = profile } = {}) {
  let current = cfg
  return {
    async token({ fresh = false } = {}) {
      if (!fresh && current.token && current.tokenExpiresAt - 60_000 > Date.now()) return current.token
      const minted = await mint(current)
      current = { ...current, ...minted }
      // Another process may have stored a new key meanwhile: never write the old one back over it.
      if (persist && load(name)?.clientSecret === current.clientSecret) save({ ...load(name), ...minted }, name)
      return current.token
    },
    get config() { return current },
  }
}

const MAX_WAIT_S = 60

/** Sends with a bearer. A 401 gets a fresh token once; a 429 waits as long as it is asked to (at most a minute), twice. */
async function send(s, url, init) {
  const go = async (options) => {
    const bearer = await s.token(options)
    try { return await fetch(url, { ...init, headers: { ...init.headers, 'user-agent': USER_AGENT, 'authorization': `Bearer ${bearer}` } }) }
    catch (e) { throw unreachable('SteadMark', e) }
  }
  let res = await go()
  if (res.status === 401) res = await go({ fresh: true })
  for (let attempt = 0; attempt < 2 && res.status === 429; attempt++) {
    const wait = Math.min(Math.max(Number(res.headers.get('retry-after')) || 5, 1), MAX_WAIT_S)
    note(`rate limited, waiting ${wait} s`)
    await sleep(wait * 1000)
    res = await go()
  }
  return res
}

const post = (s, message) => send(s, s.config.mcpUrl, { method: 'POST', headers: { 'content-type': 'application/json', 'accept': 'application/json, text/event-stream' }, body: JSON.stringify(message) })

const notConnected = () => `SteadMark is not connected on this computer (profile "${profile}"). Open ${WHERE_TO_CONNECT} and run the command it shows.`

// ── The AI apps on this computer ────────────────────────────────────────────────────────────────────────────────────────────────────

function find(bin) {
  try {
    const found = execFileSync(WINDOWS ? 'where' : 'which', [bin], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split(/\r?\n/).filter(Boolean)
    return (WINDOWS ? found.find(p => /\.exe$/i.test(p)) ?? found.find(p => /\.(cmd|bat)$/i.test(p)) : found[0]) ?? null
  }
  catch { return null }
}

/** Windows starts .cmd files only through cmd.exe, which reads the line twice: quote each argument, then escape what cmd.exe treats as special. */
function quoteForCmd(argument) {
  const meta = /([()\][%!^"`<>&|;, *?])/g
  const quoted = `"${argument.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\*)$/, '$1$1')}"`
  return quoted.replace(meta, '^$1').replace(meta, '^$1')
}

function run(path, args) {
  if (!/\.(cmd|bat)$/i.test(path)) return execFileSync(path, args, { stdio: 'ignore' })
  const line = [path.replace(/([()\][%!^"`<>&|;, *?])/g, '^$1'), ...args.map(quoteForCmd)].join(' ')
  return execFileSync(process.env.comspec ?? 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], { stdio: 'ignore', windowsVerbatimArguments: true })
}

const bridgeCommand = name => ({ command: process.execPath, args: [INSTALLED, 'bridge', '--profile', name] })

function settingsPath(which) {
  if (which === 'cursor') return join(homedir(), '.cursor', 'mcp.json')
  if (platform() === 'darwin') return join(homedir(), 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json')
  if (WINDOWS) return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json')
  return join(homedir(), '.config', 'Claude', 'claude_desktop_config.json')
}

function patchSettings(path, entry) {
  let settings = {}
  if (existsSync(path)) {
    try { settings = JSON.parse(readFileSync(path, 'utf8')) }
    catch { throw new Error(`${path} is not valid JSON, so it was left unchanged. Fix or remove it, then run this again.`) }
  }
  else if (!entry) return
  settings.mcpServers ??= {}
  if (entry) settings.mcpServers.steadmark = entry
  else delete settings.mcpServers.steadmark
  mkdirSync(dirname(path), { recursive: true })
  writeWhole(path, JSON.stringify(settings, null, 2))
}

/** Adds SteadMark to the AI app, or removes it. Throws with a message for the person. */
function register(which, { remove = false } = {}) {
  const entry = bridgeCommand(which)
  const label = APPS[which]
  const need = (bin, hint = '') => find(bin) ?? (() => { throw new Error(`${label} was not found on this computer${hint}. Install it, then run this again.`) })()
  if (which === 'claude-desktop' || which === 'cursor') return patchSettings(settingsPath(which), remove ? null : entry)
  if (which === 'vscode') {
    if (remove) throw new Error('VS Code has no command for this. Open its Command Palette → MCP: List Servers → steadmark → Uninstall.')
    const bin = need('code', ' (the `code` command)')
    return attempt(label, () => run(bin, ['--add-mcp', JSON.stringify({ name: 'steadmark', type: 'stdio', ...entry })]))
  }
  const bin = need(which === 'codex' ? 'codex' : 'claude')
  const scope = which === 'claude-code' ? ['--scope', 'user'] : []
  try { run(bin, ['mcp', 'remove', ...scope, 'steadmark']) }
  catch {} // it was not there
  if (!remove) attempt(label, () => run(bin, ['mcp', 'add', ...scope, 'steadmark', '--', entry.command, ...entry.args]))
}

function attempt(label, action) {
  try { action() }
  catch (e) { throw new Error(`${label} refused to add SteadMark (${e.code ?? `exit ${e.status}`}). Update ${label}, then run this again.`) }
}

// ── Commands ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const needApp = () => { if (!APPS[app]) die(`Say which AI app: --app ${APP_LIST}`) }

async function connect() {
  needApp()
  const key = decodeKey(positional[0] ?? await askForKey())
  say(`Connecting ${APPS[app]} to SteadMark…`)
  // Nothing on this computer changes until the new key has worked end to end.
  const s = session(key, { persist: false })
  say('  1/3 Checking your connection key…')
  await s.token({ fresh: true })
  say('  2/3 Checking SteadMark answers…')
  const res = await post(s, { jsonrpc: '2.0', id: 1, method: 'tools/list' })
  const body = await res.json().catch(() => null)
  if (!res.ok || body?.error) throw new Error(body?.error?.message ?? body?.message ?? `SteadMark answered ${res.status}`)
  installCopy()
  save({ ...s.config, via: 'connect', envKeyHash: load()?.envKeyHash }, app)
  say(`  3/3 Adding SteadMark to ${APPS[app]}…`)
  register(app)
  say(`\n✓ Done. Restart ${APPS[app]}, then ask it: "What can you do in SteadMark?"`)
  if (PLUGIN_COMMANDS[app]) say(`\nOptional: add SteadMark's skills, which teach ${APPS[app]} the usual tasks:\n  ${PLUGIN_COMMANDS[app].join('\n  ')}`)
}

function disconnect() {
  needApp()
  let problem = null
  try { register(app, { remove: true }) }
  catch (e) { problem = e.message }
  rmSync(fileOf(app), { force: true })
  if (!storedProfiles().length) rmSync(dirname(INSTALLED), { recursive: true, force: true })
  say(problem ? `Forgot the key. ${problem}` : `✓ Removed SteadMark from ${APPS[app]} and forgot the key on this computer.`)
}

const storedProfiles = () => { try { return readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)) } catch { return [] } }

async function update() {
  const names = storedProfiles()
  if (!names.length) return die(notConnected())
  installCopy()
  say(`✓ This computer now has version ${VERSION}.`)
  let failed = false
  for (const name of names) {
    const cfg = load(name)
    if (!cfg || !APPS[name]) continue
    try {
      if (cfg.via === 'env') {
        // Added with a button: the app's settings hold the key and start an older version.
        if (name === 'vscode') throw new Error(`it was added with a button, which cannot be updated from here. Reconnect it from ${WHERE_TO_CONNECT}.`)
        await session(cfg, { name }).token({ fresh: true })
      }
      register(name)
      save({ ...load(name), via: 'connect' }, name)
      say(`✓ ${APPS[name]} is up to date. Restart it.`)
    }
    catch (e) {
      failed = true
      say(`✗ ${APPS[name]}: ${e.message}`)
    }
  }
  if (failed) process.exitCode = 1
}

async function upload() {
  const path = positional[0]
  if (!path || typeof opts.ticket !== 'string') die('usage: steadmark-mcp upload <file> --ticket <ticket id> [--profile NAME]')
  let bytes
  try { bytes = readFileSync(path) }
  catch (e) { die(`Cannot read ${path}: ${e.code ?? e.message}`) }
  const cfg = load()
  if (!cfg) die(notConnected())
  const res = await send(session(cfg), `${cfg.mcpUrl}/uploads/${encodeURIComponent(opts.ticket)}`, { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: bytes })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) die(`${res.status} ${body.message ?? 'SteadMark gave no reason'}`)
  say(JSON.stringify(body))
}

async function status() {
  const cfg = load()
  if (!cfg) die(notConnected())
  await session(cfg).token({ fresh: true })
  say(`✓ Connected: ${cfg.label} → ${cfg.mcpUrl} (version ${VERSION})`)
}

function installSkills() {
  const target = positional[0]
  if (!target) die('usage: steadmark-mcp install-skills <folder your AI app reads skills from> [--force]')
  const source = join(dirname(SELF), 'plugins', 'steadmark', 'skills')
  if (!existsSync(source)) die(`The skills are not next to this program. Run: npx -y ${PACKAGE}@latest install-skills <folder>`)
  const names = readdirSync(source)
  const present = names.filter(name => existsSync(join(target, name)))
  if (present.length && !opts.force) die(`${target} already has ${present.join(', ')}, so nothing was copied. Add --force to replace them.`)
  for (const name of names) cpSync(join(source, name), join(target, name), { recursive: true })
  say(`✓ Copied ${names.length} skills to ${resolve(target)}: ${names.join(', ')}`)
}

/** Until there is a key, the AI app still gets a working server that says how to connect, instead of a failed one. */
function answerWithoutKey(msg, problem) {
  const about = { name: 'steadmark', title: 'SteadMark', version: VERSION }
  const result = {
    'initialize': { protocolVersion: msg.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: about, instructions: problem },
    'server/discover': { resultType: 'complete', supportedVersions: ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'], capabilities: { tools: {} }, instructions: problem, ttlMs: 0, cacheScope: 'private', _meta: { 'io.modelcontextprotocol/serverInfo': about } },
    'ping': {},
    'tools/list': { resultType: 'complete', tools: [] },
  }[msg.method]
  return result ? { jsonrpc: '2.0', id: msg.id, result } : { jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: problem } }
}

function bridge() {
  // stdio ↔ HTTP: one JSON-RPC message per line in, one per line out. Notes go to stderr (the app shows them in its MCP log).
  let problem = notConnected()
  const envKey = process.env.STEADMARK_KEY
  if (envKey) {
    // The buttons put the key in the app's settings. Take each such key once: an old one left there must not replace a newer stored key.
    const envKeyHash = createHash('sha256').update(envKey).digest('hex')
    if (load()?.envKeyHash !== envKeyHash) {
      try { save({ ...decodeKey(envKey), via: 'env', envKeyHash }) }
      catch (e) { problem = e.message; note(e.message) }
    }
  }
  if (!load()) note(problem)
  const reply = obj => process.stdout.write(`${JSON.stringify(obj)}\n`)
  createInterface({ input: process.stdin }).on('line', async (line) => {
    if (!line.trim()) return
    let msg
    try { msg = JSON.parse(line) }
    catch { return reply({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) }
    const requests = (Array.isArray(msg) ? msg : [msg]).filter(m => m?.id !== undefined && m.method)
    const cfg = load()
    if (!cfg) return requests.forEach(m => reply(answerWithoutKey(m, problem)))
    const refuse = (message, data) => requests.forEach(m => reply({ jsonrpc: '2.0', id: m.id, error: { code: -32000, message, ...(data ? { data } : {}) } }))
    try {
      const res = await post(session(cfg), msg)
      if (res.status === 202) return
      const body = await res.json().catch(() => null)
      if (res.ok && body) return reply(body)
      const text = body?.message ?? `SteadMark answered ${res.status}`
      note(`${res.status} ${text}`)
      refuse(text, { status: res.status, reason: body?.error ?? null })
    }
    catch (e) {
      note(e.message)
      refuse(e.message)
    }
  })
}

async function token() {
  const cfg = load()
  if (!cfg) die(notConnected())
  return session(cfg).token()
}

const COMMANDS = {
  connect, disconnect, update, upload, status, bridge, 'install-skills': installSkills,
  token: async () => { process.stdout.write(await token()) },
  headers: async () => { process.stdout.write(JSON.stringify({ Authorization: `Bearer ${await token()}` })) },
}

if (cmd === '--version' || cmd === 'version') say(VERSION)
else if (!Object.hasOwn(COMMANDS, cmd ?? '')) {
  die(`To connect an AI app, open ${WHERE_TO_CONNECT} and run the command it shows.\n\n  steadmark-mcp connect [key] --app ${APP_LIST}\n  steadmark-mcp update | status | disconnect --app NAME | upload <file> --ticket ID`)
}
else {
  try { await COMMANDS[cmd]() }
  catch (e) { die(e.message) }
}

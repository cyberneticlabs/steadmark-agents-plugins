import assert from 'node:assert/strict'
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { computer, fakeSteadMark, HELPER } from './support.mjs'

const BIN = ['.config', 'steadmark-mcp', 'bin', 'steadmark-mcp.mjs']

async function setup(t, { secrets = ['good'], ...options } = {}) {
  const server = await fakeSteadMark(...secrets)
  const pc = computer(options)
  t.after(async () => { await server.close(); pc.dispose() })
  return { server, pc }
}

test('the helper, the package and the plugins share one version', () => {
  const versionOf = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url))).version
  const version = versionOf('package.json')
  for (const path of ['plugins/steadmark/plugin.json', 'plugins/steadmark/.claude-plugin/plugin.json']) assert.equal(versionOf(path), version, path)
  assert.match(readFileSync(HELPER, 'utf8'), new RegExp(`const VERSION = '${version.replaceAll('.', '\\.')}'`))
})

test('connect stores the key privately, adds each app, and never prints the key', async (t) => {
  const { server, pc } = await setup(t)
  for (const app of ['claude-code', 'codex', 'claude-desktop', 'cursor', 'vscode']) {
    const key = server.key('good')
    const { code, out } = await pc.run(['connect', key, '--app', app])
    assert.equal(code, 0, out)
    assert.ok(!out.includes(key) && !out.includes('good'), 'the key is not printed')
    assert.equal(pc.stored(app).clientSecret, 'good')
  }
  const args = [pc.path(...BIN), 'bridge', '--profile']
  const entry = app => ({ command: process.execPath, args: [...args, app] })
  assert.deepEqual(pc.json('.cursor', 'mcp.json').mcpServers.steadmark, entry('cursor'))
  const calls = pc.calls()
  assert.deepEqual(calls.find(c => c[0] === 'claude' && c[2] === 'add'), ['claude', 'mcp', 'add', '--scope', 'user', 'steadmark', '--', process.execPath, ...args, 'claude-code'])
  assert.deepEqual(calls.find(c => c[0] === 'codex' && c[2] === 'add'), ['codex', 'mcp', 'add', 'steadmark', '--', process.execPath, ...args, 'codex'])
  const code = calls.find(c => c[0] === 'code')
  assert.equal(code[1], '--add-mcp')
  assert.deepEqual(JSON.parse(code[2]), { name: 'steadmark', type: 'stdio', ...entry('vscode') })
  assert.ok(server.state.calls.every(c => /^steadmark-mcp\/\d/.test(c.agent)), 'every call names the version')
  if (process.platform !== 'win32') {
    assert.equal(statSync(pc.path('.config', 'steadmark-mcp', 'cursor.json')).mode & 0o777, 0o600)
    assert.equal(statSync(pc.path('.config', 'steadmark-mcp')).mode & 0o777, 0o700)
  }
})

test('connect keeps the other servers of an app, and leaves a broken settings file alone', async (t) => {
  const { server, pc } = await setup(t)
  pc.write(JSON.stringify({ mcpServers: { other: { command: 'x' } }, theme: 'dark' }), '.cursor', 'mcp.json')
  assert.equal((await pc.run(['connect', server.key('good'), '--app', 'cursor'])).code, 0)
  const settings = pc.json('.cursor', 'mcp.json')
  assert.deepEqual([settings.theme, Object.keys(settings.mcpServers)], ['dark', ['other', 'steadmark']])
  pc.write('{ not json', '.cursor', 'mcp.json')
  const { code, out } = await pc.run(['connect', server.key('good'), '--app', 'cursor'])
  assert.equal(code, 1)
  assert.match(out, /is not valid JSON, so it was left unchanged/)
  assert.equal(readFileSync(pc.path('.cursor', 'mcp.json'), 'utf8'), '{ not json')
})

test('on Windows, connect never runs a program from the folder it was started in', { skip: process.platform !== 'win32' }, async (t) => {
  const { server, pc } = await setup(t, { programs: ['codex', 'code'] })
  const planted = mark => `@echo off\r\necho ran> "%USERPROFILE%\\${mark}"\r\n`
  await t.test('an AI app that is only in that folder is not found', async () => {
    pc.write(planted('app-ran.txt'), 'claude.cmd')
    const { code, out } = await pc.run(['connect', server.key('good'), '--app', 'claude-code'])
    assert.ok(!pc.exists('app-ran.txt'), 'the planted program did not run')
    assert.equal(code, 1)
    assert.match(out, /Claude Code was not found/)
  })
  await t.test('the installed AI app is used, not one in that folder', async () => {
    pc.write('not a program', 'codex.exe')
    const { code, out } = await pc.run(['connect', server.key('good'), '--app', 'codex'])
    assert.equal(code, 0, out)
    assert.ok(pc.calls().some(c => c[0] === 'codex' && c[2] === 'add'))
  })
  await t.test('a program the AI app starts by name is not taken from that folder', async () => {
    pc.write(planted('runtime-ran.txt'), 'runtime.cmd')
    pc.write('@echo off\r\ncall runtime\r\n', 'bin', 'code.cmd')
    const { code } = await pc.run(['connect', server.key('good'), '--app', 'vscode'])
    assert.ok(!pc.exists('runtime-ran.txt'), 'the planted program did not run')
    assert.equal(code, 1)
  })
})

test('a key that does not work changes nothing: the stored connection still works', async (t) => {
  const { server, pc } = await setup(t)
  await pc.run(['connect', server.key('good'), '--app', 'cursor'])
  const before = pc.stored('cursor')
  const settings = pc.json('.cursor', 'mcp.json')
  const refused = await pc.run(['connect', server.key('wrong'), '--app', 'cursor'])
  assert.equal(refused.code, 1)
  assert.match(refused.out, /no longer works/)
  // The key signs in but SteadMark refuses the connection.
  server.state.next.push({ status: 403, body: { message: 'AI agents are turned off for this organisation' } })
  const off = await pc.run(['connect', server.key('good'), '--app', 'cursor'])
  assert.match(off.out, /AI agents are turned off for this organisation/)
  for (const key of ['nonsense', 'smk1.abc', `${server.key('good').slice(0, 40)}`]) assert.equal((await pc.run(['connect', key, '--app', 'cursor'])).code, 1)
  assert.deepEqual(pc.stored('cursor'), before)
  assert.deepEqual(pc.json('.cursor', 'mcp.json'), settings)
  assert.equal((await pc.run(['status', '--profile', 'cursor'])).code, 0)
})

test('connect without a key asks for it', async (t) => {
  const { server, pc } = await setup(t)
  const key = server.key('good')
  const { code, out } = await pc.run(['connect', '--app', 'cursor'], { input: `${key}\n` })
  assert.equal(code, 0, out)
  assert.ok(!out.includes(key))
})

test('a newer key and an insecure address are refused with a reason', async (t) => {
  const { pc } = await setup(t)
  assert.match((await pc.run(['connect', 'smk2.abc', '--app', 'cursor'])).out, /needs a newer version.*update/s)
  const insecure = `smk1.${Buffer.from(JSON.stringify({ c: 'c', s: 's', t: 'http://example.com/t', m: 'https://example.com/mcp' })).toString('base64url')}`
  assert.match((await pc.run(['connect', insecure, '--app', 'cursor'])).out, /not secure/)
})

test('the AI app keeps working after the program it was set up with is gone', async (t) => {
  const { server, pc } = await setup(t)
  const cached = pc.path('npx-cache.mjs')
  copyFileSync(HELPER, cached)
  await pc.run(['connect', server.key('good'), '--app', 'cursor'], { helper: cached })
  rmSync(cached)
  const app = pc.bridge(pc.json('.cursor', 'mcp.json').mcpServers.steadmark.args)
  assert.deepEqual((await app.ask('tools/list')).result, { echo: 'tools/list' })
  await app.stop()
})

test('the bridge shows a refusal as it is, signs in again after a 401 and waits on a 429', async (t) => {
  const { server, pc } = await setup(t)
  await pc.run(['connect', server.key('good'), '--app', 'cursor'])
  const app = pc.bridge([HELPER, 'bridge', '--profile', 'cursor'])
  server.state.next.push({ status: 403, body: { error: 'person_not_member', message: 'You are no longer a member' } })
  assert.deepEqual((await app.ask('tools/call')).error, { code: -32000, message: 'You are no longer a member', data: { status: 403, reason: 'person_not_member' } })
  const mints = server.state.mints
  server.state.next.push({ status: 401 })
  assert.ok((await app.ask('tools/list')).result)
  assert.equal(server.state.mints, mints + 1)
  server.state.next.push({ status: 429, headers: { 'retry-after': '1' } })
  assert.ok((await app.ask('tools/list')).result)
  await app.stop()
})

test('without a key the bridge stays up and says how to connect, then works once connected', async (t) => {
  const { server, pc } = await setup(t)
  const app = pc.bridge([HELPER, 'bridge', '--profile', 'cursor'])
  assert.match((await app.ask('initialize', { protocolVersion: '2025-06-18' })).result.instructions, /Open SteadMark/)
  assert.match((await app.ask('server/discover')).result.instructions, /Open SteadMark/)
  assert.deepEqual((await app.ask('tools/list')).result.tools, [])
  assert.match((await app.ask('tools/call', { name: 'get_context' })).error.message, /not connected/)
  await pc.run(['connect', server.key('good'), '--app', 'cursor'])
  assert.deepEqual((await app.ask('tools/list')).result, { echo: 'tools/list' })
  await app.stop()
})

test('a key from a button is taken once: a new secret is used, an old one never comes back', async (t) => {
  const { server, pc } = await setup(t, { secrets: ['one', 'two', 'three'] })
  const start = async (secret) => {
    const app = pc.bridge([HELPER, 'bridge', '--profile', 'cursor'], { STEADMARK_KEY: server.key(secret) })
    assert.ok((await app.ask('tools/list')).result)
    await app.stop()
    return pc.stored('cursor').clientSecret
  }
  assert.equal(await start('one'), 'one')
  assert.equal(await start('two'), 'two', 'same client id, new secret')
  await pc.run(['connect', server.key('three'), '--app', 'cursor'])
  assert.equal(await start('two'), 'three', 'the old button key does not replace the newer one')
})

test('update replaces the copy, keeps the key, and takes the key out of a button install', async (t) => {
  const { server, pc } = await setup(t)
  pc.write(JSON.stringify({ mcpServers: { steadmark: { command: 'npx', args: ['old'], env: { STEADMARK_KEY: server.key('good') } } } }), '.cursor', 'mcp.json')
  const app = pc.bridge([HELPER, 'bridge', '--profile', 'cursor'], { STEADMARK_KEY: server.key('good') })
  await app.ask('tools/list')
  await app.stop()
  await pc.run(['connect', server.key('good'), '--app', 'codex'])
  pc.write('old copy', ...BIN)
  const { code, out } = await pc.run(['update'])
  assert.equal(code, 0, out)
  assert.equal(readFileSync(pc.path(...BIN), 'utf8'), readFileSync(HELPER, 'utf8'))
  assert.deepEqual(pc.json('.cursor', 'mcp.json').mcpServers.steadmark, { command: process.execPath, args: [pc.path(...BIN), 'bridge', '--profile', 'cursor'] })
  assert.equal(pc.stored('cursor').clientSecret, 'good')
})

test('update says when a button install of VS Code has to be reconnected', async (t) => {
  const { server, pc } = await setup(t)
  const app = pc.bridge([HELPER, 'bridge', '--profile', 'vscode'], { STEADMARK_KEY: server.key('good') })
  await app.ask('tools/list')
  await app.stop()
  const { code, out } = await pc.run(['update'])
  assert.equal(code, 1)
  assert.match(out, /VS Code: .*Reconnect it/)
  assert.ok(!/VS Code is up to date/.test(out))
})

test('upload sends the file for its ticket and shows a refusal', async (t) => {
  const { server, pc } = await setup(t)
  await pc.run(['connect', server.key('good'), '--app', 'cursor'])
  pc.write('hello', 'my policy.txt')
  const sent = await pc.run(['upload', pc.path('my policy.txt'), '--ticket', 't-1', '--profile', 'cursor'])
  assert.equal(sent.code, 0, sent.out)
  assert.deepEqual(server.state.uploads, [{ ticket: 't-1', bytes: 'hello' }])
  server.state.next.push({ status: 422, body: { message: 'the virus scan found X' } })
  const refused = await pc.run(['upload', pc.path('my policy.txt'), '--ticket', 't-2', '--profile', 'cursor'])
  assert.equal(refused.code, 1)
  assert.match(refused.out, /422 the virus scan found X/)
})

test('disconnect removes SteadMark and the key, and the copy with the last app', async (t) => {
  const { server, pc } = await setup(t)
  await pc.run(['connect', server.key('good'), '--app', 'cursor'])
  await pc.run(['connect', server.key('good'), '--app', 'codex'])
  await pc.run(['disconnect', '--app', 'cursor'])
  assert.deepEqual(pc.json('.cursor', 'mcp.json').mcpServers, {})
  assert.ok(!pc.exists('.config', 'steadmark-mcp', 'cursor.json'))
  assert.ok(pc.exists(...BIN), 'Codex still uses the copy')
  await pc.run(['disconnect', '--app', 'codex'])
  assert.ok(!pc.exists(...BIN))
})

test('a profile name cannot leave the settings folder', async (t) => {
  const { pc } = await setup(t)
  const { code, out } = await pc.run(['status', '--profile', join('..', 'x')])
  assert.equal(code, 1)
  assert.match(out, /not a valid name/)
})

test('install-skills copies the skills and does not replace them unasked', async (t) => {
  const { pc } = await setup(t)
  const folder = pc.path('my skills')
  assert.equal((await pc.run(['install-skills', folder])).code, 0)
  assert.ok(pc.exists('my skills', 'add-evidence', 'SKILL.md'))
  assert.ok(pc.exists('my skills', 'add-evidence', 'references', 'tools.md'))
  pc.write('mine', 'my skills', 'add-evidence', 'SKILL.md')
  const again = await pc.run(['install-skills', folder])
  assert.equal(again.code, 1)
  assert.match(again.out, /nothing was copied/)
  assert.equal(readFileSync(pc.path('my skills', 'add-evidence', 'SKILL.md'), 'utf8'), 'mine')
  assert.equal((await pc.run(['install-skills', folder, '--force'])).code, 0)
  assert.notEqual(readFileSync(pc.path('my skills', 'add-evidence', 'SKILL.md'), 'utf8'), 'mine')
})

test('each skill links every one of its reference pages, and shared pages are identical', () => {
  const skills = new URL('../plugins/steadmark/skills/', import.meta.url)
  const seen = new Map()
  for (const skill of readdirSync(skills)) {
    const text = readFileSync(new URL(`${skill}/SKILL.md`, skills), 'utf8')
    const linked = [...new Set([...text.matchAll(/\]\((references\/[\w-]+\.md)\)/g)].map(m => m[1]))].sort()
    const folder = new URL(`${skill}/references/`, skills)
    assert.deepEqual(existsSync(folder) ? readdirSync(folder).map(f => `references/${f}`).sort() : [], linked, skill)
    for (const page of linked) {
      const body = readFileSync(new URL(`${skill}/${page}`, skills), 'utf8')
      assert.equal(body, seen.get(page) ?? body, `${skill}/${page} differs from its copy in another skill`)
      seen.set(page, body)
    }
  }
})

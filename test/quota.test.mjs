import test from 'node:test'
import assert from 'node:assert/strict'
import { chmod, link, mkdtemp, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { MAX_AGE_MS, SNAPSHOT_FILENAME, parseSnapshot, readQuota } from '../src/cc-switch.mjs'
import { statusDisplay } from '../src/quota.mjs'
import { startQuotaStatus } from '../src/worker.mjs'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const now = Date.now()
const raw = {
  version: 1,
  queriedAt: now,
  fiveHour: { remainingPercent: 85, resetsAt: now + 3 * HOUR + 11 * MINUTE },
  weekly: { remainingPercent: 93, resetsAt: now + (6 * 24 + 16) * HOUR },
}
const snapshot = parseSnapshot(raw, now)
const expected = 'AGY 85% 3h 11m · 93% 6d 16h'

async function snapshotPath(t) {
  const dir = await mkdtemp(join(tmpdir(), 'agy-quota-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return join(dir, SNAPSHOT_FILENAME)
}

test('shows the CC Switch snapshot in short-window then long-window order', () => {
  const status = statusDisplay(snapshot, now)
  assert.equal(status.text, expected)
  assert.match(status.tooltip, /Gemini 5 小时：剩余 85%/)
  assert.match(status.tooltip, /Gemini 每周：剩余 93%/)
  assert.match(status.tooltip, /CC Switch .* 快照/)
})

test('keeps real zero and full quota without inventing reset times', () => {
  const input = { ...raw, fiveHour: { remainingPercent: 0 }, weekly: { remainingPercent: 100 } }
  assert.equal(statusDisplay(parseSnapshot(input, now), now).text, 'AGY 0% · 100%')
})

test('does not surface a window that has reset since CC Switch observed it', () => {
  const input = { ...raw, fiveHour: { remainingPercent: 85, resetsAt: now } }
  assert.equal(statusDisplay(parseSnapshot(input, now), now).text, 'AGY — · 93% 6d 16h')
  const expired = { ...input, weekly: { remainingPercent: 93, resetsAt: now - 1 } }
  assert.match(statusDisplay(parseSnapshot(expired, now), now).tooltip, /已重置/)
})

test('validates versions, timestamps, percentages and times without passing through extra data', () => {
  const invalid = { remainingPercent: 101, resetsAt: 'person@example.invalid' }
  assert.deepEqual(parseSnapshot({ ...raw, version: 2 }, now), { status: 'invalid' })
  assert.deepEqual(parseSnapshot({ ...raw, queriedAt: null }, now), { status: 'invalid' })
  assert.deepEqual(parseSnapshot({ ...raw, queriedAt: now + 61_000 }, now), { status: 'invalid' })
  assert.deepEqual(parseSnapshot({ ...raw, queriedAt: now - MAX_AGE_MS }, now), { status: 'stale' })
  assert.deepEqual(parseSnapshot({ ...raw, fiveHour: invalid, weekly: invalid }, now), { status: 'invalid' })
  const rawWithExtraData = { ...raw, account: 'person@example.invalid', fiveHour: invalid }
  const clean = parseSnapshot(rawWithExtraData, now)
  assert.equal(statusDisplay(clean, now).text, 'AGY — · 93% 6d 16h')
  assert.doesNotMatch(JSON.stringify(clean), /example\.invalid/)
})

test('reads a private atomic replacement and clears the view when the file is removed', async (t) => {
  const file = await snapshotPath(t)
  assert.deepEqual(await readQuota(undefined, file, now), { status: 'no-export' })
  await writeFile(file, JSON.stringify(raw), { mode: 0o600 })
  assert.deepEqual(await readQuota(undefined, file, now), snapshot)

  const next = { ...raw, fiveHour: { remainingPercent: 3 } }
  await writeFile(`${file}.next`, JSON.stringify(next), { mode: 0o600 })
  await rename(`${file}.next`, file)
  assert.equal((await readQuota(undefined, file, now)).fiveHour?.remainingPercent, 3)
  await rm(file)
  assert.deepEqual(await readQuota(undefined, file, now), { status: 'no-export' })
})

test('fails closed for malformed, oversized, public, and symlink files', async (t) => {
  const file = await snapshotPath(t)
  const check = async () => assert.deepEqual(await readQuota(undefined, file, now), { status: 'invalid' })
  await writeFile(file, 'not JSON', { mode: 0o600 })
  await check()
  await writeFile(file, ' '.repeat(4097))
  await check()
  await writeFile(file, JSON.stringify(raw))
  await chmod(file, 0o644)
  await check()
  await chmod(file, 0o600)
  await rename(file, `${file}.target`)
  await symlink(`${file}.target`, file)
  await check()
  await rm(file)
  await link(`${file}.target`, file)
  await check()
})

test('coalesces refreshes, clears stale values, and stops when deactivated', async () => {
  let refresh
  let calls = 0
  let answer
  const output = []
  const orca = {
    commands: { register: (_, fn) => { refresh = fn; return { dispose: () => { refresh = undefined } } } },
    host: { call: async (method, patch) => { assert.equal(method, 'statusBar.update'); output.push(patch.text) } },
    log: (message) => assert.fail(message),
  }
  const read = async () => {
    calls++
    return new Promise((resolve) => { answer = resolve })
  }
  const stop = startQuotaStatus(orca, read)
  try {
    const first = refresh()
    const other = refresh()
    assert.equal(calls, 1)
    answer(snapshot)
    await Promise.all([first, other])
    assert.deepEqual(output, [expected])

    const unchanged = refresh()
    answer(snapshot)
    await unchanged
    assert.equal(output.length, 1)

    const missing = refresh()
    answer({ status: 'no-export' })
    await missing
    assert.equal(output.at(-1), 'AGY —')

    const shuttingDown = refresh()
    stop()
    answer(snapshot)
    await shuttingDown
    assert.equal(output.length, 2)
    assert.equal(refresh, undefined)
  } finally {
    if (refresh) stop()
  }
})

test('reads the file periodically without a user click', async (t) => {
  const file = await snapshotPath(t)
  const texts = []
  let notify
  const changed = new Promise((resolve) => { notify = resolve })
  const orca = {
    commands: { register: () => ({ dispose() {} }) },
    host: {
      call: async (_, patch) => {
        texts.push(patch.text)
        if (texts.length === 1) await writeFile(file, JSON.stringify(raw), { mode: 0o600 })
        if (texts.length === 2) notify()
      },
    },
    log: (message) => assert.fail(message),
  }
  const stop = startQuotaStatus(orca, (signal) => readQuota(signal, file), 10)
  const timeout = new AbortController()
  try {
    await Promise.race([changed, delay(1000, null, { signal: timeout.signal }).then(() => assert.fail('poll timed out'))])
    assert.deepEqual(texts, ['AGY —', expected])
  } finally {
    timeout.abort()
    stop()
  }
})

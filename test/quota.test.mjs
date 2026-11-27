import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { statusDisplay } from '../src/quota.mjs'
import { startQuotaStatus } from '../src/worker.mjs'

const snapshot = {
  status: 'ready',
  fiveHour: { remainingPercent: 85, resetIn: '3h11m' },
  weekly: { remainingPercent: 93, resetIn: '6d16h' },
}

test('matches the Codex order: remaining quota and reset for 5h, then weekly', () => {
  const status = statusDisplay(snapshot)
  assert.equal(status.text, 'AGY 85% 3h 11m · 93% 6d 16h')
  assert.match(status.tooltip, /Gemini 5 小时：剩余 85%/)
  assert.match(status.tooltip, /Gemini 每周：剩余 93%/)
})

test('shows zero and full quota without inventing reset times', () => {
  assert.equal(statusDisplay({
    status: 'ready', fiveHour: { remainingPercent: 0 }, weekly: { remainingPercent: 100 },
  }).text, 'AGY 0% · 100%')
})

test('does not echo invalid quota values or account details', () => {
  assert.equal(statusDisplay({
    status: 'ready', fiveHour: { remainingPercent: 101 },
    weekly: { remainingPercent: 91, resetIn: 'person@example.invalid' },
  }).text, 'AGY — · 91%')
  assert.equal(statusDisplay({ status: 'ready', fiveHour: { remainingPercent: '85' } }).text, 'AGY —')
  assert.match(statusDisplay({ status: 'no-access' }).tooltip, /辅助功能/)
})

test('coalesces refreshes, and clears values when the active account is no longer readable', async () => {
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
    assert.deepEqual(output, ['AGY 85% 3h 11m · 93% 6d 16h'])

    const unchanged = refresh()
    answer(snapshot)
    await unchanged
    assert.equal(output.length, 1)

    const missing = refresh()
    answer({ status: 'no-active-quota' })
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

test('polls without a user click', async () => {
  const texts = []
  let done
  const secondUpdate = new Promise((resolve) => { done = resolve })
  const orca = {
    commands: { register: () => ({ dispose() {} }) },
    host: { call: async (_, patch) => { if (texts.push(patch.text) === 2) done() } },
    log: (message) => assert.fail(message),
  }
  let attempts = 0
  const stop = startQuotaStatus(orca, async () => {
    if (++attempts === 1) return { status: 'not-running' }
    return snapshot
  }, 10)
  const timeout = new AbortController()
  try {
    await Promise.race([secondUpdate, delay(1000, null, { signal: timeout.signal }).then(() => assert.fail('poll timed out'))])
    assert.deepEqual(texts, ['AGY —', 'AGY 85% 3h 11m · 93% 6d 16h'])
  } finally {
    timeout.abort()
    stop()
  }
})

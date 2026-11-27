import { readQuota } from './cc-switch.mjs'
import { statusDisplay } from './quota.mjs'

const POLL_MS = 30_000
const UPDATE = 'statusBar.update'
let stop

export function startQuotaStatus(orca, read = readQuota, pollMs = POLL_MS) {
  const lifetime = new AbortController()
  const { signal } = lifetime
  let pending
  let displayed

  async function update() {
    let snapshot
    try {
      snapshot = await read(signal)
    } catch {
      snapshot = { status: 'helper-error' }
    }
    if (signal.aborted) return
    const display = statusDisplay(snapshot)
    if (display.text === displayed?.text && display.tooltip === displayed.tooltip) return
    try {
      await orca.host.call(UPDATE, { id: 'quota', ...display }, { signal })
      displayed = display
    } catch {
      if (!signal.aborted) orca.log('Could not update the AGY quota status item.')
    }
  }

  function refresh() {
    if (!signal.aborted) pending ??= update().finally(() => { pending = undefined })
    return pending
  }

  const command = orca.commands.register('agy-gemini-quota.refresh', async () => { await refresh() })
  const timer = setInterval(refresh, pollMs)
  const initial = setTimeout(refresh, 0)
  return () => {
    lifetime.abort()
    clearTimeout(initial)
    clearInterval(timer)
    command.dispose()
  }
}

export default function activate(orca) {
  deactivate()
  if (orca.host.has(UPDATE)) stop = startQuotaStatus(orca)
}

export function deactivate() {
  stop?.()
  stop = undefined
}

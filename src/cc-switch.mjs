import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const SNAPSHOT_FILENAME = 'agy-current-quota-v1.json'
export const MAX_AGE_MS = 30 * 60_000
const MAX_BYTES = 4096
const MAX_CLOCK_SKEW_MS = 60_000

function quotaWindow(value) {
  const remaining = value?.remainingPercent
  if (!Number.isInteger(remaining) || remaining < 0 || remaining > 100) return undefined
  const resetsAt = value.resetsAt
  if (resetsAt != null && (!Number.isSafeInteger(resetsAt) || resetsAt <= 0)) return undefined
  return { remainingPercent: remaining, resetsAt: resetsAt ?? null }
}

export function parseSnapshot(raw, now = Date.now()) {
  if (raw?.version !== 1 || !Number.isSafeInteger(raw.queriedAt) || raw.queriedAt <= 0
      || raw.queriedAt > now + MAX_CLOCK_SKEW_MS) return { status: 'invalid' }
  if (now - raw.queriedAt >= MAX_AGE_MS) return { status: 'stale' }

  const fiveHour = quotaWindow(raw.fiveHour)
  const weekly = quotaWindow(raw.weekly)
  if (!fiveHour && !weekly) return { status: 'invalid' }
  return { status: 'ready', queriedAt: raw.queriedAt, fiveHour, weekly }
}

export async function readQuota(
  signal,
  file = join(homedir(), '.cc-switch', SNAPSHOT_FILENAME),
  now = Date.now(),
) {
  let handle
  try {
    signal?.throwIfAborted()
    handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    const info = await handle.stat()
    const uid = process.getuid?.()
    if (!info.isFile() || info.nlink !== 1 || (uid !== undefined && info.uid !== uid)
        || info.size > MAX_BYTES || (info.mode & 0o077) !== 0) return { status: 'invalid' }
    const buffer = Buffer.alloc(info.size + 1)
    let offset = 0
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, null)
      if (!bytesRead) break
      offset += bytesRead
    }
    if (offset !== info.size) return { status: 'invalid' }
    signal?.throwIfAborted()
    return parseSnapshot(JSON.parse(buffer.toString('utf8', 0, offset)), now)
  } catch (error) {
    if (error?.code === 'ENOENT') return { status: 'no-export' }
    if (error instanceof SyntaxError || error?.code === 'ELOOP') return { status: 'invalid' }
    return { status: 'unreadable' }
  } finally {
    await handle?.close()
  }
}

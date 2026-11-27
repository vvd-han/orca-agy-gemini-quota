import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const runFile = promisify(execFile)
const reader = fileURLToPath(new URL('../bin/read-cc-switch', import.meta.url))

export async function readQuota(signal) {
  if (process.platform !== 'darwin') return { status: 'unsupported' }
  try {
    const { stdout } = await runFile(reader, [], { signal, timeout: 8_000, maxBuffer: 4_096 })
    return JSON.parse(stdout)
  } catch (error) {
    const missing = error.code === 'ENOENT' || error.code === 'EACCES'
    return { status: missing ? 'helper-missing' : 'helper-error' }
  }
}

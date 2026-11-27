const unavailable = {
  'no-export': '未找到 CC Switch 额度快照。需要支持快照导出的 CC Switch；插件不会发起查询。',
  invalid: 'CC Switch 额度快照格式或文件权限不符合要求。',
  stale: 'CC Switch 的额度快照已超过 30 分钟，等待它的下一次查询结果。',
  unreadable: '无法读取 CC Switch 的本地额度快照。点击重新读文件。',
  'windows-reset': '快照中的额度窗口已重置，等待 CC Switch 的下一次查询结果。',
}

const time = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

function displayWindow(value, now) {
  const percent = value?.remainingPercent
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) return null
  const resetAt = value.resetsAt
  if (resetAt == null) return { percent, reset: '' }
  if (!Number.isSafeInteger(resetAt) || resetAt <= now) return null

  const minutes = Math.ceil((resetAt - now) / 60_000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  const reset = days ? `${days}d ${hours % 24}h` : hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`
  return { percent, reset }
}

export function statusDisplay(snapshot, now = Date.now()) {
  if (snapshot?.status === 'ready') {
    const fiveHour = displayWindow(snapshot.fiveHour, now)
    const weekly = displayWindow(snapshot.weekly, now)
    if (fiveHour || weekly) {
      const short = (window) => window ? `${window.percent}%${window.reset ? ` ${window.reset}` : ''}` : '—'
      const detail = (label, window) => `${label}：${window ? `剩余 ${window.percent}%${window.reset ? `，${window.reset} 后重置` : ''}` : '暂无数据'}`
      return {
        text: `AGY ${short(fiveHour)} · ${short(weekly)}`,
        tooltip: `${detail('Gemini 5 小时', fiveHour)} ｜ ${detail('Gemini 每周', weekly)} ｜ CC Switch ${time.format(snapshot.queriedAt)} 快照；点击重新读文件`,
      }
    }
    return { text: 'AGY —', tooltip: unavailable['windows-reset'] }
  }
  const status = snapshot?.status
  return {
    text: 'AGY —',
    tooltip: typeof status === 'string' && Object.hasOwn(unavailable, status) ? unavailable[status] : unavailable.unreadable,
  }
}

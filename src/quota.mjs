const unavailable = {
  'not-running': '请打开 CC Switch。',
  'no-access': '请在 macOS「隐私与安全性 → 辅助功能」允许 Orca，然后点击重读。',
  'no-quota-view': '请在 CC Switch 打开「授权中心」，让 Antigravity 账号区加载完成。',
  'no-active-quota': 'CC Switch 暂未显示「agy 在用」账号的 Gemini 额度。请在授权中心刷新该账号。',
  'helper-missing': '本机读取器缺失或不可执行，请按 README 打包后重新安装插件。',
  'helper-error': '读取 CC Switch 失败。请检查授权中心，或点击重试。',
  unsupported: '此插件仅支持 macOS 本机的 CC Switch。',
}

function displayWindow(value) {
  const percent = value?.remainingPercent
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) return null
  const raw = value.resetIn
  const reset = typeof raw === 'string' && raw.length <= 16
    && /^(?:\d{1,3}d\s*)?(?:\d{1,3}h\s*)?(?:\d{1,3}m)?$/.test(raw)
    ? raw.replace(/([dh])\s*(?=\d)/g, '$1 ').trim()
    : ''
  return { percent, reset }
}

export function statusDisplay(snapshot) {
  if (snapshot?.status === 'ready') {
    const fiveHour = displayWindow(snapshot.fiveHour)
    const weekly = displayWindow(snapshot.weekly)
    if (fiveHour || weekly) {
      const short = (window) => window ? `${window.percent}%${window.reset ? ` ${window.reset}` : ''}` : '—'
      const detail = (label, window) => `${label}：${window ? `剩余 ${window.percent}%${window.reset ? `，${window.reset} 后重置` : ''}` : '暂无数据'}`
      return {
        text: `AGY ${short(fiveHour)} · ${short(weekly)}`,
        tooltip: `${detail('Gemini 5 小时', fiveHour)} ｜ ${detail('Gemini 每周', weekly)} ｜ 来自 CC Switch；点击重新读取`,
      }
    }
    return { text: 'AGY —', tooltip: unavailable['no-active-quota'] }
  }
  const status = snapshot?.status
  return {
    text: 'AGY —',
    tooltip: typeof status === 'string' && Object.hasOwn(unavailable, status) ? unavailable[status] : unavailable['helper-error'],
  }
}

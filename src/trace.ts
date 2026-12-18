// Keep diagnostics local. Never inspect input values, key names or clipboard data.
const transferKey = 'cva-keyboard-trace-v1'
const events = [
  'touchstart',
  'touchend',
  'pointerdown',
  'pointerup',
  'click',
  'focus',
  'blur',
  'input',
]
export function trace(native = false) {
  const viewport = window.visualViewport
  const height = () => Math.round(viewport?.height ?? innerHeight)
  const initial = height()
  const start = performance.now()
  const standalone =
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  const header =
    'CVA keyboard v1 · ' +
    (native ? 'D 原生頁' : 'ABC') +
    ' · ' +
    (standalone ? 'Standalone PWA' : 'Browser') +
    ' · 初始高度 ' +
    initial +
    'px'
  let previous = ''
  if (native) {
    try {
      previous = sessionStorage.getItem(transferKey) ?? ''
      sessionStorage.removeItem(transferKey)
    } catch {
      /* storage disabled */
    }
  }
  const lines: string[] = []
  const output = document.querySelector<HTMLElement>('#trace-log')!
  const report = () => [previous, header, ...lines].filter(Boolean).join('\n')
  const id = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return '-'
    const code = target.dataset.probe
    return code && ['A', 'B', 'C', 'D'].includes(code) ? code : target.tagName
  }
  let current = '-'
  let alive = true
  let timer = 0
  function log(type: string) {
    if (!alive) return
    const h = height()
    const state =
      initial - h > 120 ? '高度縮小，可能已開啟鍵盤' : '未偵測明顯縮小'
    lines.push(
      Math.round(performance.now() - start) +
        'ms ' +
        current +
        ' ' +
        type +
        ' 焦點=' +
        id(document.activeElement) +
        ' 高度=' +
        h,
    )
    if (lines.length > 100) lines.shift()
    output.textContent = report()
    output.scrollTop = output.scrollHeight
    document.querySelector('#trace-state')!.textContent =
      '焦點 ' + id(document.activeElement) + ' · ' + h + 'px · ' + state
  }
  function capture(e: Event) {
    const field = id(e.target)
    if (!['A', 'B', 'C', 'D'].includes(field)) return
    current = field
    log(e.type)
    if (e.type === 'focus') {
      clearTimeout(timer)
      timer = window.setTimeout(() => log('focus+800ms'), 800)
    }
  }
  const resize = () => log('resize')
  const visibility = () => log(document.visibilityState)
  events.forEach((t) =>
    document.addEventListener(t, capture, { capture: true, passive: true }),
  )
  viewport?.addEventListener('resize', resize)
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', visibility)
  const copy = document.querySelector<HTMLButtonElement>('#trace-copy')!
  const message = document.querySelector<HTMLElement>('#trace-message')!
  async function copyReport() {
    try {
      await navigator.clipboard.writeText(report())
      message.textContent = '已複製，請貼回對話。'
    } catch {
      const selection = window.getSelection()
      selection?.selectAllChildren(output)
      message.textContent = '請長按下方紀錄並複製，或截圖回傳。'
    }
  }
  copy.addEventListener('click', copyReport)
  log('start')
  return {
    transfer() {
      try {
        sessionStorage.setItem(transferKey, report())
      } catch {
        if (!confirm('無法暫存紀錄，請先複製 A–C。仍要繼續嗎？')) return
      }
      location.assign('/keyboard.html')
    },
    stop() {
      alive = false
      clearTimeout(timer)
      events.forEach((t) => document.removeEventListener(t, capture, true))
      viewport?.removeEventListener('resize', resize)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', visibility)
      copy.removeEventListener('click', copyReport)
    },
  }
}

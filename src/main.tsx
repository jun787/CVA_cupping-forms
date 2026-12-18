import { createRoot } from 'react-dom/client'
import { useState, useRef, useEffect } from 'react'
import {
  attributes,
  named,
  createSample,
  type Library,
  type Sample,
} from './model'
import { connect, legacyCount } from './storage'
import { Drawer, Modal } from './Library'
import { Card, Results, labels, type Page } from './Assessment'
import './styles.css'

function App({ store }: { store: Awaited<ReturnType<typeof connect>> }) {
  const [db, set] = useState(store.data),
    [drawer, show] = useState(store.data.sessions.length > 0),
    [sid, session] = useState(''),
    [focus, only] = useState(''),
    [selected, choose] = useState(''),
    [single, mode] = useState(false)
  const [page, tab] = useState<Page>('desc'),
    [step, go] = useState(0),
    [status, report] = useState('本機自動儲存'),
    [legacy, warn] = useState('')
  const [prompt, request] = useState<{
    title: string
    value: string
    done: (v: string) => void
  }>()
  const pending = useRef(0)
  useEffect(() => {
    legacyCount()
      .catch(() => null)
      .then((n) =>
        warn(
          n === null
            ? '無法檢查舊版資料，舊庫維持原狀。'
            : n
              ? '偵測到 ' +
                n +
                ' 筆舊版 PDF 紀錄，需另行遷移。新版備份不含舊資料。'
              : '',
        ),
      )
    function before(e: BeforeUnloadEvent) {
      if (pending.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', before)
    return () => window.removeEventListener('beforeunload', before)
  }, [])
  function change(next: Library) {
    set(next)
    pending.current++
    report('儲存中…')
    store
      .commit(next)
      .then(() => {
        if (!--pending.current) report('已儲存於本機')
      })
      .catch((e) => report('未儲存，請先完整備份。' + e.message))
  }
  function ask(title: string, value: string, done: (v: string) => void) {
    request({ title, value, done })
  }
  function navigate(p: Page) {
    tab(p)
    go(0)
  }
  function open(id: string, sample = '') {
    session(id)
    only(sample)
    choose(sample)
    mode(false)
    navigate(sample ? 'results' : 'desc')
    show(!id)
  }
  const active = db.sessions.find((t) => t.id === sid)
  const all = db.samples
    .filter((s) => s.sessionId === sid)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const rows = focus ? all.filter((s) => s.id === focus) : all
  const current = rows.find((s) => s.id === selected) ?? rows[0]
  function start(kind: 'session' | 'sample' | 'append') {
    ask(
      kind === 'session'
        ? '新增杯測場次'
        : kind === 'sample'
          ? '新增樣本'
          : '新增同場樣本',
      kind === 'session'
        ? '杯測 ' + new Date().toLocaleDateString('zh-TW')
        : '',
      (name) => {
        const append = kind === 'append' && active
        const t = append || named(name)
        const s = kind === 'session' ? null : createSample(name, t.id)
        change({
          ...db,
          sessions: append ? db.sessions : [...db.sessions, t],
          samples: s ? [...db.samples, s] : db.samples,
        })
        if (!append || page === 'results') open(t.id)
        else {
          only('')
          mode(false)
        }
        choose(s?.id ?? '')
      },
    )
  }
  function save() {
    change({
      ...db,
      samples: db.samples.map((s) =>
        rows.includes(s) ? { ...s, saved: true } : s,
      ),
    })
  }
  const steps =
    page === 'desc' ? attributes.slice(0, 7) : [...attributes, '杯況與瑕疵']
  const count = (i: number) =>
    rows.filter((s) => page !== 'results' && s[page][i]?.score != null).length +
    ' / ' +
    rows.length
  const last = step === steps.length - 1
  const add = (
    <button
      className="btn primary"
      onClick={() => start(active ? 'append' : 'sample')}
    >
      ＋ {active ? '新增同場樣本' : '新增樣本'}
    </button>
  )
  return (
    <main className="shell">
      <header className="session">
        <button
          className="menu-icon"
          aria-label="杯測資料"
          onClick={() => show(true)}
        >
          <span />
          <span />
          <span />
        </button>
        <div className="session-title">
          <h1>{(focus ? current?.name : active?.name) ?? '杯測評估'}</h1>
          <div
            role="status"
            className={'sub ' + (status.startsWith('未') ? 'danger-text' : '')}
          >
            {active && all.length + ' 組樣本 · '}
            {status}
          </div>
        </div>
        <div className="actions">
          {!active && (
            <button className="btn" onClick={() => start('session')}>
              ＋ 新增杯測場次
            </button>
          )}
          {focus && all.length > 1 && (
            <button className="btn" onClick={() => only('')}>
              同場比較
            </button>
          )}
          {add}
          {current && (
            <button className="btn" onClick={save}>
              儲存杯測
            </button>
          )}
        </div>
      </header>
      {legacy && <p>{legacy}</p>}
      {current && (
        <nav className="tabs">
          {(['desc', 'aff', 'results'] as const).map((p, i) => (
            <button
              key={p}
              className={'tab ' + (page === p ? 'active' : '')}
              onClick={() => navigate(p)}
            >
              {['描述性評估', '情感性評估', '結果比較'][i]}
            </button>
          ))}
        </nav>
      )}
      {!current ? (
        <section className="panel empty">
          <h2>
            {active
              ? '尚未加入樣本'
              : db.sessions.length
                ? '選擇杯測資料'
                : '尚無杯測資料'}
          </h2>
          <p>
            {active
              ? '可加入多組咖啡同場比較。'
              : db.sessions.length
                ? '從左上角選單開啟紀錄或開始新的評估。'
                : '直接新增樣本即可開始評估。'}
          </p>
          {add}
        </section>
      ) : page === 'results' ? (
        <section className="panel">
          <h2>評估結果</h2>
          <Results rows={rows} />
          <button className="btn primary" onClick={save}>
            儲存杯測
          </button>
        </section>
      ) : (
        <section className="layout">
          <aside className="side">
            <div className="side-title">評估項目</div>
            {steps.map((a, i) => (
              <button
                key={a}
                className={'step ' + (step === i ? 'active' : '')}
                onClick={() => go(i)}
              >
                {a}
                <span className="count">{i !== 8 && count(i)}</span>
              </button>
            ))}
          </aside>
          <section className="panel">
            <div className="panel-top">
              <div>
                <h2>{steps[step]}</h2>
                <div className="sub">
                  {step === 8
                    ? '依杯號記錄杯況'
                    : page === 'desc'
                      ? '感官強度評估 · 0–15'
                      : '品質感受評估 · 1–9'}
                </div>
              </div>
              {rows.length > 1 && (
                <div className="switch">
                  {[false, true].map((x) => (
                    <button
                      key={+x}
                      className={single === x ? 'active' : ''}
                      onClick={() => mode(x)}
                    >
                      {x ? '單' : '多'}樣本
                    </button>
                  ))}
                </div>
              )}
            </div>
            {single && rows.length > 1 && (
              <div className="sample-select">
                {rows.map((s) => (
                  <button
                    key={s.id}
                    className={current === s ? 'active' : ''}
                    onClick={() => choose(s.id)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
            <div
              className={
                'cards ' + (single || rows.length === 1 ? 'single' : '')
              }
            >
              {(single ? [current] : rows).map((s) => (
                <Card
                  key={s.id + page + step}
                  s={s}
                  label={labels(all.indexOf(s))}
                  step={step}
                  page={page}
                  update={(patch: Partial<Sample>) =>
                    change({
                      ...db,
                      samples: db.samples.map((x) =>
                        x === s ? { ...x, ...patch } : x,
                      ),
                    })
                  }
                />
              ))}
            </div>
            <div className="bottom">
              <span className="progress">
                {step === 8 ? '確認各樣本的杯況' : '本項完成 ' + count(step)}
              </span>
              <button
                className="btn primary"
                onClick={() => {
                  if (last) navigate(page === 'desc' ? 'aff' : 'results')
                  else go(step + 1)
                  window.scrollTo(0, 0)
                }}
              >
                {last
                  ? page === 'desc'
                    ? '開始情感性評估'
                    : '查看結果'
                  : '下一項：' + steps[step + 1]}
              </button>
            </div>
          </section>
        </section>
      )}
      {drawer && (
        <Drawer
          {...{ db, ask, open, start }}
          close={() => show(false)}
          change={(next) => {
            change(next)
            if (focus && !next.samples.some((s) => s.id === focus)) only('')
          }}
          addGroup={() =>
            ask('新增群組', '', (v) =>
              change({ ...db, groups: [...db.groups, named(v)] }),
            )
          }
        />
      )}
      {prompt && (
        <Modal title={prompt.title} close={() => request(undefined)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const v = String(new FormData(e.currentTarget).get('name')).trim()
              if (v) {
                prompt.done(v)
                request(undefined)
              }
            }}
          >
            <input
              required
              name="name"
              aria-label="名稱"
              autoFocus
              defaultValue={prompt.value}
            />
            <div className="dialog-buttons">
              <button className="btn primary">確認</button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  )
}
const root = createRoot(document.getElementById('root')!)
connect()
  .then((store) => root.render(<App store={store} />))
  .catch(() =>
    root.render(
      <p>無法開啟 IndexedDB，請確認瀏覽器允許本機儲存後重新載入。</p>,
    ),
  )

import { createPortal } from 'react-dom'
import { useId, useLayoutEffect, useRef } from 'react'
import { useState, type ReactNode } from 'react'
import { pack, plan, ungroup, type Library, type Sample } from './model'
export function Modal({
  title,
  close,
  children,
  formId,
}: {
  title: string
  close: () => void
  formId?: string
  children: ReactNode
}) {
  const heading = useId()
  const panel = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const root = document.getElementById('root')!
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    root.inert = true
    document.body.style.overflow = 'hidden'
    // Touch devices need the user's tap to focus the editable field.
    const field = panel.current?.querySelector('input')
    if (field && !navigator.maxTouchPoints) field.focus()
    else panel.current?.focus({ preventScroll: true })
    return () => {
      root.inert = false
      document.body.style.overflow = overflow
      if (previous instanceof HTMLButtonElement)
        previous.focus({ preventScroll: true })
    }
  }, [])
  return createPortal(
    <div className="modal-layer">
      <section
        className="modal-panel"
        role="dialog"
        ref={panel}
        aria-modal="true"
        aria-labelledby={heading}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            close()
            return
          }
          if (e.key !== 'Tab') return
          const controls = e.currentTarget.querySelectorAll<HTMLElement>(
            'input:not([disabled]),button:not([disabled]),select:not([disabled])',
          )
          const first = controls[0],
            last = controls[controls.length - 1]
          if (
            e.shiftKey &&
            (e.target === first || e.target === e.currentTarget)
          ) {
            e.preventDefault()
            last?.focus()
          } else if (!e.shiftKey && e.target === last) {
            e.preventDefault()
            first?.focus()
          }
        }}
      >
        <h3 id={heading}>{title}</h3>
        {children}
        <div className="dialog-buttons">
          <button className="btn" onClick={close}>
            關閉
          </button>
          {formId && (
            <button className="btn primary" form={formId} type="submit">
              確認
            </button>
          )}
        </div>
      </section>
    </div>,
    document.body,
  )
}
export async function send(db: Library, ids?: string[]) {
  const file = new File(
    [pack(db, ids)],
    'CVA-' + (ids ? 'samples' : 'backup') + '-' + Date.now() + '.json',
    { type: 'application/json' },
  )
  try {
    if (ids && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] })
      return
    }
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return
  }
  const link = document.createElement('a')
  link.download = file.name
  link.href = URL.createObjectURL(file)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
type Props = {
  db: Library
  change: (next: Library) => void
  close: () => void
  start: (kind: 'sample' | 'session') => void
  open: (session: string, focus?: string) => void
  ask: (title: string, value: string, done: (v: string) => void) => void
  addGroup: () => void
}
export function Drawer({
  db,
  change,
  close,
  start,
  open,
  ask,
  addGroup,
}: Props) {
  const [asc, sort] = useState(false),
    [fold, toggle] = useState<string[]>([]),
    [action, setAction] = useState<Sample>(),
    [selected, select] = useState<string[]>([]),
    [preview, review] = useState<ReturnType<typeof plan>>()
  function move(id: string, groupId: string | null) {
    change({
      ...db,
      samples: db.samples.map((s) => (s.id === id ? { ...s, groupId } : s)),
    })
    setAction(undefined)
  }
  async function read(file: File) {
    try {
      review(plan(db, await file.text()))
    } catch {
      alert('檔案格式、版本或資料關聯錯誤，未變更任何資料。')
    }
  }
  function apply(next: Library) {
    change(next)
    review(undefined)
    select([])
    open('')
  }
  function group(id: string | null, name: string) {
    const rows = db.samples
      .filter((s) => s.groupId === id)
      .sort((a, b) => (asc ? 1 : -1) * a.createdAt.localeCompare(b.createdAt))
    return (
      <div
        key={id ?? 'root'}
        className={id ? 'group' : 'root-drop'}
        onDragOver={(e) => {
          e.preventDefault()
          e.currentTarget.classList.add('dragover')
        }}
        onDragLeave={(e) => e.currentTarget.classList.remove('dragover')}
        onDrop={(e) => {
          e.preventDefault()
          e.currentTarget.classList.remove('dragover')
          move(e.dataTransfer.getData('text/plain'), id)
        }}
      >
        {id && (
          <div className="group-head">
            <button
              className="group-name"
              onClick={() =>
                toggle(
                  fold.includes(name + id)
                    ? fold.filter((x) => x !== name + id)
                    : [...fold, name + id],
                )
              }
            >
              {fold.includes(name + id) ? '▸' : '▾'} {name}
            </button>
            <span className="group-num">{rows.length}</span>
            {id && (
              <>
                <button
                  className="group-action"
                  title="群組改名"
                  onClick={() =>
                    ask('群組改名', name, (v) =>
                      change({
                        ...db,
                        groups: db.groups.map((g) =>
                          g.id === id ? { ...g, name: v } : g,
                        ),
                      }),
                    )
                  }
                >
                  ✎
                </button>
                <button
                  title="刪除群組"
                  className="group-action"
                  onClick={() => {
                    if (confirm('刪除「' + name + '」？紀錄將移至根目錄。'))
                      change(ungroup(db, id))
                  }}
                >
                  ×
                </button>
              </>
            )}
          </div>
        )}
        {(!id || !fold.includes(name + id)) &&
          (rows.length
            ? rows.map((s) => (
                <div
                  key={s.id}
                  className="session-item"
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData('text/plain', s.id)
                  }
                >
                  <span className="grip">⠿</span>
                  <input
                    type="checkbox"
                    aria-label={'選取' + s.name}
                    checked={selected.includes(s.id)}
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...selected, s.id]
                          : selected.filter((x) => x !== s.id),
                      )
                    }
                  />
                  <button
                    className="item-open"
                    onClick={() => open(s.sessionId, s.id)}
                  >
                    <strong>{s.name}</strong>
                    <small>
                      {new Date(s.createdAt).toLocaleDateString('zh-TW')}{' '}
                      {s.saved ? '' : '· 進行中'}
                    </small>
                  </button>
                  <button
                    className="icon"
                    title="紀錄管理"
                    onClick={() => setAction(s)}
                  >
                    ⋯
                  </button>
                </div>
              ))
            : id && <div className="empty-group">拖曳杯測紀錄至此</div>)}
      </div>
    )
  }
  return (
    <>
      <div className="backdrop open" onClick={close} />
      <aside
        className="drawer open"
        onDragStart={(e) => e.currentTarget.classList.add('dragging')}
        onDragEnd={(e) => e.currentTarget.classList.remove('dragging')}
        onDrop={(e) => e.currentTarget.classList.remove('dragging')}
      >
        <div className="drawer-head">
          <h2>杯測資料</h2>
          <button className="icon" onClick={close}>
            ×
          </button>
        </div>
        <div className="drawer-toolbar">
          <button className="btn primary" onClick={() => start('sample')}>
            ＋ 新增樣本
          </button>
          <button className="btn" onClick={() => start('session')}>
            ＋ 新增杯測場次
          </button>
        </div>
        <div className="drawer-scroll">
          <div className="sortbar">
            依建立日期
            <select value={+asc} onChange={(e) => sort(!!+e.target.value)}>
              <option value="0">新 → 舊</option>
              <option value="1">舊 → 新</option>
            </select>
          </div>
          {db.sessions
            .filter(
              (t) =>
                !db.samples.some((s) => s.sessionId === t.id) ||
                db.samples.some((s) => s.sessionId === t.id && !s.saved),
            )
            .map((t) => (
              <div className="session-item" key={t.id}>
                <button className="item-open" onClick={() => open(t.id)}>
                  <strong>{t.name}</strong>
                  <small>進行中的杯測</small>
                </button>
                {!db.samples.some((s) => s.sessionId === t.id) && (
                  <button
                    className="icon"
                    onClick={() => {
                      if (confirm('刪除此空場次？'))
                        change({
                          ...db,
                          sessions: db.sessions.filter((x) => x !== t),
                        })
                    }}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          {group(null, '')}
          {db.groups.map((g) => group(g.id, g.name))}
          <button className="new-group" onClick={addGroup}>
            ＋ 新增群組
          </button>
        </div>
        <div className="drawer-foot">
          <p>拖曳分類，或點「⋯」移動紀錄。刪除群組會保留樣本。</p>
          <button
            className="btn"
            disabled={!selected.length}
            onClick={() => send(db, selected)}
          >
            分享 ({selected.length})
          </button>{' '}
          <button className="btn" onClick={() => send(db)}>
            完整備份
          </button>{' '}
          <label className="btn">
            匯入 JSON
            <input
              hidden
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void read(f)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </aside>
      {action && (
        <Modal title={action.name} close={() => setAction(undefined)}>
          <div className="record-actions">
            <button
              className="btn"
              onClick={() => {
                setAction(undefined)
                ask('紀錄改名', action.name, (v) =>
                  change({
                    ...db,
                    samples: db.samples.map((s) =>
                      s === action ? { ...s, name: v } : s,
                    ),
                  }),
                )
              }}
            >
              重新命名
            </button>
            移動至
            <select
              value={action.groupId ?? ''}
              onChange={(e) => move(action.id, e.target.value || null)}
            >
              <option value="">根目錄</option>
              {db.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <button className="btn" onClick={() => send(db, [action.id])}>
              分享 JSON
            </button>
            <button
              className="btn danger-text"
              onClick={() => {
                if (confirm('永久刪除此紀錄？')) {
                  const samples = db.samples.filter((s) => s !== action)
                  change({
                    ...db,
                    samples,
                    sessions: db.sessions.filter(
                      (t) =>
                        t.id !== action.sessionId ||
                        samples.some((s) => s.sessionId === t.id),
                    ),
                  })
                  select(selected.filter((x) => x !== action.id))
                  setAction(undefined)
                }
              }}
            >
              刪除紀錄
            </button>
          </div>
        </Modal>
      )}
      {preview && (
        <Modal title="匯入預覽" close={() => review(undefined)}>
          <p>
            場次、群組及樣本合計
            <br />
            新增 {preview.added} · 重複 {preview.duplicates} · 衝突{' '}
            {preview.conflicts.length}
          </p>
          <p>{preview.conflicts.join('、')}</p>
          <div className="record-actions">
            <button className="btn primary" onClick={() => apply(preview.keep)}>
              合併並保留本機衝突項目
            </button>
            {!!preview.conflicts.length && (
              <button
                className="btn"
                onClick={() => {
                  if (confirm('以檔案版本覆蓋所有衝突項目？'))
                    apply(preview.replace())
                }}
              >
                合併並覆蓋衝突項目
              </button>
            )}
            {preview.kind === 'backup' && (
              <button
                className="btn danger-text"
                onClick={() => {
                  if (
                    confirm(
                      '還原會取代本機全部新版資料，包含備份中沒有的紀錄。確定繼續？',
                    )
                  )
                    apply(preview.incoming)
                }}
              >
                完整還原並取代本機資料
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

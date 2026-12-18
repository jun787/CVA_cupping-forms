import { useEffect, useState } from 'react'
import { Modal } from './Library'
import { legacyRecords } from './storage'

export function Legacy() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof legacyRecords>>>()
  const [open, show] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    legacyRecords()
      .then(setRows)
      .catch(() => setRows(null))
  }, [])
  if (rows === null) return <p>無法檢查舊版資料，舊庫維持原狀。</p>
  if (!rows?.length) return null
  async function remove(keys: IDBValidKey[], name: string) {
    if (!confirm('永久刪除' + name + '？此操作無法復原，新版紀錄不受影響。'))
      return
    setBusy(true)
    try {
      setRows(await legacyRecords(keys))
    } catch {
      alert('未能刪除，請重新載入後再試。')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="legacy-info">
      <span>此瀏覽器有 {rows.length} 筆舊版 PDF 紀錄</span>
      <button className="btn" onClick={() => show(true)}>
        管理舊版紀錄
      </button>
      {open && (
        <Modal title="舊版 PDF 紀錄" close={() => show(false)}>
          <p>只存於此裝置的瀏覽器，新版備份不包含這些紀錄。</p>
          {rows.map(({ key, name, date }, i) => (
            <div className="legacy-row" key={i}>
              <span>
                {name}
                <small>{date}</small>
              </span>
              <button
                className="btn danger-text"
                disabled={busy}
                onClick={() => remove([key], '「' + name + '」')}
              >
                刪除
              </button>
            </div>
          ))}
          <button
            className="btn danger-text"
            disabled={busy}
            onClick={() =>
              remove(
                rows.map((r) => r.key),
                '清單中的 ' + rows.length + ' 筆舊版紀錄',
              )
            }
          >
            刪除全部 {rows.length} 筆舊版紀錄
          </button>
        </Modal>
      )}
    </div>
  )
}

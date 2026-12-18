import {
  attributes,
  aromas,
  textures,
  tastes,
  defects,
  cups,
  info,
  score,
  type Sample,
} from './model'
export type Page = 'desc' | 'aff' | 'results'
const impressions = [
  '非常低',
  '很低',
  '中低',
  '略低',
  '中等 (不高不低)',
  '略高',
  '中高',
  '很高',
  '非常高',
]
export const labels = (i: number) =>
  i < 26 ? String.fromCharCode(65 + i) : 'S' + (i + 1)
type Props = {
  s: Sample
  label: string
  page: Exclude<Page, 'results'>
  step: number
  update: (patch: Partial<Sample>) => void
}
export function Card({ s, label, page, step, update }: Props) {
  const desc = page === 'desc',
    min = desc ? 0 : 1,
    max = desc ? 15 : 9
  const r = s[page][step]
  function edit(patch: Partial<typeof r>) {
    update({
      [page]: s[page].map((x, i) => (i === step ? { ...x, ...patch } : x)),
    })
  }
  function tags(
    key:
      | 'uneven'
      | 'faulty'
      | 'defects'
      | 'aroma'
      | 'flavor'
      | 'taste'
      | 'texture',
    title: string,
    list: string[],
  ) {
    const values = s[key]
    return (
      <>
        <span className="field-label">{title}</span>
        <div className="tags">
          {list.map((t) => {
            const on = values.includes(t)
            return (
              <button
                key={t}
                aria-pressed={on}
                disabled={!on && key === 'taste' && values.length >= 2}
                className={'tag ' + (on ? 'selected' : '')}
                onClick={() =>
                  update({
                    [key]: on ? values.filter((v) => v !== t) : [...values, t],
                  })
                }
              >
                {t}
              </button>
            )
          })}
        </div>
      </>
    )
  }
  return (
    <article className="card">
      <div className="sample-head">
        <div className="avatar">{label}</div>
        <div className="sample-name">{s.name}</div>
      </div>
      <details>
        <summary>樣品資料與其他筆記</summary>
        {info.map((k) => (
          <label className="meta" key={k}>
            {k}
            <input
              type={k === '日期' ? 'date' : 'text'}
              value={s[k]}
              onChange={(e) => update({ [k]: e.target.value })}
            />
          </label>
        ))}
      </details>
      {step === 8 ? (
        <>
          {tags('uneven', '不一致杯號（每杯 −2 分）', cups)}
          {tags('faulty', '瑕疵杯號（每杯 −4 分）', cups)}
          {tags('defects', '瑕疵性質', defects)}
          <label className="field-label">
            瑕疵說明
            <textarea
              value={s.defectNote}
              onChange={(e) => update({ defectNote: e.target.value })}
            />
          </label>
        </>
      ) : (
        <>
          <div className="scoreline">
            <span className="label">
              {desc
                ? '強度'
                : '品質 ' + (impressions[(r.score ?? 0) - 1] ?? '')}
            </span>
            <span className="score">
              {r.score ?? '—'} <small>/ {max}</small>
            </span>
          </div>
          <input
            type="range"
            aria-label={s.name + attributes[step]}
            min={min}
            max={max}
            value={r.score ?? min}
            onChange={(e) => edit({ score: +e.target.value })}
            onPointerUp={(e) => edit({ score: +e.currentTarget.value })}
            onKeyDown={(e) => {
              if (e.key === 'Home') edit({ score: min })
            }}
          />
          <div className="range-label">
            <button className="plain" onClick={() => edit({ score: min })}>
              {min} {desc ? '低' : '非常低'}
            </button>
            <button className="plain" onClick={() => edit({ score: null })}>
              清除
            </button>
            <button className="plain" onClick={() => edit({ score: max })}>
              {max} {desc ? '高' : '非常高'}
            </button>
          </div>
          {desc &&
            (step < 2 ? (
              tags('aroma', '乾香氣與濕香氣', aromas)
            ) : step < 4 ? (
              <>
                {tags('flavor', '風味與餘韻', aromas)}
                {tags('taste', '主要味道（最多 2 項）', tastes)}
              </>
            ) : step === 6 ? (
              tags('texture', '口感', textures)
            ) : null)}
          <label className="field-label">
            筆記
            <textarea
              value={r.note}
              placeholder="加入感官紀錄…"
              onChange={(e) => edit({ note: e.target.value })}
            />
          </label>
        </>
      )}
    </article>
  )
}

export function Results({ rows }: { rows: Sample[] }) {
  return (
    <div className="results">
      {(['desc', 'aff'] as const).map((p) => (
        <section key={p} className="result-section">
          <h3>{p === 'desc' ? '描述性評估' : '情感性評估'}</h3>
          <table>
            <thead>
              <tr>
                <th>評估項目</th>
                {rows.map((s) => (
                  <th key={s.id}>{s.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {attributes.slice(0, p === 'desc' ? 7 : 8).map((a, i) => (
                <tr key={a}>
                  <td>{a}</td>
                  {rows.map((s) => {
                    const r = s[p][i],
                      tags =
                        p === 'aff'
                          ? []
                          : i === 0
                            ? s.aroma
                            : i === 2
                              ? [
                                  ...s.flavor,
                                  ...s.taste.map((t) => '主要味道 ' + t),
                                ]
                              : i === 6
                                ? s.texture
                                : []
                    return (
                      <td key={s.id}>
                        {r.score !== null && (
                          <span className="meter">
                            <span
                              style={{
                                width:
                                  (r.score / (p === 'desc' ? 15 : 9)) * 100 +
                                  '%',
                              }}
                            />
                          </span>
                        )}
                        {r.score ?? '—'}
                        <div className="sample-info">
                          {[...tags, r.note].filter(Boolean).join('、')}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
              {p === 'desc' ? (
                info.map((k) => (
                  <tr key={k}>
                    <td>{k}</td>
                    {rows.map((s) => (
                      <td key={s.id}>{s[k]}</td>
                    ))}
                  </tr>
                ))
              ) : (
                <>
                  <tr>
                    <td>不一致杯扣分</td>
                    {rows.map((s) => (
                      <td key={s.id}>−{2 * s.uneven.length}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>瑕疵杯扣分</td>
                    {rows.map((s) => (
                      <td key={s.id}>
                        −{4 * s.faulty.length}
                        <div className="sample-info">
                          {[...s.defects, s.defectNote].join(' ')}
                        </div>
                      </td>
                    ))}
                  </tr>
                </>
              )}
            </tbody>
            {p === 'aff' && (
              <tfoot>
                <tr>
                  <td>CVA 總分</td>
                  {rows.map((s) => (
                    <td className="total" key={s.id}>
                      {score(s)?.toFixed(2) ?? '待完成評估'}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </section>
      ))}
      <p className="sub">SCA-104 · 百分制，取至最接近的 0.25 分。</p>
    </div>
  )
}

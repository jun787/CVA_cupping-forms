import { z } from 'zod'
export const attributes = [
  '乾香氣',
  '濕香氣',
  '風味',
  '餘韻',
  '酸質',
  '甜感',
  '口感',
  '整體',
]
export const aromas =
  '花香 果香 莓果 果乾 柑橘類水果 尖酸/發酵 尖酸 發酵 綠色/植物 其他 化學 陳腐/泥土 木質 烘烤的 穀物 燒焦的 菸草 堅果/可可 堅果 可可 香料 甜 香草/香草醛 黃糖'.split(
    ' ',
  )
export const textures = [
  '粗糙 (砂礫、粉感、沙子)',
  '油滑的',
  '滑順 (絨滑、絲滑、糖漿)',
  '口腔乾燥',
  '金屬感',
]
export const tastes = ['鹹', '酸', '甜', '苦', '鮮味']
export const defects = ['發霉味', '酚味', '馬鈴薯味']
export const cups = ['1', '2', '3', '4', '5']
export const info = [
  '姓名',
  '日期',
  '目的',
  '樣品編號',
  '烘焙程度',
  '其他筆記',
] as const
const id = z.string().uuid()
const version = z.literal(2)
const entity = z
  .object({
    schemaVersion: version,
    id,
    name: z.string().trim().min(1),
    createdAt: z.string().datetime(),
  })
  .strict()
export type Entity = z.infer<typeof entity>
const choices = (list: string[], max = list.length) =>
  z
    .array(z.string().refine((x) => list.includes(x)))
    .max(max)
    .refine((x) => new Set(x).size === x.length)
const ratings = (min: number, max: number, n: number) =>
  z
    .array(
      z
        .object({
          score: z.number().int().min(min).max(max).nullable(),
          note: z.string(),
        })
        .strict(),
    )
    .length(n)
const sample = entity.extend({
  sessionId: id,
  groupId: id.nullable(),
  saved: z.boolean(),
  姓名: z.string(),
  日期: z.string(),
  目的: z.string(),
  樣品編號: z.string(),
  烘焙程度: z.string(),
  其他筆記: z.string(),
  desc: ratings(0, 15, 7),
  aff: ratings(1, 9, 8),
  aroma: choices(aromas),
  flavor: choices(aromas),
  taste: choices(tastes, 2),
  texture: choices(textures),
  uneven: choices(cups),
  faulty: choices(cups),
  defects: choices(defects),
  defectNote: z.string(),
})
export type Sample = z.infer<typeof sample>
const archive = z
  .object({
    schemaVersion: version,
    kind: z.enum(['backup', 'share']),
    groups: entity.array(),
    sessions: entity.array(),
    samples: sample.array(),
  })
  .strict()
export type Library = Pick<
  z.infer<typeof archive>,
  'samples' | 'sessions' | 'groups'
>
export function named(name: string): Entity {
  return {
    schemaVersion: 2,
    id: crypto.randomUUID(),
    name: name.trim(),
    createdAt: new Date().toISOString(),
  }
}
export function createSample(name: string, sessionId: string): Sample {
  const blank = () => ({ score: null, note: '' })
  return {
    ...named(name),
    sessionId,
    groupId: null,
    saved: false,
    姓名: '',
    日期: new Date().toLocaleDateString('sv-SE'),
    目的: '',
    樣品編號: name,
    烘焙程度: '',
    其他筆記: '',
    desc: Array.from({ length: 7 }, blank),
    aff: Array.from({ length: 8 }, blank),
    aroma: [],
    flavor: [],
    taste: [],
    texture: [],
    uneven: [],
    faulty: [],
    defects: [],
    defectNote: '',
  }
}
export function score(s: Sample) {
  if (s.aff.some((x) => x.score === null)) return null
  const sum = s.aff.reduce((a, b) => a + b.score!, 0)
  return (
    Math.round(
      (0.65625 * sum + 52.75 - 2 * s.uneven.length - 4 * s.faulty.length) * 4,
    ) / 4
  )
}
export function ungroup(db: Library, id: string) {
  return {
    ...db,
    groups: db.groups.filter((g) => g.id !== id),
    samples: db.samples.map((s) =>
      s.groupId === id ? { ...s, groupId: null } : s,
    ),
  }
}
export function pack(db: Library, ids?: string[]) {
  const samples = db.samples.filter((s) => !ids || ids.includes(s.id))
  return JSON.stringify(
    {
      schemaVersion: 2,
      kind: ids ? 'share' : 'backup',
      samples,
      groups: db.groups.filter(
        (g) => !ids || samples.some((s) => s.groupId === g.id),
      ),
      sessions: db.sessions.filter(
        (t) => !ids || samples.some((s) => s.sessionId === t.id),
      ),
    },
    null,
    2,
  )
}
export function plan(db: Library, text: string) {
  const { kind, schemaVersion, ...incoming } = archive.parse(JSON.parse(text))
  const keys = ['groups', 'sessions', 'samples'] as const
  const types = new Map<string, string>()
  for (const key of keys) for (const x of db[key]) types.set(x.id, key)
  const seen = new Set<string>()
  for (const key of keys)
    for (const x of incoming[key]) {
      if (seen.has(x.id) || (types.has(x.id) && types.get(x.id) !== key))
        throw Error('UUID 重複或類別錯誤')
      seen.add(x.id)
    }
  for (const s of incoming.samples)
    if (
      !incoming.sessions.some((t) => t.id === s.sessionId) ||
      (s.groupId && !incoming.groups.some((g) => g.id === s.groupId))
    )
      throw Error('缺少關聯資料')
  const conflicts: string[] = []
  let duplicates = 0,
    added = 0
  function combine<T extends Entity>(
    local: T[],
    remote: T[],
    replace: boolean,
  ) {
    const rows = new Map(local.map((x) => [x.id, x]))
    for (const row of remote) {
      const old = rows.get(row.id)
      if (old) {
        if (JSON.stringify(old) === JSON.stringify(row)) {
          if (!replace) duplicates++
          continue
        }
        if (!replace) {
          conflicts.push(old.name + ' → ' + row.name)
          continue
        }
      } else if (!replace) added++
      rows.set(row.id, row)
    }
    return [...rows.values()]
  }
  // Normalize property order before comparing objects from different JSON writers.
  const local = archive.parse(JSON.parse(pack(db)))
  const merge = (replace: boolean) => ({
    groups: combine(local.groups, incoming.groups, replace),
    samples: combine(local.samples, incoming.samples, replace),
    sessions: combine(local.sessions, incoming.sessions, replace),
  })
  const keep = merge(false)
  return {
    kind,
    incoming,
    keep,
    replace: () => merge(true),
    duplicates,
    added,
    conflicts,
  }
}

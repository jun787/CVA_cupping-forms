import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createSample,
  named,
  score,
  plan,
  pack,
  ungroup,
} from '../src/model.ts'
import { connect, legacyRecords } from '../src/storage.ts'
const t = named('場次'),
  g = named('群組'),
  a = createSample('A', t.id),
  b = createSample('B', t.id)
a.groupId = g.id
b.createdAt = new Date(Date.parse(a.createdAt) + 1000).toISOString()
const db = { groups: [g], sessions: [t], samples: [a, b] }
const empty = { groups: [], sessions: [], samples: [] }
test('SCA-104: incomplete, min, max, quarter points and both penalties', () => {
  const s = structuredClone(a)
  assert.equal(score(s), null)
  s.aff.forEach((x) => (x.score = 1))
  assert.equal(score(s), 58)
  s.aff.forEach((x) => (x.score = 9))
  assert.equal(score(s), 100)
  s.aff[0].score = 8
  s.uneven = ['1', '2']
  s.faulty = ['2']
  s.desc[0].score = 15
  assert.equal(score(s), 91.25)
  assert.equal(score(b), null)
})
test('group removal only detaches samples', () => {
  const next = ungroup(db, g.id)
  assert.deepEqual(next.samples, [{ ...a, groupId: null }, b])
  assert.equal(next.groups.length, 0)
})
test('share only required relations and retain session for later merging', () => {
  const first = plan(empty, pack(db, [b.id])).keep
  assert.deepEqual(first.groups, [])
  assert.deepEqual(first.samples, [b])
  const next = plan(first, pack(db, [a.id, b.id]))
  assert.equal(next.duplicates, 2)
  assert.equal(next.added, 2)
  assert.equal(next.keep.sessions.length, 1)
})
test('backup round trip and conflict choices', () => {
  assert.deepEqual(plan(empty, pack(db)).incoming, db)
  const p = plan(db, pack({ ...db, samples: [{ ...a, name: '改名' }] }))
  assert.equal(p.conflicts.length, 1)
  assert.equal(p.keep.samples[0].name, 'A')
  assert.equal(p.replace().samples[0].name, '改名')
})
test('reject invalid schema, missing relations, duplicate ids and out-of-range inputs', () => {
  for (const patch of [
    { schemaVersion: 3 },
    { sessions: [] },
    { samples: [a, a] },
    { samples: [{ ...a, taste: ['甜', '苦', '酸'] }] },
    { samples: [{ ...a, uneven: ['1', '1'] }] },
    { samples: [{ ...a, aff: a.aff.map((x) => ({ ...x, score: 10 })) }] },
  ])
    assert.throws(() =>
      plan(db, JSON.stringify({ ...JSON.parse(pack(db)), ...patch })),
    )
})
test('fresh storage, queued changes, stale tabs, restore and legacy isolation', async () => {
  const legacy = await openDB('cva-forms-db', 1, {
    upgrade(db) {
      db.createObjectStore('sessions')
    },
  })
  await legacy.put('sessions', { values: { p2: 1 } }, 'old')
  assert.equal((await legacyRecords()).length, 1)
  const one = await connect(),
    two = await connect()
  assert.deepEqual(one.data, empty)
  await Promise.all([one.commit(db), one.commit(ungroup(db, g.id))])
  await assert.rejects(two.commit(empty), /其他分頁/)
  assert.deepEqual((await connect()).data, ungroup(db, g.id))
  await one.commit(empty)
  assert.deepEqual((await connect()).data, empty)
  assert.deepEqual(await legacy.get('sessions', 'old'), { values: { p2: 1 } })

  await one.commit(db)
  const rows = await legacyRecords()
  await legacy.put('sessions', { title: 'keep' }, 'later')
  assert.deepEqual(
    (await legacyRecords(rows.map((x) => x.key))).map((x) => x.name),
    ['keep'],
  )
  assert.equal(await legacy.get('sessions', 'old'), undefined)
  assert.deepEqual((await connect()).data, db)
  legacy.close()
})

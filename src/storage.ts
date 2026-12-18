import { openDB } from 'idb'
import type { Library } from './model'

const stores = ['samples', 'groups', 'sessions'] as const
export async function connect() {
  const db = await openDB('cva-sensory-v2', 1, {
    upgrade(db) {
      for (const key of stores) db.createObjectStore(key, { keyPath: 'id' })
      db.createObjectStore('meta')
    },
  })
  const tx = db.transaction(db.objectStoreNames)
  const data: Library = {
    samples: await tx.objectStore('samples').getAll(),
    groups: await tx.objectStore('groups').getAll(),
    sessions: await tx.objectStore('sessions').getAll(),
  }
  for (const key of stores)
    data[key].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  let revision = (await tx.objectStore('meta').get('revision')) ?? 0
  let previous = data
  let queue = Promise.resolve()
  async function save(next: Library) {
    const write = db.transaction(db.objectStoreNames, 'readwrite')
    const meta = write.objectStore('meta')
    if (((await meta.get('revision')) ?? 0) !== revision)
      throw Error('其他分頁已更新，請先備份目前內容再重新載入。')
    for (const key of stores) {
      const store = write.objectStore(key)
      const old = new Set(previous[key])
      const ids = new Set(next[key].map((x) => x.id))
      for (const row of previous[key])
        if (!ids.has(row.id)) void store.delete(row.id)
      for (const row of next[key]) if (!old.has(row)) void store.put(row)
    }
    void meta.put(revision + 1, 'revision')
    await write.done
    revision++
    previous = next
  }
  return {
    data,
    commit: (next: Library) => (queue = queue.then(() => save(next))),
  }
}

export async function legacyCount() {
  if (!indexedDB.databases) return null
  if (!(await indexedDB.databases()).some((d) => d.name === 'cva-forms-db'))
    return 0
  const db = await openDB('cva-forms-db', undefined, {
    upgrade(_db, _old, _new, tx) {
      tx.abort()
    },
  })
  try {
    return await db.count('sessions')
  } finally {
    db.close()
  }
}

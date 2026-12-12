import { DatabaseSync, backup } from 'node:sqlite'
import { createReadStream } from 'node:fs'
import { rm } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { randomUUID } from 'node:crypto'

const db = new DatabaseSync('/data/flyby.sqlite', { readOnly: true })
const file = '/tmp/' + randomUUID() + '.sqlite'
try {
  await backup(db, file)
  await pipeline(createReadStream(file), process.stdout)
} finally {
  db.close()
  await rm(file, { force: true })
}

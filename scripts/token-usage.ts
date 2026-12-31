import { createReadStream } from 'node:fs'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

const device = process.argv[2]
if (!['GB', 'Surface', 'mini', 'DeepSeek'].includes(device))
  throw new Error('Choose GB, Surface, mini or DeepSeek.')

const root = process.env.CODEX_HOME || join(homedir(), '.codex')
const output = new URL('../src/data/token-usage.json', import.meta.url)
const now = Date.now()
const date = (ms: number) => new Date(ms + 8 * 3600000).toISOString().slice(0, 10)
const today = date(now)
const snapshot = await readOptional(output) ?? { devices: {}, deepseek: null }
snapshot.updatedAt = new Date(now).toISOString()

// Only import a new platform screenshot on an explicit DeepSeek update.
if (device === 'DeepSeek') {
  const ds = await readOptional(new URL('../deepseek-usage.local.json', import.meta.url))
  if (!ds || !/^\d{4}-\d{2}-\d{2}$/.test(ds.date) || ds.date > today || ds.date < snapshot.deepseek?.date)
    throw new Error('Check the date of the DeepSeek screenshot.')
  const totals = [ds.today, ds.week, ds.month]
  if (!totals.every(n => Number.isSafeInteger(n) && n >= 0))
    throw new Error('Provide all three DeepSeek totals.')
  snapshot.deepseek = { date: ds.date, totals }
  await writeFile(output, `${JSON.stringify(snapshot, null, 2)}\n`)
  console.log('DeepSeek', ds.date, totals)
  process.exit(0)
}

const days: Record<string, number> = {}
const seen = new Set<string>()
let count = 0

for (const dir of ['sessions', 'archived_sessions']) {
  const folder = join(root, dir)
  const files = await readdir(folder, { recursive: true }).catch((err) => {
    if (err.code === 'ENOENT')
      return []
    throw err
  })
  for (const file of files) {
    if (!file.endsWith('.jsonl'))
      continue
    let previous = 0
    let first = true
    const lines = createInterface({
      input: createReadStream(join(folder, file)),
      crlfDelay: Infinity,
    })
    for await (const line of lines) {
      if (!line.includes('"token_count"'))
        continue
      const e = JSON.parse(line)
      if (e.type !== 'event_msg' || e.payload?.type !== 'token_count')
        continue
      const info = e.payload.info
      const total = info?.total_token_usage?.total_tokens
      if (!Number.isSafeInteger(total) || total <= previous)
        continue
      // A resumed or forked session can begin with another session's cumulative count.
      const last = info.last_token_usage?.total_tokens
      const inherited = first && Number.isSafeInteger(last) && total > last
      const delta = inherited
        ? 0
        : total - previous
      previous = total
      first = false
      const when = Date.parse(e.timestamp)
      const day = date(when)
      const key = [e.timestamp, total, last].join('/')
      if (when > now || !delta || seen.has(key))
        continue
      seen.add(key)
      days[day] = (days[day] ?? 0) + delta
      count++
    }
  }
}
if (!count)
  throw new Error('No recent Codex usage found. Existing snapshot unchanged.')

async function readOptional(url: URL) {
  try {
    return JSON.parse(await readFile(url, 'utf8'))
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      throw error
  }
}
// Reconcile cumulative daily totals without dropping days from rotated logs.
for (const [day, value] of Object.entries<number>(snapshot.devices[device]?.days ?? {}))
  days[day] = Math.max(days[day] ?? 0, value)
snapshot.devices[device] = {
  updatedAt: snapshot.updatedAt,
  days: Object.fromEntries(Object.entries(days).sort()),
}
await writeFile(output, `${JSON.stringify(snapshot, null, 2)}\n`)
console.log(device, today, count, 'usage events', days)

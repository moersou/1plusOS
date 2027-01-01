import { timingSafeEqual } from 'node:crypto'

const key = '1plus:music:web'
const ttl = 75
let memory: string | undefined
const headers = { 'cache-control': 'no-store' }
export function enabled() {
  return (process.env.MUSIC_PUSH_TOKEN?.trim().length ?? 0) >= 32
}

function clean(value: unknown) {
  return typeof value === 'string'
    ? value.trim().slice(0, 160)
    : ''
}

function ms(n: unknown) {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 86400000
    ? Math.round(n)
    : null
}

function snapshot(input: Record<string, unknown>) {
  const title = clean(input.title)
  const state = input.state
  if (!title || (state !== 'playing' && state !== 'paused'))
    return null
  const duration = ms(input.duration) || null
  const position = ms(input.position)
  return {
    title,
    artist: clean(input.artist),
    state,
    position,
    duration,
    at: Date.now(),
  }
}

type Track = NonNullable<ReturnType<typeof snapshot>>

// Vite can keep the latest report in memory. Serverless instances need a shared store.
async function command(...args: string[]) {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env
  if (!url && !token && process.env.NODE_ENV !== 'production' && !process.env.NETLIFY && !process.env.VERCEL) {
    if (args[0] === 'GET')
      return memory
    memory = args[0] === 'SET'
      ? args[2]
      : undefined
    return
  }
  if (!url?.startsWith('https://') || !token)
    throw new Error('Playback storage unavailable')
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'authorization': `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(2500),
    redirect: 'error',
  })
  const data = await response.json()
  if (!response.ok || data.error)
    throw new Error('Playback storage unavailable')
  return data.result
}

export async function POST(request: Request) {
  const auth = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${process.env.MUSIC_PUSH_TOKEN}`)
  if (!enabled() || auth.length !== expected.length || !timingSafeEqual(auth, expected))
    return new Response(null, { status: 401, headers })
  const raw = await request.text()
  let input
  try {
    input = raw.length <= 4096
      ? JSON.parse(raw)
      : null
  }
  catch {
    return new Response(null, { status: 400, headers })
  }
  const track = input && snapshot(input)
  if (input?.source !== 'web' || (!track && input?.state !== 'stopped'))
    return new Response(null, { status: 400, headers })
  try {
    if (track)
      await command('SET', key, JSON.stringify(track), 'EX', String(ttl))
    else
      await command('DEL', key)
    return new Response(null, { status: 204, headers })
  }
  catch {
    return new Response(null, { status: 503, headers })
  }
}

export async function GET() {
  if (!enabled())
    return Response.json(null, { headers })
  try {
    const raw = await command('GET', key)
    if (!raw)
      return Response.json(null, { headers })
    const t = JSON.parse(raw) as Track
    const age = Math.max(0, Date.now() - t.at)
    if (age >= ttl * 1000)
      return Response.json(null, { headers })
    const position = t.position == null
      ? null
      : Math.min(t.duration ?? Infinity, t.position + (t.state === 'playing'
          ? age
          : 0))
    return Response.json({ ...t, position, remaining: ttl * 1000 - age }, { headers })
  }
  catch {
    return Response.json(null, { status: 503, headers })
  }
}

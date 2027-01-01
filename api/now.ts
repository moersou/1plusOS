import { applePlaylist } from './_lib/music.js'
import { forecast, holidays, localWeather, outlook } from './_lib/sjz.js'
import { enabled } from './playback.js'

// Only device activity come from heyanpo.
const SOURCE = 'https://heyanpo.com/api'
const CACHE = 's-maxage=60, stale-while-revalidate=300'
const TIMEOUT = 3000
const KINDS = ['claude', 'codex', 'gemini', 'alma'] as const

type Obj = Record<string, unknown>
function obj(v: unknown): Obj | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
    ? v as Obj
    : null
}
function num(v: unknown) {
  return typeof v === 'number' && Number.isFinite(v)
    ? v
    : null
}
function count(v: unknown) {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 999
    ? v
    : 0
}
function lamp(v: unknown) {
  return v === 'on'
    ? true
    : v === 'off'
      ? false
      : null
}
async function get(url: string): Promise<Obj | null> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { accept: 'application/json' },
    })
    return response.ok
      ? obj(await response.json())
      : null
  }
  catch {
    return null
  }
}

function node(host: unknown, on: boolean | null) {
  const h = obj(host)
  const load = h?.load === 'idle' || h?.load === 'busy' || h?.load === 'full'
    ? h.load
    : null
  const power = h?.power === 'ac' || h?.power === 'battery'
    ? h.power
    : null
  // `up` is hours since it started
  return {
    on,
    load,
    power,
    up: num(h?.up),
  }
}

export function trim(home: Obj | null, playlist: Awaited<ReturnType<typeof applePlaylist>>, at: number, current: Obj | null = null, daily: Obj | null = null) {
  const mini = obj(home?.mini)
  const peers = obj(home?.peers)
  const hosts = obj(home?.hosts)
  const kinds = obj(mini?.kinds)
  const date = new Date(at * 1000)
  // heyanpo counts the mini away after a quarter hour without a push; away, nothing it last said counts
  const live = mini?.live === true
  return {
    at,
    admin: mini
      ? {
          online: live,
          screen: live
            ? lamp(mini.display)
            : null,
        }
      : null,
    agents: mini
      ? {
          n: live
            ? count(mini.agents)
            : 0,
          kinds: Object.fromEntries(KINDS.map(k => [
            k,
            live
              ? count(kinds?.[k])
              : 0,
          ])) as Record<(typeof KINDS)[number], number>,
        }
      : null,
    reports: enabled(),
    song: null,
    nodes: home
      ? {
          mini: node(hosts?.mini, mini ? live : null),
          mbp: node(hosts?.mbp, lamp(peers?.mbp)),
          arch: node(hosts?.arch, lamp(peers?.arch)),
        }
      : null,
    weather: localWeather(date, num(current?.temperature_2m), num(current?.weather_code), num(current?.cloud_cover)),
    outlook: outlook(date, daily),
    days: holidays(date),
    playlist,
  }
}

export type Now = ReturnType<typeof trim>

/** GET /api/now  Neil's live state, one trimmed object; a source that fails leaves its parts null */
export async function GET(): Promise<Response> {
  const at = Math.floor(Date.now() / 1000)
  const [home, playlist, meteo] = await Promise.all([
    get(`${SOURCE}/home`),
    applePlaylist(),
    get(forecast),
  ])
  const headers = { 'cache-control': CACHE }
  return Response.json(trim(home, playlist, at, obj(meteo?.current), obj(meteo?.daily)), { headers })
}

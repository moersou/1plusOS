import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { afterEach, describe, it, mock } from 'node:test'
import { forecast, holidays, localWeather, outlook } from '../_lib/sjz.js'
import { GET } from '../now.js'

// heyanpo.com's two answers as they were on 12-06, each with fields pseudoyu.com must never pass on
const home = {
  v: 1,
  at: 1796491928,
  mini: {
    live: true,
    display: 'on',
    agents: 7,
    song: 'You Belong To The City · Glenn Frey',
    cover: 'https://i.scdn.co/image/abc',
    kinds: {
      claude: 6,
      codex: 0,
      gemini: 0,
      alma: 1,
      secret: 4,
    },
    task: 'private',
  },
  peers: { arch: 'on', mbp: 'off' },
  hosts: {
    mini: { load: 'idle', up: 380, since: 1 },
    arch: {
      load: 'busy',
      power: 'battery',
      battery: 40,
      jobs: 2,
      up: 16,
    },
    mbp: {
      load: 'idle',
      power: 'ac',
      jobs: 0,
      up: 419,
    },
  },
  weather: {
    at: 1,
    temp: 9.6,
    humidity: 86,
    code: 2,
    kind: 'cloudy',
    cloud: 60,
    precip: 0,
    wind: 0,
    windFrom: 270,
    day: false,
    sunrise: '06:36',
    sunset: '16:27',
  },
  home: { lights: 'mock' },
  days: {
    date: '2026-12-06',
    today: [],
    next: [
      {
        kind: 'holiday',
        from: '2027-01-01',
        to: '2027-01-01',
        ja: '元日',
        en: 'New Year\'s Day',
        zh: '元日',
        by: { en: 'Cabinet Office' },
        url: 'https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html',
      },
      {
        from: '2027-01-11',
        en: 'Coming of Age Day',
        zh: '成人之日',
        url: 'https://example.com',
      },
      {
        from: '2027-02-11',
        en: 'Foundation Day',
        zh: '建国纪念日',
        url: 'https://example.com',
      },
    ],
  },
  leaves: {
    date: '2026-12-06',
    trees: [
      { tree: 'ginkgo', turned: '2026-11-24', diff: 1 },
    ],
    by: { ja: '気象庁', en: 'Japan Meteorological Agency website', zh: '日本气象厅' },
    url: 'https://www.data.jma.go.jp/sakura/data/index.html',
  },
  indoor: { temp: 21 },
}
function sleeve(i: number) {
  return {
    title: `Song ${i}`,
    artist: 'Someone',
    cover: 'https://i.scdn.co/image/ab67616d00001e0221b1e09b108ad50b72b841c9',
    id: '0b8eSsBka9epA2J0wnPMax',
    added: 'x',
  }
}
const records = {
  v: 1,
  at: 1796487755,
  likes: {
    id: '7ffVd2DmZcBjl5shw2ep7v',
    name: 'Likes',
    total: 111,
    tracks: Array.from({ length: 30 }, (_, i) => sleeve(i)),
    owner: 'yu',
  },
  lake: {
    id: '6Hc8Ca4tZ3tNadmBA2sOVo',
    name: 'Lake - The Soundtrack',
    total: 15,
    tracks: [
      {
        ...sleeve(0),
        cover: 'https://evil.example/x.jpg',
        id: 'nope',
      },
    ],
  },
}

function stubFetch(respond: (url: string, signal?: AbortSignal) => Promise<Response> | Response) {
  const calls: string[] = []
  mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
    calls.push(String(input))
    return respond(String(input), init?.signal ?? undefined)
  })
  return calls
}
function json(v: unknown) {
  return new Response(JSON.stringify(v), {
    headers: { 'content-type': 'application/json' },
  })
}
function both(url: string) {
  if (url === forecast) {
    return json({
      current: { temperature_2m: 3.4, weather_code: 0, cloud_cover: 4 },
    })
  }
  return json(url.endsWith('/home')
    ? home
    : records)
}

// every key in a value, at any depth, as dotted paths
function paths(v: unknown, at = ''): string[] {
  if (Array.isArray(v))
    return v.flatMap(x => paths(x, `${at}[]`))
  if (v && typeof v === 'object') {
    return Object.entries(v).flatMap(([k, x]) => [
      `${at}${k}`,
      ...paths(x, `${at}${k}.`),
    ])
  }
  return []
}

afterEach(() => mock.restoreAll())

describe('GET /api/now', () => {
  it('aligns forecasts with Beijing midnight and handles absent values', () => {
    const [today, tomorrow] = outlook(new Date('2026-12-31T16:01Z'), {
      time: ['2027-01-01', '2027-01-02'],
      weather_code: [3, 0],
      temperature_2m_min: [-4, -6],
      temperature_2m_max: [4, 0],
      precipitation_probability_max: [4, 0],
      wind_speed_10m_max: [3.3, 3.4],
    })
    assert.deepEqual(today, {
      date: '2027-01-01',
      kind: 'cloudy',
      low: -4,
      high: 4,
      rain: 4,
      bft: 2,
    })
    assert.equal(tomorrow.bft, 3)
    assert.equal(tomorrow.rain, 0)
    assert.equal(tomorrow.high, 0)
    assert.equal(outlook(new Date(), null)[0].low, null)
  })
  it('uses Beijing midnight and includes lunar festivals and Qingming', () => {
    assert.equal(holidays(new Date('2026-12-31T16:00Z')).today[0].zh, '元旦')
    assert.equal(holidays(new Date('2027-02-05T04:00Z')).today[0].zh, '春节')
    assert.equal(holidays(new Date('2027-04-05T04:00Z')).today[0].zh, '清明节')
    assert.equal(holidays(new Date('2026-06-19T04:00Z')).today[0].zh, '端午节')
    assert.equal(holidays(new Date('2026-09-25T04:00Z')).today[0].zh, '中秋节')
    const night = localWeather(new Date('2026-06-21T14:00Z'), null, null, null)
    assert.match(night.next, /^SUNRISE /)
  })
  it('asks both of heyanpo\'s public endpoints and caches the answer for a minute', async () => {
    const calls = stubFetch(both)
    const response = await GET()
    assert.deepEqual(calls.sort(), [forecast, 'https://heyanpo.com/api/home', 'https://heyanpo.com/api/records'])
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 's-maxage=60, stale-while-revalidate=300')
  })

  it('passes on only the fields it shows, every unknown one dropped', async () => {
    stubFetch(both)
    const now = await (await GET()).json() as any
    const allowed = new Set([
      'at',
      'admin',
      'admin.online',
      'admin.screen',
      'agents',
      'agents.n',
      'agents.kinds',
      ...['claude', 'codex', 'gemini', 'alma'].map(k => `agents.kinds.${k}`),
      'song',
      'song.title',
      'song.artist',
      'nodes',
      ...['mini', 'mbp', 'arch'].flatMap(n => [
        `nodes.${n}`,
        ...['on', 'load', 'power', 'up'].map(f => `nodes.${n}.${f}`),
      ]),
      'outlook',
      ...[
        'date',
        'low',
        'high',
        'kind',
        'rain',
        'bft',
      ].map(f => `outlook.[]${f}`),
      'weather',
      ...[
        'temp',
        'kind',
        'code',
        'cloud',
        'day',
        'sunrise',
        'sunset',
        'next',
      ].map(f => `weather.${f}`),
      'days',
      'days.today',
      ...['en', 'zh', 'url'].map(f => `days.today.[]${f}`),
      'days.next',
      ...['en', 'zh', 'from', 'url'].map(f => `days.next.[]${f}`),
      'playlists',
      ...['likes', 'lake'].flatMap(p => [
        `playlists.${p}`,
        ...['id', 'name', 'total', 'tracks'].map(f => `playlists.${p}.${f}`),
        ...['title', 'artist', 'cover', 'id'].map(f => `playlists.${p}.tracks.[]${f}`),
      ]),
    ])
    assert.deepEqual(paths(now).filter(p => !allowed.has(p)), [])

    assert.deepEqual(now.admin, { online: true, screen: true })
    assert.deepEqual(now.agents, {
      n: 7,
      kinds: {
        claude: 6,
        codex: 0,
        gemini: 0,
        alma: 1,
      },
    })
    assert.deepEqual(now.song, { title: 'You Belong To The City', artist: 'Glenn Frey' })
    assert.deepEqual(now.nodes.arch, {
      on: true,
      load: 'busy',
      power: 'battery',
      up: 16,
    })
    assert.equal(now.nodes.mbp.on, false)
    assert.equal(now.weather.cloud, 4)
    assert.equal(now.days.next.length, 2)
    assert.ok(now.days.next.every((d: { url: string }) => d.url.startsWith('https://www.gov.cn/')))
    assert.equal(now.playlists.likes.total, 111)
    assert.equal(now.playlists.likes.tracks.length, 12)
    // a sleeve from anywhere but Spotify's image host, or a malformed id, is not passed on
    assert.deepEqual(now.playlists.lake.tracks[0], {
      title: 'Song 0',
      artist: 'Someone',
      cover: null,
      id: null,
    })
  })

  it('says nothing the mini last said once it is away', async () => {
    stubFetch(url => json(url.endsWith('/home')
      ? {
          ...home,
          mini: { live: false, agents: 3, song: 'x' },
        }
      : records))
    const now = await (await GET()).json() as any
    assert.deepEqual(now.admin, { online: false, screen: null })
    assert.equal(now.agents.n, 0)
    assert.equal(now.song, null)
  })

  it('leaves a source\'s parts null when it does not answer within 3 s', async () => {
    const t = Date.now()
    stubFetch((url, signal) => url.endsWith('/records')
      ? json(records)
      : new Promise((_, reject) => {
          // AbortSignal.timeout alone does not keep the Node test runner alive.
          const timer = setTimeout(() => reject(new Error('missing abort')), 5000)
          signal!.addEventListener('abort', () => {
            clearTimeout(timer)
            reject(signal!.reason)
          })
        }))
    const response = await GET()
    const now = await response.json() as any
    assert.ok(Date.now() - t < 4500)
    assert.equal(response.status, 200)
    for (const part of [
      'admin',
      'agents',
      'song',
      'nodes',
    ])
      assert.equal(now[part], null, part)
    assert.equal(now.playlists.likes.total, 111)
  })

  it('leaves a source\'s parts null when it answers with an error', async () => {
    stubFetch(url => url.endsWith('/records')
      ? new Response('', { status: 503 })
      : json(home))
    const now = await (await GET()).json() as any
    assert.equal(now.playlists, null)
    assert.equal(now.agents.n, 7)
  })

  it('keeps local sun and holidays when all upstreams fail', async () => {
    stubFetch(() => {
      throw new TypeError('fetch failed')
    })
    const response = await GET()
    assert.equal(response.status, 200)
    const now = await response.json() as any
    assert.equal(now.weather.temp, null)
    assert.ok(now.weather.sunset)
    assert.equal(typeof now.at, 'number')
    assert.equal(now.days.next.length, 2)
  })
})

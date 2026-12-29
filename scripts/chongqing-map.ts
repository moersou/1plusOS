// Draws public/map/chongqing.json, the map round the window (SkyMap.vue): OpenStreetMap's streets, Jialing River and
// rail in a box over Chongqing, in whole metres from the box's north-west corner. District level, nothing closer.
// © OpenStreetMap contributors (ODbL), credited in the footer. Run by hand: npx tsx scripts/chongqing-map.ts
import fs from 'node:fs'

const OUT = 'public/map/chongqing.json'
// south, west, north, east: about 6.8 by 4.0 km, around Shuanggang Road, with the Jialing through the upper half
const BOX = [29.543, 106.521, 29.579, 106.591] as const
// a point on the Jialing by the hotel; the page anchors the map on it (desktop: centred, phone: bottom strip)
const ANCHOR = [29.5696, 106.5582] as const
// a few names, as on the old Asakusa map; hard-coded because the hotel is not in OSM and the river relation spans
// the whole province. The page's clear-margin filter decides which of them can actually be shown.
const LABELS: [string, number, number][] = [
  ['嘉陵江', 29.5704, 106.5452],
  ['曾家岩', 29.5720, 106.5450],
  ['江北城', 29.5742, 106.5710],
  ['双钢路', 29.5632, 106.5586],
  ['翰文大酒店', 29.5635, 106.5588],
]
const [S, W, N, E] = BOX
const KX = Math.cos((S + N) / 2 * Math.PI / 180) * 111320
const KY = 110574
const SERVERS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
]

// road classes: 1 the avenues, 2 the streets, 3 the lanes and the pedestrian streets (Nakamise)
const CLASS: Record<string, number> = {
  motorway: 1,
  trunk: 1,
  primary: 1,
  secondary: 1,
  motorway_link: 1,
  trunk_link: 1,
  primary_link: 1,
  secondary_link: 1,
  tertiary: 2,
  tertiary_link: 2,
  unclassified: 2,
  residential: 3,
  living_street: 3,
  pedestrian: 3,
}
// each statement bounded by the box, relations output whole so their rings can be joined
const B = `(${BOX.join(',')})`
const QUERY = `[out:json][timeout:180];
(
  way["highway"~"^(${Object.keys(CLASS).join('|')})$"]${B};
  way["railway"="rail"][!"service"]${B};
  node["man_made"="surveillance"]${B};
  way["man_made"="surveillance"]${B};
  way["natural"="water"]${B};
  relation["natural"="water"]${B};
  way["waterway"="riverbank"]${B};
  relation["waterway"="riverbank"]${B};
  way["waterway"="river"]["name"="嘉陵江"]${B};
);
out geom;`

type Pt = [number, number]
interface El {
  type: 'node' | 'way' | 'relation'
  id: number
  lat?: number
  lon?: number
  tags?: Record<string, string>
  geometry?: { lat: number, lon: number }[]
  members?: { type: string, role: string, geometry?: { lat: number, lon: number }[] }[]
}

async function fetchOsm(): Promise<El[]> {
  for (let round = 0; round < 4; round++) {
    for (const url of SERVERS) {
      try {
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'map-script/1.0' },
          body: new URLSearchParams({ data: QUERY }),
        })
        if (r.ok)
          return (await r.json()).elements
        console.warn(`${url}: ${r.status}`)
      }
      catch (e) {
        console.warn(`${url}: ${(e as Error).message}`)
      }
    }
    await new Promise(res => setTimeout(res, 2 ** round * 5000))
  }
  throw new Error('no Overpass server answered')
}

const xy = (lat: number, lon: number): Pt => [(lon - W) * KX, (N - lat) * KY]
const WM = Math.round((E - W) * KX)
const HM = Math.round((N - S) * KY)

/** Douglas-Peucker */
function simplify(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3)
    return pts
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack: [number, number][] = [
    [0, pts.length - 1],
  ]
  while (stack.length) {
    const [a, b] = stack.pop()!
    const [ax, ay] = pts[a]
    const [bx, by] = pts[b]
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy)
    let far = -1
    let at = 0
    for (let i = a + 1; i < b; i++) {
      // a closed ring's ends meet: measure from the point instead of the line
      const d = len
        ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len
        : Math.hypot(pts[i][0] - ax, pts[i][1] - ay)
      if (d > far) {
        far = d
        at = i
      }
    }
    if (far > tol) {
      keep[at] = 1
      stack.push([a, at], [at, b])
    }
  }
  return pts.filter((_, i) => keep[i])
}

/** the point a share t of the way from a to b */
const at = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** a line cut to the box: the runs inside it */
function clipLine(pts: Pt[]): Pt[][] {
  const inside = ([x, y]: Pt) => x >= 0 && x <= WM && y >= 0 && y <= HM
  const runs: Pt[][] = []
  let cur: Pt[] = []
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    if (inside(p)) {
      if (!cur.length && i > 0)
        cur.push(edge(pts[i - 1], p))
      cur.push(p)
    }
    else if (cur.length) {
      cur.push(edge(p, cur[cur.length - 1]))
      runs.push(cur)
      cur = []
    }
  }
  if (cur.length)
    runs.push(cur)
  return runs.filter(r => r.length > 1)
}
/** where the segment from `out` to `in` crosses the box's edge */
function edge(out: Pt, inn: Pt): Pt {
  let t = 1
  const [ox, oy] = out
  const [ix, iy] = inn
  for (const [o, i, lim] of [
    [ox, ix, 0],
    [ox, ix, WM],
    [oy, iy, 0],
    [oy, iy, HM],
  ] as const) {
    if ((o < lim && i >= lim) || (o > lim && i <= lim))
      t = Math.min(t, (o - lim) / (o - i))
  }
  return [ox + (ix - ox) * t, oy + (iy - oy) * t]
}

/** a ring cut to the box, a little outside it so no edge shows (Sutherland-Hodgman) */
function clipRing(ring: Pt[]): Pt[] {
  const M = 20
  let out = ring
  const sides: [(p: Pt) => boolean, (a: Pt, b: Pt) => Pt][] = [
    [
      p => p[0] >= -M,
      (a, b) => at(a, b, (-M - a[0]) / (b[0] - a[0])),
    ],
    [
      p => p[0] <= WM + M,
      (a, b) => at(a, b, (WM + M - a[0]) / (b[0] - a[0])),
    ],
    [
      p => p[1] >= -M,
      (a, b) => at(a, b, (-M - a[1]) / (b[1] - a[1])),
    ],
    [
      p => p[1] <= HM + M,
      (a, b) => at(a, b, (HM + M - a[1]) / (b[1] - a[1])),
    ],
  ]
  for (const [ins, cut] of sides) {
    const src = out
    out = []
    for (let i = 0; i < src.length; i++) {
      const a = src[(i + src.length - 1) % src.length]
      const b = src[i]
      if (ins(b)) {
        if (!ins(a))
          out.push(cut(a, b))
        out.push(b)
      }
      else if (ins(a)) {
        out.push(cut(a, b))
      }
    }
  }
  return out
}

/** a multipolygon's member ways joined end to end into rings */
function rings(ways: Pt[][]): Pt[][] {
  const left = ways.map(w => [...w])
  const done: Pt[][] = []
  const same = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01
  while (left.length) {
    const ring = left.shift()!
    let grew = true
    while (!same(ring[0], ring[ring.length - 1]) && grew) {
      grew = false
      for (let i = 0; i < left.length; i++) {
        const w = left[i]
        const end = ring[ring.length - 1]
        if (same(w[0], end))
          ring.push(...w.slice(1))
        else if (same(w[w.length - 1], end))
          ring.push(...w.reverse().slice(1))
        else continue
        left.splice(i, 1)
        grew = true
        break
      }
    }
    done.push(ring)
  }
  return done
}

/** compact path data: whole metres, relative after the first point */
function d(lines: Pt[][], close = false) {
  return lines.map((pts) => {
    const q = pts.map(([x, y]) => [
      Math.round(x),
      Math.round(y),
    ] as Pt)
      .filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1])
    if (q.length < 2)
      return ''
    let s = `M${q[0][0]} ${q[0][1]}l`
    for (let i = 1; i < q.length; i++) {
      const dx = q[i][0] - q[i - 1][0]
      const dy = q[i][1] - q[i - 1][1]
      s += `${i > 1 && dx >= 0
        ? ' '
        : ''}${dx}${dy >= 0
        ? ' '
        : ''}${dy}`
    }
    return close
      ? `${s}z`
      : s
  }).join('')
}

const els = await fetchOsm()
const roads: Pt[][][] = [[], [], []]
const rail: Pt[][] = []
const rivers: Pt[][] = []
const water: Pt[][] = []
const cams: [number, number, number | null][] = []
const geom = (g: { lat: number, lon: number }[]) => g.map(p => xy(p.lat, p.lon))

for (const el of els) {
  const t = el.tags ?? {}
  if (el.type === 'way' && el.geometry && CLASS[t.highway] && t.area !== 'yes') {
    for (const run of clipLine(geom(el.geometry)))
      roads[CLASS[t.highway] - 1].push(simplify(run, 1.5))
  }
  else if (el.type === 'way' && el.geometry && t.railway === 'rail') {
    for (const run of clipLine(geom(el.geometry)))
      rail.push(simplify(run, 1.5))
  }
  if (t.man_made === 'surveillance' && t.surveillance !== 'indoor') {
    const p = el.type === 'node'
      ? xy(el.lat!, el.lon!)
      : el.geometry && xy(el.geometry[0].lat, el.geometry[0].lon)
    const dir = Number.parseFloat(t['camera:direction'] ?? t.direction ?? '')
    if (p && p[0] >= 0 && p[0] <= WM && p[1] >= 0 && p[1] <= HM) {
      cams.push([
        Math.round(p[0]),
        Math.round(p[1]),
        Number.isFinite(dir)
          ? Math.round(dir)
          : null,
      ])
    }
  }
  if (el.type === 'way' && el.geometry && t.waterway === 'river' && t.name === '嘉陵江') {
    for (const run of clipLine(geom(el.geometry)))
      rivers.push(simplify(run, 1.5))
  }
  if (t.natural === 'water' || t.waterway === 'riverbank') {
    const parts = el.type === 'relation'
      ? rings((el.members ?? []).filter(m => m.type === 'way' && m.geometry).map(m => geom(m.geometry!)))
      : el.geometry
        ? [
            geom(el.geometry),
          ]
        : []
    for (const r of parts) {
      const c = simplify(clipRing(r), 2)
      if (c.length > 2)
        water.push(c)
    }
  }
}

const [ax, ay] = xy(ANCHOR[0], ANCHOR[1])
const map = {
  note: '© OpenStreetMap contributors, ODbL. Whole metres from the north-west corner of box (S, W, N, E)',
  box: BOX,
  size: [WM, HM],
  // metres per degree, east and south
  k: [
    Math.round(KX),
    KY,
  ],
  roads: roads.map(r => d(r)),
  rail: d(rail),
  rivers: d(rivers),
  water: d(water, true),
  cams: cams.sort((a, b) => a[1] - b[1] || a[0] - b[0]),
  labels: LABELS.map(([name, lat, lon]) => {
    const [x, y] = xy(lat, lon)
    return [
      name,
      Math.round(x),
      Math.round(y),
    ] as [string, number, number]
  }),
  anchor: [
    Math.round(ax),
    Math.round(ay),
  ],
}
fs.mkdirSync('public/map', { recursive: true })
fs.writeFileSync(OUT, `${JSON.stringify(map)}\n`)
const { gzipSync } = await import('node:zlib')
const raw = fs.readFileSync(OUT)
console.log(`${OUT}: ${(raw.length / 1024).toFixed(1)} KB, ${(gzipSync(raw).length / 1024).toFixed(1)} KB gzip; ${roads.map(r => r.length).join('/')} road runs, ${rail.length} rail, ${rivers.length} river runs, ${water.length} water rings, ${cams.length} cameras, labels ${map.labels.map(l => l[0]).join(', ')}; anchor ${map.anchor.join('/')}`)

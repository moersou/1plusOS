<script setup lang="ts">
import type { Place } from '~/logics/assets'
import type { Item } from '~/logics/assets-live'
import { at, catFile, census, sheet, sheetH } from '~/logics/assets'
import { pad, questioned, useAssets } from '~/logics/assets-live'
import { found } from '~/logics/finds'
import { say } from '~/logics/machine'
import { useNow } from '~/logics/now'

// The Machine's view of its admin, live from Neil's computers (/api/now): at the desk or away, how many agents are at
// work and of what kind (never on what), the three computers, the song on the line, and the sky over SJZ.
// Every panel keeps its size from the first paint: nothing moves when the feed comes in, or when it never does
const root = ref<HTMLElement>()
const { now, down } = useNow(root)
const seen = useElementVisibility(root)

const wait = computed(() => down.value ? 'NO SIGNAL' : 'ACQUIRING…')
const jst = (s: number) => new Date(s * 1000).toLocaleTimeString('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit' })
// heyanpo shows every reading five minutes late
const asOf = computed(() => now.value
  ? `AS OF ${jst(now.value.at - 300)} CST`
  : '')

// the assets get denser as they grow, in a field of fixed size: four big tiles, then eight in rows, then one row of
// numbered chips per kind, then a census of one cell each. Every box is placed by transform, so a count that changes
// never shifts the page
const assetBd = ref<HTMLElement>()
const { ready, list, n: assetsN, kinds, tally, seen: seenToday, idle } = useAssets(assetBd)
const { width: fieldW } = useElementSize(assetBd)
// the field, and under it the admin's three cats (58 px of the panel's 172)
const FIELD_H = 86
// lying down, as heyanpo draws them on the plan (2 cm a pixel), shown at twice that
const CATS = [
  {
    k: 'nienie',
    en: 'NIENIE',
    zh: '捏捏',
    w: 25,
    h: 15,
  },
  {
    k: 'fanfan',
    en: 'FANFAN',
    zh: '饭饭',
    w: 28,
    h: 14,
  },
  {
    k: 'tuantuan',
    en: 'TUANTUAN',
    zh: '团团',
    w: 27,
    h: 16,
  },
]
const board = computed(() => {
  const W = fieldW.value
  // the step follows the live count; a released box keeps its place while it fits, and gives it up when it does not
  const live = list.value.filter(a => !a.gone)
  if (live.length <= 8) {
    const big = live.length <= 4
    const items = list.value.length <= (big
      ? 4
      : 8)
      ? list.value
      : live
    const rows = big
      ? 2
      : 4
    const gap = big
      ? 8
      : 6
    const w = (W - 12) / 2
    const h = (FIELD_H - gap * (rows - 1)) / rows
    const pos = (i: number): Place => ({
      x: (i % 2) * (w + 12),
      y: Math.floor(i / 2) * (h + gap),
      w,
      h,
    })
    return {
      tier: big
        ? 'tile'
        : 'row',
      line: tally.value,
      place: new Map(items.map((a, i): [number, Place] => [
        a.no,
        pos(i),
      ])),
      labels: [],
    }
  }
  const lw = 104
  const groups = kinds.value.map(g => g.items.length)
  const per = Math.floor((W - lw) / 27)
  const chips = sheetH(groups, per, 20, 4, 14) <= FIELD_H
  const c = chips
    ? { pitch: 0, per, shown: groups }
    : census(groups, W - lw, FIELD_H, [12, 10, 8, 6], 4, 14)
  const { place, labels } = sheet(kinds.value, chips
    ? {
        lw,
        per,
        px: 27,
        py: 20,
        w: 25,
        h: 16,
        gap: 4,
        min: 14,
      }
    : {
        lw,
        per: c.per,
        px: c.pitch,
        py: c.pitch,
        w: c.pitch - 2,
        h: c.pitch - 2,
        gap: 4,
        min: 14,
        shown: c.shown,
      })
  return {
    tier: chips
      ? 'chip'
      : 'cell',
    line: `${chips
      ? 'ROSTER'
      : 'CENSUS'} · ${pad(seenToday.value)} SEEN TODAY`,
    place,
    labels: labels.map(l => ({ ...l, n: kinds.value.find(g => g.k === l.k)!.n })),
  }
})
const drawn = computed(() => list.value.filter(a => board.value.place.has(a.no)))
// the one running longest is the primary asset (5x02); the rest keep their numbers
const primary = computed(() => list.value.filter(a => !a.gone).reduce<Item | undefined>((p, a) => !p || a.t < p.t || (a.t === p.t && a.no < p.no)
  ? a
  : p, undefined)?.no)
function named(a: Item) {
  return a.no === primary.value
    ? 'PRIMARY ASSET'
    : `ASSET ${pad(a.no)}`
}
// every 30 s, not every frame (vueuse's default scheduler is requestAnimationFrame)
const clock = useTimestamp({
  scheduler: cb => useIntervalFn(cb, 30_000),
})
function since(t: number) {
  const m = Math.max(0, Math.floor((clock.value - t) / 60_000))
  return m < 60
    ? `T+${pad(m)}M`
    : `T+${Math.floor(m / 60)}H${pad(m % 60)}M`
}
// a visitor who questions an asset gets its file, such as the Machine will give: the work stays classified
function question(e: Event) {
  const live = list.value.filter(a => !a.gone)
  if (!live.length)
    return
  const hit = Number((e.target as HTMLElement).closest<HTMLElement>('[data-no]')?.dataset.no)
  const i = live.findIndex(a => a.no === questioned.value)
  const a = live.find(a => a.no === hit) ?? live[(i + 1) % live.length]
  questioned.value = a.no
  say(`${named(a)} · ${a.k.toUpperCase()} · ACQUIRED ${jst(a.t / 1000)} CST · ASSIGNMENT: CLASSIFIED`)
  found('asset-file')
}

const NODES = [
  ['mini', 'MINI', 'box'],
  ['mbp', 'MBP', 'lap'],
  ['arch', 'ARCH', 'lap'],
] as const
const nodes = computed(() => {
  const n = now.value?.nodes
  return n && NODES.map(([key, name, glyph]) => {
    const { on, load, power, up } = n[key]
    // `up` is in hours: days once it has been a day
    const info = on
      ? [
          load?.toUpperCase(),
          power === 'battery'
            ? 'BATTERY'
            : power?.toUpperCase(),
          up == null
            ? ''
            : up < 24
              ? `UP ${up}H`
              : `UP ${Math.floor(up / 24)}D`,
        ]
          .filter(Boolean)
          .join(' · ')
      : ''
    return { name, glyph, on, info: info || '—' }
  })
})

const spotify = (kind: 'track' | 'playlist', id: string) => `https://open.spotify.com/${kind}/${id}`
const likes = computed(() => now.value?.playlists?.likes ?? null)
const lake = computed(() => now.value?.playlists?.lake ?? null)
const sleeves = computed(() => likes.value?.tracks.slice(0, 8).map(t => ({
  ...t,
  href: t.id
    ? spotify('track', t.id)
    : spotify('playlist', likes.value!.id),
})) ?? [])
// the level meter is ours: a row of bars, nothing plays
const BARS = Array.from({ length: 18 }, (_, i) => ({ d: `${(0.42 + ((i * 7) % 5) * 0.09).toFixed(2)}s`, o: `${-((i * 13) % 9) * 0.07}s` }))

const sky = computed(() => {
  const w = now.value?.weather
  if (!w)
    return null
  const kind = w.kind ?? 'unavailable'
  return {
    temp: w.temp == null
      ? '—'
      : `${Math.round(w.temp)}°C`,
    kind: kind === 'clear' && !w.day
      ? 'CLEAR NIGHT'
      : kind.toUpperCase(),
    glyph: kind === 'clear' && !w.day
      ? 'moon'
      : kind,
    next: w.next,
  }
})
const events = computed(() => {
  const d = now.value?.days
  if (!d)
    return []
  return [
    ...d.today.map(v => ({ ...v, when: 'TODAY' })),
    ...d.next.map(v => ({ ...v, when: `NEXT ${v.from.slice(5)}` })),
  ].slice(0, 2)
})
function rounded(value: number | null) {
  return value == null
    ? '—'
    : Math.round(value)
}
</script>

<template>
  <section ref="root" class="sect watch" :class="{ still: !seen }">
    <div class="lbl">
      Surveillance · The Admin
    </div>
    <h2>The admin, under watch</h2>
    <p class="lead">
      At the desk or away, the agents at work, three computers, the song on the line and the sky over SJZ.
    </p>
    <div class="grid">
      <div class="win p admin">
        <div class="wbar">
          <span>Admin</span><span class="grow" /><span class="meta">{{ asOf }}</span>
        </div>
        <div class="bd">
          <div class="ph face">
            <img loading="lazy" src="/avatar.webp" alt="" width="104" height="104" class="no-preview">
            <span class="bx y ab" :class="{ on: now?.admin?.online }"><b>ADMIN</b></span>
          </div>
          <dl v-if="now?.admin" class="kv">
            <dt>Status</dt>
            <dd>
              <i class="lamp" :class="{ on: now.admin.online }" />
              <b>{{ now.admin.online ? 'ONLINE' : 'AWAY' }}</b>
            </dd>
            <dt>Screen</dt>
            <dd>{{ now.admin.screen == null ? '—' : now.admin.screen ? 'SCREEN ON' : 'SCREEN OFF' }}</dd>
            <dt>Class</dt>
            <dd>ADMIN · SJZ</dd>
          </dl>
          <div v-else class="wait">
            {{ wait }}
          </div>
        </div>
      </div>

      <div class="win p assets">
        <div class="wbar">
          <span>Assets</span><span class="grow" /><span class="meta">{{ ready ? `${pad(assetsN)} ACTIVE` : '' }}</span>
        </div>
        <div ref="assetBd" class="bd">
          <template v-if="ready">
            <template v-if="list.length">
              <!-- where the boxes are too small to carry the name, the line says which one is primary -->
              <div class="tally ell">
                {{ board.line }}<template v-if="primary && (board.tier === 'chip' || board.tier === 'cell')">
                  · PRIMARY {{ pad(primary) }}
                </template>
              </div>
              <div class="afield" :class="`t-${board.tier}`" role="button" tabindex="0" aria-label="Question an asset" data-lock="question an asset" @click="question" @keydown.enter.space.prevent="question">
                <span v-for="l in board.labels" :key="`${board.tier}${l.k}`" class="lab" :style="at(l)">
                  <AssetMark :k="l.k" /><span class="ell">{{ l.k.toUpperCase() }}</span><b>{{ pad(l.n) }}</b><i v-if="l.more">+{{ l.more }}</i>
                </span>
                <span
                  v-for="a in drawn" :key="`${board.tier}${a.no}`" :data-no="a.no" class="it" :class="{ fresh: a.fresh, gone: a.gone, q: questioned === a.no }"
                  :style="at(board.place.get(a.no)!)" :title="board.tier === 'cell' || board.tier === 'chip' ? `${named(a)} · ${a.k.toUpperCase()}` : undefined"
                >
                  <template v-if="board.tier === 'tile'">
                    <AssetMark :k="a.k" class="m" />
                    <span class="tx"><b>{{ named(a) }}</b><span class="ell">{{ a.k.toUpperCase() }}</span><i>{{ a.gone ? 'RELEASED' : a.fresh ? 'ACQUIRED' : since(a.t) }}</i></span>
                  </template>
                  <template v-else-if="board.tier === 'row'">
                    <AssetMark :k="a.k" class="m" /><b>{{ named(a) }}</b><span class="ell">{{ a.gone ? 'RELEASED' : a.k.toUpperCase() }}</span>
                  </template>
                  <template v-else-if="board.tier === 'chip'">{{ pad(a.no) }}</template>
                </span>
              </div>
            </template>
            <div v-else class="wait idle">
              {{ idle }}
            </div>
          </template>
          <div v-else class="wait">
            {{ wait }}
          </div>
          <div class="cats">
            <span class="ch"><span>CATS · KEEP THE HOUSE</span><b>03</b></span>
            <ul>
              <!-- each can be questioned, as an asset is: the Machine files the house's cats as it filed Bear -->
              <li v-for="(c, i) in CATS" :key="c.k">
                <button type="button" class="cat" :data-lock="`${c.en} ${c.zh}`" @click="say(catFile(c, i, CATS.length))">
                  <img loading="lazy" :src="`/assets/house/cat-${c.k}-loaf.png`" :alt="`${c.en} ${c.zh}, asleep`" :width="c.w * 2" :height="c.h * 2" decoding="async"><span>{{ c.zh }}</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div class="win p nodes">
        <div class="wbar">
          <span>Nodes</span><span class="grow" /><span class="meta">{{ nodes ? `${nodes.filter(n => n.on).length}/3 ONLINE` : '' }}</span>
        </div>
        <div class="bd">
          <ul v-if="nodes" class="rows">
            <li v-for="n in nodes" :key="n.name" class="node" :class="{ off: !n.on }">
              <svg class="glyph" viewBox="0 0 32 22" aria-hidden="true">
                <template v-if="n.glyph === 'box'">
                  <rect x="2" y="7" width="28" height="10" />
                  <path d="M4 17v2M28 17v2" />
                  <rect x="5" y="11" width="2" height="2" class="led" />
                </template>
                <template v-else>
                  <rect x="6" y="3" width="20" height="13" />
                  <path d="M2 19h28M6 16l-4 3M26 16l4 3" />
                </template>
              </svg>
              <b class="nm">{{ n.name }}</b>
              <span class="st"><i class="lamp" :class="{ on: n.on }" />{{ n.on ? 'ONLINE' : n.on === false ? 'OFFLINE' : 'UNKNOWN' }}</span>
              <span class="dt">{{ n.info }}</span>
            </li>
          </ul>
          <div v-else class="wait">
            {{ wait }}
          </div>
        </div>
      </div>

      <div class="win p audio">
        <div class="wbar">
          <span>Audio intercept</span><span class="grow" /><span class="meta">{{ now?.song ? 'LIVE' : now?.admin ? 'QUIET' : '' }}</span>
        </div>
        <div class="bd">
          <template v-if="now?.admin">
            <div class="line ell" :title="now.song ? `${now.song.title}${now.song.artist ? ` — ${now.song.artist}` : ''}` : undefined">
              <template v-if="now.song">
                <b>NOW ·</b> {{ now.song.title }}<template v-if="now.song.artist">
                  — {{ now.song.artist }}
                </template>
              </template>
              <template v-else>
                SILENCE ON THE LINE
              </template>
            </div>
            <div class="meter" :class="{ on: !!now.song }" aria-hidden="true">
              <i v-for="(b, i) in BARS" :key="i" :style="{ '--d': b.d, '--o': b.o }" />
            </div>
          </template>
          <div v-else class="wait line">
            {{ wait }}
          </div>
          <template v-if="likes">
            <!-- a sleeve is only a picture: the frame that locks onto it names the song at once -->
            <div class="sleeves">
              <a v-for="t in sleeves" :key="t.title + t.href" :href="t.href" target="_blank" rel="noopener" class="sl ph" :title="`${t.title}${t.artist ? ` — ${t.artist}` : ''}`" :aria-label="`${t.title} on Spotify`" :data-lock="t.title">
                <img v-if="t.cover" loading="lazy" :src="t.cover" alt="" width="56" height="56" class="no-preview">
              </a>
            </div>
            <p class="cap">
              <a :href="spotify('playlist', likes.id)" target="_blank" rel="noopener">{{ likes.total }} songs the admin kept</a>
              <template v-if="lake">
                · also: <a :href="spotify('playlist', lake.id)" target="_blank" rel="noopener">Lake, the soundtrack</a>
              </template>
            </p>
          </template>
          <div v-else class="sleeves" aria-hidden="true">
            <span v-for="i in 8" :key="i" class="sl ph" />
          </div>
        </div>
      </div>

      <div class="win p sky">
        <div class="wbar">
          <span>SJZ</span><span class="grow" /><span class="meta">{{ sky ? 'BEIJING · CST' : '' }}</span>
        </div>
        <div class="bd">
          <template v-if="sky">
            <div class="wx">
              <SjzWeatherIcon class="big" :kind="sky.glyph" />
              <div>
                <b class="tp">{{ sky.temp }}</b>
                <span class="dt">{{ sky.kind }} · {{ sky.next }}</span>
              </div>
            </div>
            <div v-if="now?.outlook?.length" class="outlook">
              <div v-for="(f, i) in now.outlook" :key="f.date" class="forecast" :title="f.date">
                <b>{{ i ? 'TMRW' : 'TODAY' }}</b>
                <span class="condition"><SjzWeatherIcon v-if="f.kind" :kind="f.kind" />{{ f.kind ?? '—' }}</span>
                <strong>{{ rounded(f.low) }}° / {{ rounded(f.high) }}°</strong>
                <span title="Maximum precipitation probability">Rain {{ rounded(f.rain) }}%</span>
                <span title="Maximum wind force, Beaufort scale">Wind {{ f.bft ?? '—' }} Bft</span>
              </div>
            </div>
            <!-- Both dates link to the same national holiday calendar. -->
            <a v-if="events.length" class="cal" :href="events[0].url" target="_blank" rel="noopener">
              <span v-for="day in events" :key="day.when + day.en" class="holiday">
                <span class="k">{{ day.when }}</span><span class="festival">{{ day.en }}</span>
              </span>
            </a>
            <a class="by" href="https://open-meteo.com/" target="_blank" rel="noopener">Weather · Open-Meteo</a>
          </template>
          <div v-else class="wait">
            {{ wait }}
          </div>
        </div>
      </div>
    </div>
    <p class="fine">
      Delayed 5 min · via <a href="https://heyanpo.com" target="_blank" rel="noopener">heyanpo.com</a> · counts only, never what they work on
    </p>
  </section>
</template>

<style scoped>
.grid {
  margin-top: 24px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
/* windows inside the page: they keep their frame where the page's own window goes edge to edge */
.p {
  margin: 0;
  max-width: none;
  min-width: 0;
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
}
.p .bd {
  position: relative;
  height: 200px;
  padding: 14px;
  overflow: hidden;
  font: 500 12px/18px var(--font-mono);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-text);
}
.audio {
  grid-column: span 2;
}
.wait {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--color-text-muted);
  border: 1px dashed var(--edge-lo);
}
.assets .wait {
  height: calc(100% - 66px);
}
.wait.idle {
  color: var(--color-text-secondary);
}
.lamp {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  vertical-align: 0;
  border: 1px solid var(--edge-k);
  background: var(--color-fill-strong);
}
/* lit is plain white: the Machine's code has no green */
.lamp.on {
  background: var(--color-term-text);
}
.ell {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* the admin: the face in its box, which breathes while the admin is at the desk */
.admin .bd {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
/* the portrait is square: its box is too, so the whole painting shows */
.face {
  width: 104px;
  height: 104px;
  margin-top: 28px;
  overflow: visible;
}
/* the box holds the whole print and its label sits above it, clear of the face */
.ab {
  inset: -6px;
}
.ab.on {
  animation: breathe 3.6s ease-in-out infinite;
}
@keyframes breathe {
  50% {
    opacity: 0.4;
  }
}
.kv {
  margin: 28px 0 0;
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 14px;
}
.kv dt {
  font: var(--type-label);
  letter-spacing: 0.1em;
  color: var(--color-text-muted);
}
.kv dd {
  margin: 0;
}
.kv b {
  font-weight: 600;
}

/* assets: a field of fixed size, every box in it placed by transform; a box that comes in locks on, one that goes
   stays a moment, released */
.tally {
  height: 18px;
  color: var(--color-text-secondary);
}
.afield {
  position: relative;
  height: 86px;
  margin-top: 10px;
  cursor: crosshair;
}
.afield:focus-visible {
  outline-offset: -2px;
  box-shadow: none;
}
/* the cats under the field, on its last 58 px, whatever the field shows */
.cats {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 14px;
  padding-top: 8px;
  border-top: 1px dashed var(--edge-k);
}
.cats .ch {
  display: flex;
  font-size: 10px;
  line-height: 14px;
  letter-spacing: 0.08em;
  color: var(--color-text-secondary);
}
.cats .ch b {
  margin-left: auto;
  font-weight: 600;
  color: var(--color-text);
}
.cats ul {
  display: flex;
  gap: 8px;
  height: 31px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
.cats li {
  display: flex;
  flex: 1 1 0;
  min-width: 0;
  margin: 0;
  padding: 0;
}
.cat {
  position: relative;
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  letter-spacing: inherit;
  color: inherit;
  cursor: pointer;
}
/* a finger's height, over the panel's foot, so the row does not grow */
@media (pointer: coarse) {
  .cat::after {
    content: '';
    position: absolute;
    inset: -7px 0;
  }
}
.cats img {
  flex: none;
  image-rendering: pixelated;
}
.cats li span {
  font-size: 11px;
  white-space: nowrap;
}
.lab,
.it {
  position: absolute;
  left: 0;
  top: 0;
  box-sizing: border-box;
  transition: transform 120ms ease;
}
.lab {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  line-height: 14px;
  letter-spacing: 0.08em;
  color: var(--color-text-secondary);
}
.lab .amark {
  width: 12px;
  height: 12px;
  color: var(--color-text);
}
.lab b {
  margin-left: auto;
  font-weight: 600;
  color: var(--color-text);
}
.lab i {
  font-style: normal;
  color: var(--color-text-muted);
}
/* every asset is a yellow box (it knows about the Machine); one just acquired has its box draw in once */
.it.fresh {
  animation: lock 120ms ease-out;
}
@keyframes lock {
  from {
    scale: 1.35;
    opacity: 0;
  }
}
.it.q {
  outline: 2px solid var(--mark);
  outline-offset: 1px;
}
.t-tile .it,
.t-row .it {
  display: flex;
  align-items: center;
  white-space: nowrap;
  overflow: hidden;
}
.t-tile .it,
.t-row .it,
.t-chip .it {
  --m: var(--mark);
  --o: var(--mark-key);
  background:
    linear-gradient(var(--m), var(--m)) 1px 1px / 6px 2px,
    linear-gradient(var(--m), var(--m)) 1px 1px / 2px 6px,
    linear-gradient(var(--m), var(--m)) calc(100% - 1px) calc(100% - 1px) / 6px 2px,
    linear-gradient(var(--m), var(--m)) calc(100% - 1px) calc(100% - 1px) / 2px 6px,
    linear-gradient(var(--o), var(--o)) 0 0 / 8px 4px,
    linear-gradient(var(--o), var(--o)) 0 0 / 4px 8px,
    linear-gradient(var(--o), var(--o)) 100% 100% / 8px 4px,
    linear-gradient(var(--o), var(--o)) 100% 100% / 4px 8px;
  background-repeat: no-repeat;
  box-shadow: inset 0 0 0 1px var(--edge-lo);
}
.t-tile .it {
  gap: 12px;
  padding: 0 12px;
}
.t-row .it {
  gap: 6px;
  padding: 0 8px;
  font-size: 11px;
}
.it b {
  font-weight: 600;
}
.t-tile .m {
  width: 28px;
  height: 28px;
}
.t-row .m {
  width: 14px;
  height: 14px;
}
.tx {
  display: grid;
  min-width: 0;
  font-size: 11px;
  line-height: 16px;
}
.tx span,
.t-row .it span {
  color: var(--color-text-secondary);
}
.tx i {
  font: normal 10px/16px var(--font-mono);
  color: var(--color-text-muted);
}
.it.gone {
  --m: var(--edge-lo);
  --o: transparent;
  color: var(--color-text-muted);
}
.it.gone b {
  text-decoration: line-through;
}
.it.gone .tx i,
.t-row .it.gone span {
  color: var(--color-text);
}
/* the word has to fit where the kind was */
.t-row .it.gone span {
  font-size: 10px;
  letter-spacing: 0;
}
.t-chip .it {
  font-size: 10px;
  line-height: 16px;
  text-align: center;
}
.t-chip .it.gone {
  box-shadow: none;
  border: 1px dashed var(--edge-lo);
  line-height: 14px;
  text-decoration: line-through;
}
.t-cell .it {
  background: var(--mark);
  box-shadow: inset 0 0 0 1px var(--mark-key);
}
.t-cell .it.gone {
  background: none;
  box-shadow: inset 0 0 0 1px var(--color-text-muted);
}

/* nodes: a glyph, a lamp, the load, the power, days up */
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}
.node {
  height: 52px;
  padding: 0 10px;
  display: grid;
  grid-template-columns: 32px 52px minmax(0, 1fr);
  grid-template-rows: 18px 18px;
  align-content: center;
  column-gap: 12px;
  background: var(--color-surface);
  border: 1px solid;
  border-color: var(--well-edge);
  box-shadow: var(--well);
}
.node .glyph {
  grid-row: span 2;
  align-self: center;
}
.node .nm {
  grid-row: span 2;
  align-self: center;
  font-weight: 600;
}
.node .dt {
  color: var(--color-text-secondary);
  font-size: 11px;
}
.node.off {
  color: var(--color-text-muted);
}
.glyph {
  width: 32px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
}
.glyph .led {
  fill: var(--color-term-text);
  stroke: none;
}
.node.off .glyph .led {
  fill: var(--color-fill-strong);
}

/* audio: the line, our own level meter, the latest sleeves */
.audio .bd {
  display: flex;
  flex-direction: column;
}
.line {
  height: 18px;
  flex: none;
}
.line b {
  font-weight: 600;
}
.wait.line {
  height: 18px;
  place-items: center start;
  padding-left: 8px;
}
.meter {
  margin-top: 10px;
  height: 22px;
  flex: none;
  display: flex;
  align-items: flex-end;
  gap: 3px;
}
.meter i {
  width: 6px;
  height: 100%;
  background: var(--color-text);
  transform: scaleY(0.08);
  transform-origin: bottom;
}
.meter.on i {
  animation: level var(--d) var(--o) ease-in-out infinite alternate;
}
.watch.still .meter i,
.watch.still .ab {
  animation-play-state: paused;
}
@keyframes level {
  0% {
    transform: scaleY(0.15);
  }
  100% {
    transform: scaleY(1);
  }
}
.sleeves {
  margin-top: 14px;
  display: grid;
  grid-template-columns: repeat(8, 56px);
  gap: 8px;
  flex: none;
}
.sl {
  width: 56px;
  height: 56px;
  display: block;
}
.cap {
  margin: 12px 0 0;
  font-size: 11px;
  color: var(--color-text-secondary);
}
.cap a,
.cal .festival,
.by,
.fine a {
  color: var(--color-link);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* the sky over SJZ */
.wx {
  display: flex;
  align-items: center;
  gap: 12px;
}
.glyph.big {
  width: 36px;
  height: 36px;
  flex: none;
}
.tp {
  display: block;
  font: 600 24px/28px var(--font-body);
  letter-spacing: 0;
}
.wx .dt {
  font-size: 11px;
  color: var(--color-text-secondary);
}
.sky .bd {
  container-type: inline-size;
  height: auto;
  min-height: 200px;
  padding-block: 10px;
}
.sky .by {
  position: static;
  margin-top: 7px;
}
.outlook {
  display: grid;
  gap: 5px;
  margin-top: 5px;
  padding: 7px 0;
  border-block: 1px solid color-mix(in srgb, currentColor 20%, transparent);
}
.forecast {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: clamp(10px, 2.85cqw, 12px);
  letter-spacing: 0;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.forecast b {
  color: var(--color-text-muted);
  width: 5ch;
}
.forecast strong {
  width: 10ch;
  text-align: center;
}
.condition {
  display: flex;
  align-items: center;
  gap: 5px;
  width: 10ch;
}
.condition .glyph {
  width: 19px;
  height: 18px;
  stroke-width: 2;
}
.forecast span:nth-last-child(2) {
  width: 9ch;
}
.forecast span:last-child {
  width: 11ch;
  text-align: right;
}
@container (max-width: 300px) {
  .forecast {
    display: grid;
    grid-template-columns: 6ch 1fr auto;
    row-gap: 1px;
  }
  .forecast span:nth-last-child(2) {
    grid-column: 2;
  }
  .forecast strong {
    width: auto;
    text-align: right;
  }
}
.cal {
  margin: 6px 0 0;
  padding: 0;
  text-decoration: none;
  display: grid;
  gap: 4px;
}
.cal .holiday {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cal .k {
  display: inline-block;
  min-width: 84px;
  margin-right: 8px;
  font: var(--type-label);
  letter-spacing: 0.1em;
  color: var(--color-text-muted);
}
.by {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 12px;
  font-size: 10px;
  line-height: 16px;
  text-transform: none;
  letter-spacing: 0.02em;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.fine {
  margin-top: 12px;
  font: var(--type-label);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

@media (prefers-reduced-motion: reduce) {
  .ab.on,
  .meter.on i,
  .it.fresh {
    animation: none;
  }
  .lab,
  .it {
    transition: none;
  }
  .meter.on i {
    transform: scaleY(0.6);
  }
}
@media (max-width: 1100px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .sky {
    order: 4;
  }
  .audio {
    order: 5;
  }
}
/* one column: the admin and the assets first, as they come */
@media (max-width: 720px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .audio {
    grid-column: auto;
  }
  .sky {
    order: 0;
  }
  .admin .bd {
    height: 166px;
  }
  .audio .bd {
    height: 272px;
  }
  .sleeves {
    grid-template-columns: repeat(4, 56px);
  }
}
/* links in the readouts get a finger's height without moving the lines, on a touch screen of any width */
@media (max-width: 720px), (pointer: coarse) {
  .cap a,
  .fine a {
    display: inline-block;
    padding: 13px 0;
    margin: -13px 0;
  }
  /* the source line's type is smaller */
  .fine a {
    padding: 15px 0;
    margin: -15px 0;
  }
  .sky .bd {
    min-height: 0;
    padding-block: 8px 0;
  }
  .outlook {
    gap: 3px;
    padding-block: 5px;
  }
  .cal {
    min-height: 44px;
    margin-top: 4px;
    gap: 0;
    align-items: center;
  }
  .cal .holiday {
    display: flex;
    white-space: normal;
  }
  .sky .by {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding-bottom: 8px;
    margin-top: 0;
  }
}
</style>

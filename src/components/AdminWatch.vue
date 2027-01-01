<script setup lang="ts">
import { dogFile } from '~/logics/assets'
import { found } from '~/logics/finds'
import { say } from '~/logics/machine'
import { useNow } from '~/logics/now'
import TokenActivity from './TokenActivity.vue'
import TokenPanel from './TokenPanel.vue'

// The Machine's view of its admin, live from Neil's computers (/api/now): at the desk or away, how many agents are at
// work and of what kind (never on what), Codex activity, the song on the line, and the sky over SJZ.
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

const DOGS = [
  { k: 'heibao', en: 'HEIBAO', zh: '黑宝' },
  { k: 'qiuqiu', en: 'QIUQIU', zh: '球球' },
  { k: 'taishan', en: 'TAISHAN', zh: '泰山' },
]
const playlist = computed(() => now.value?.playlist)

// These bars indicate playback, not audio amplitude. Keep a fixed pattern across renders.
const bars = Array.from({ length: 18 }, (_, i) => ({
  animationDuration: `${420 + (i * 7 % 5) * 90}ms`,
  animationDelay: `${-(i * 13 % 9) * 70}ms`,
}))

const report = shallowRef<{ title: string, artist: string, state: 'playing' | 'paused', duration: number | null, position: number | null, remaining: number } | null>(null)
const elapsed = ref(0)
const visible = useDocumentVisibility()
const reporting = computed(() => !!now.value?.reports && seen.value && visible.value === 'visible')
watch(reporting, (active, _, cleanup) => {
  if (!active)
    return
  let timer: ReturnType<typeof setTimeout>
  let received = 0
  let disposed = false
  async function poll() {
    try {
      const response = await fetch('/api/playback', {
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      })
      const state = response.ok
        ? await response.json()
        : null
      if (!disposed && response.ok) {
        received = performance.now()
        elapsed.value = 0
        report.value = state
      }
    }
    catch {
      // An older report still expires on its original deadline.
    }
    if (!disposed)
      timer = setTimeout(poll, 12000)
  }
  void poll()
  const clock = setInterval(() => {
    if (!report.value)
      return
    elapsed.value = performance.now() - received
    if (elapsed.value >= report.value.remaining)
      report.value = null
  }, 1000)
  cleanup(() => {
    disposed = true
    clearTimeout(timer)
    clearInterval(clock)
    report.value = null
  })
}, { immediate: true })
const status = computed(() => report.value?.state === 'paused'
  ? 'PAUSED'
  : report.value
    ? 'LIVE'
    : 'QUIET')
const position = computed(() => {
  const t = report.value
  if (!t || t.position == null)
    return null
  return Math.min(t.duration ?? Infinity, t.position + (t.state === 'playing'
    ? elapsed.value
    : 0))
})
function stamp(ms: number) {
  return `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
}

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
      At the desk or away, token usage, Codex activity, the song on the line and the sky over SJZ.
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

      <TokenPanel>
        <div class="dogs">
          <span class="ch"><span>DOGS · KEEP THE HOUSE</span><b>03</b></span>
          <ul>
            <!-- each can be questioned, as an asset is: the Machine files the house's dogs as it filed Bear -->
            <li v-for="(c, i) in DOGS" :key="c.k">
              <button type="button" class="dog" :data-lock="`${c.en} ${c.zh}`" @click="say(dogFile(c, i, DOGS.length)); found('asset-file')">
                <img loading="lazy" :src="`/assets/house/dog-${c.k}.png`" :alt="`${c.en} ${c.zh}`" width="56" height="30" decoding="async"><span>{{ c.zh }}</span>
              </button>
            </li>
          </ul>
        </div>
      </TokenPanel>

      <TokenActivity />

      <div class="win p audio">
        <div class="wbar">
          <span>Audio intercept</span><span class="grow" /><span class="meta">{{ status }}</span>
        </div>
        <div class="bd">
          <div class="line ell" aria-live="polite">
            <template v-if="report">
              <b>{{ status === 'PAUSED' ? 'PAUSED' : 'NOW' }} ·</b> {{ report.title }}<template v-if="report.artist">
                — {{ report.artist }}
              </template>
            </template>
            <template v-else>
              SILENCE ON THE LINE
            </template>
          </div>
          <div class="signal">
            <div class="meter" :class="{ live: status === 'LIVE' }" aria-hidden="true">
              <i v-for="(style, i) in bars" :key="i" :style="style" />
            </div>
            <div v-if="position != null" class="timeline">
              <span>{{ stamp(position) }}</span>
              <template v-if="report?.duration">
                <div class="track-progress" role="progressbar" aria-label="Track progress" :aria-valuenow="position" :aria-valuemax="report.duration" :aria-valuetext="`${stamp(position)} / ${stamp(report.duration)}`">
                  <div :style="{ width: `${position / report.duration * 100}%` }" />
                </div>
                <span>{{ stamp(report.duration) }}</span>
              </template>
            </div>
          </div>
          <template v-if="playlist">
            <div class="sleeves">
              <a v-for="(t, i) in playlist.tracks.slice(0, 8)" :key="i + t.href" :href="t.href" target="_blank" rel="noopener" class="sl ph" :title="t.title" :aria-label="`${t.title} · Apple Music`" :data-lock="t.title">
                <img v-if="t.cover" loading="lazy" :src="t.cover" alt="" width="56" height="56" class="no-preview">
                <span v-else class="ell">{{ t.title }}</span>
              </a>
            </div>
            <a class="cap" :href="playlist.url" target="_blank" rel="noopener" :title="playlist.name">
              <span>{{ playlist.total ?? playlist.tracks.length }} songs the admin kept</span>
              <span aria-hidden="true" class="separator">·</span>
              <span>Open in Apple Music</span>
            </a>
          </template>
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
      Tokens as of the timestamp above · Other feeds delayed 5 min · via <a href="https://heyanpo.com" target="_blank" rel="noopener">heyanpo.com</a>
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

.dogs {
  letter-spacing: 0.06em;
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 14px;
  padding-top: 8px;
  border-top: 1px dashed var(--edge-k);
}
.dogs .ch {
  display: flex;
  font-size: 10px;
  line-height: 14px;
  letter-spacing: 0.08em;
  color: var(--color-text-secondary);
}
.dogs .ch b {
  margin-left: auto;
  font-weight: 600;
  color: var(--color-text);
}
.dogs ul {
  display: flex;
  gap: 8px;
  height: 31px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
.dogs li {
  display: flex;
  flex: 1 1 0;
  min-width: 0;
  margin: 0;
  padding: 0;
}
.dog {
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
  .dog::after {
    content: '';
    position: absolute;
    inset: -7px 0;
  }
}
.dogs img {
  flex: none;
  max-width: calc(100% - 28px);
  height: auto;
  transform-origin: center bottom;
}
@media (prefers-reduced-motion: no-preference) {
  .dog:hover img,
  .dog:focus-visible img {
    animation: dog-breathe 1.8s ease-in-out infinite;
  }
}
@keyframes dog-breathe {
  50% {
    transform: scaleY(1.04);
  }
}
@container (max-width: 330px) {
  .dogs {
    left: 10px;
    right: 10px;
  }
  .dogs ul {
    gap: 2px;
  }
  .dogs img {
    max-width: 50%;
    height: auto;
  }
  .dog {
    width: 100%;
  }
}
.dogs li span {
  font-size: 11px;
  white-space: nowrap;
}
/* audio: playback status and the first eight Apple Music tracks */
.audio .bd {
  container-type: inline-size;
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
.signal {
  margin-top: 10px;
  height: 22px;
  flex: none;
  display: flex;
  align-items: flex-end;
  gap: 23px;
  max-width: 504px;
}
.meter {
  display: flex;
  width: 159px;
  gap: 3px;
  height: 100%;
}
.meter i {
  flex: 1;
  background: var(--color-text);
  transform: scaleY(0.08);
  transform-origin: bottom;
}
@media (prefers-reduced-motion: no-preference) {
  .meter.live i {
    animation-name: level;
    animation-iteration-count: infinite;
    animation-direction: alternate;
    animation-timing-function: ease-in-out;
  }
}
.watch.still .meter i,
.watch.still .ab {
  animation-play-state: paused;
}
@keyframes level {
  from {
    transform: scaleY(0.15);
  }
  to {
    transform: scaleY(1);
  }
}
.timeline {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  line-height: 13px;
}
.track-progress {
  flex: 1;
  height: 3px;
  background: color-mix(in srgb, var(--color-text) 30%, transparent);
}
.track-progress > div {
  position: relative;
  height: 100%;
  background: var(--color-text);
}
.track-progress > div::after {
  content: '';
  position: absolute;
  right: -1px;
  top: -3px;
  width: 3px;
  height: 9px;
  background: var(--color-text);
}
.sleeves {
  margin-top: 14px;
  display: grid;
  grid-template-columns: repeat(8, minmax(44px, 56px));
  gap: 8px;
}
.sl {
  aspect-ratio: 1;
  display: grid;
  align-items: center;
  min-width: 0;
}
.sl img {
  width: 100%;
  height: 100%;
}
.cap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-content: center;
  column-gap: 8px;
  width: fit-content;
  min-height: 44px;
  font-size: 11px;
  text-decoration: none;
}
.cap .separator {
  color: var(--color-text-secondary);
}
@container (max-width: 407px) {
  .sleeves {
    grid-template-columns: repeat(4, minmax(44px, 56px));
  }
  .signal {
    gap: 12px;
  }
  .meter {
    width: 38%;
    gap: 2px;
  }
  .timeline {
    gap: 6px;
  }
  .cap {
    flex-direction: column;
    align-items: start;
    justify-content: center;
  }
  .cap .separator {
    display: none;
  }
}
.cap span:not(.separator),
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
  .ab.on {
    animation: none;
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
}
/* links in the readouts get a finger's height without moving the lines, on a touch screen of any width */
@media (max-width: 720px), (pointer: coarse) {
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
    gap: 2px;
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

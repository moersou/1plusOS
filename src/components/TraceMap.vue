<script setup lang="ts">
import { asakusaDay } from '~/logics/eggs'
import { jstDay } from '~/logics/machine'

// City-level route in travel order. Only the final fix is named in the strip.
const STOPS = [
  { code: 'WEH', lat: 37.5, lon: 122.1 },
  { code: 'JJS', lat: 30.9, lon: 102.7 },
  { code: 'CKG', lat: 29.6, lon: 106.6 },
  { code: 'UCB', lat: 41.0, lon: 113.1 },
  { code: 'SJZ', lat: 38.0, lon: 114.5 },
]
const NOW = STOPS.length - 1
// the window onto the map, in degrees: each axis linear, so a fix stands where the city is
const W = 100
const E = 127
const S = 27
const N = 43
const x = (lon: number) => (lon - W) / (E - W) * 100
const y = (lat: number) => (N - lat) / (N - S) * 100
const MERIDIANS = [105, 110, 115, 120, 125]
const PARALLELS = [30, 35, 40]
const route = STOPS.map(s => `${x(s.lon)},${y(s.lat)}`).join(' ')

// B4: on Sanja Matsuri's three days, paper lanterns hang over the current fix (the day is the browser's, not the build's)
const sanja = ref(false)
onMounted(() => sanja.value = asakusaDay(jstDay()) === 'sanja')
</script>

<template>
  <figure class="trace" aria-hidden="true">
    <figcaption class="strip">
      <span>TRACE <b>· {{ STOPS.length }} FIX</b></span><span>NOW <b>{{ STOPS[NOW].code }}</b></span>
    </figcaption>
    <div class="well">
      <div class="plot">
        <i v-for="m in MERIDIANS" :key="m" class="mer" :style="{ left: `${x(m)}%` }"><span>{{ m }}E</span></i>
        <i v-for="p in PARALLELS" :key="p" class="par" :style="{ top: `${y(p)}%` }"><span>{{ p }}N</span></i>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
          <polyline :points="route" />
        </svg>
        <span
          v-for="(s, i) in STOPS" :key="s.code" class="fx" :class="{ now: i === NOW }"
          :style="{ 'left': `${x(s.lon)}%`, 'top': `${y(s.lat)}%`, '--i': i }"
        >
          <i class="pin" />
          <span v-if="i === NOW" class="tag">ADMIN</span>
          <span v-if="i === NOW && sanja" class="lantern"><i /><i /><i /></span>
        </span>
        <span class="last"><b>LAST KNOWN</b>{{ STOPS[NOW].lat.toFixed(1) }}N {{ STOPS[NOW].lon.toFixed(1) }}E</span>
      </div>
    </div>
  </figure>
</template>

<style scoped>
/* no case of its own beside the monitor's: it is drawn on the page as the map behind it is, a strip of type over a
   field held by four corner marks, the graticule dashed across it */
.trace {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 176px;
  margin: 0;
}
.strip {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.14em;
  white-space: nowrap;
  color: var(--color-text-muted);
}
.strip b {
  font-weight: 500;
}
.strip span:last-child b {
  padding: 0 4px;
  color: var(--color-on-sel);
  background: var(--color-sel);
}
.well {
  position: relative;
  flex: 1;
  min-height: 140px;
  --c: var(--color-text-secondary);
  background:
    linear-gradient(var(--c), var(--c)) 0 0/12px 1px,
    linear-gradient(var(--c), var(--c)) 0 0/1px 12px,
    linear-gradient(var(--c), var(--c)) 100% 0/12px 1px,
    linear-gradient(var(--c), var(--c)) 100% 0/1px 12px,
    linear-gradient(var(--c), var(--c)) 0 100%/12px 1px,
    linear-gradient(var(--c), var(--c)) 0 100%/1px 12px,
    linear-gradient(var(--c), var(--c)) 100% 100%/12px 1px,
    linear-gradient(var(--c), var(--c)) 100% 100%/1px 12px;
  background-repeat: no-repeat;
  overflow: hidden;
}
.plot {
  position: absolute;
  inset: 20px 14px 12px 30px;
}
.mer,
.par {
  position: absolute;
  --g: color-mix(in oklab, var(--color-text-muted) 45%, transparent);
}
.mer {
  top: -20px;
  bottom: -12px;
  width: 1px;
  background: repeating-linear-gradient(180deg, var(--g) 0 2px, transparent 2px 6px);
}
.par {
  left: -30px;
  right: -14px;
  height: 1px;
  background: repeating-linear-gradient(90deg, var(--g) 0 2px, transparent 2px 6px);
}
.mer span,
.par span {
  position: absolute;
  font: 500 9px/10px var(--font-mono);
  letter-spacing: 0.04em;
  white-space: nowrap;
  color: var(--color-text-muted);
}
.mer span {
  top: 5px;
  right: 4px;
}
.par span {
  left: 4px;
  top: -11px;
}
svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
polyline {
  fill: none;
  stroke: var(--color-text);
  stroke-width: 1.5;
  stroke-linejoin: miter;
  vector-effect: non-scaling-stroke;
}
/* a fix: a square pin on the city, white brackets around it,
   the last one yellow with ADMIN under it */
.fx {
  position: absolute;
  z-index: 1;
  width: 0;
  height: 0;
  color: var(--color-text);
}
.pin {
  position: absolute;
  left: -4px;
  top: -4px;
  width: 8px;
  height: 8px;
  background: var(--color-surface);
  border: 1.5px solid currentColor;
}
.pin::after {
  content: '';
  position: absolute;
  inset: -6px;
  --m: currentColor;
  background:
    linear-gradient(var(--m), var(--m)) 0 0/5px 1px,
    linear-gradient(var(--m), var(--m)) 0 0/1px 5px,
    linear-gradient(var(--m), var(--m)) 100% 0/5px 1px,
    linear-gradient(var(--m), var(--m)) 100% 0/1px 5px,
    linear-gradient(var(--m), var(--m)) 0 100%/5px 1px,
    linear-gradient(var(--m), var(--m)) 0 100%/1px 5px,
    linear-gradient(var(--m), var(--m)) 100% 100%/5px 1px,
    linear-gradient(var(--m), var(--m)) 100% 100%/1px 5px;
  background-repeat: no-repeat;
  opacity: 0.55;
}
.now {
  color: var(--color-sel);
}
.now .pin {
  background: var(--color-sel);
  border-color: var(--mark-key);
}
.now .pin::after {
  inset: -8px;
  background: none;
  border: 1.5px solid var(--color-sel);
  box-shadow:
    0 0 0 1px var(--mark-key),
    inset 0 0 0 1px var(--mark-key);
  opacity: 1;
}
.tag {
  position: absolute;
  right: -10px;
  top: 12px;
  padding: 0 3px;
  font: 600 8px/12px var(--font-mono);
  letter-spacing: 0.1em;
  color: var(--color-on-sel);
  background: var(--color-sel);
}
/* readout below the route */
.last {
  position: absolute;
  left: 42%;
  bottom: 0;
  display: grid;
  font: 500 10px/14px var(--font-mono);
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: var(--color-text);
}
.last b {
  font-weight: 500;
  color: var(--color-text-muted);
}
/* Sanja's lanterns, strung over the current box */
.lantern {
  position: absolute;
  left: -9px;
  bottom: 13px;
  display: flex;
  gap: 2px;
}
.lantern i {
  width: 5px;
  height: 7px;
  border: 1px solid var(--color-text);
  border-radius: 2px;
  background: var(--color-surface);
}
/* under a mouse the Machine replays the trace: each fix's brackets close on it in the order lived */
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .trace:hover .fx:not(.now) .pin::after {
    animation: fix 4s calc(var(--i) * 0.6s) steps(1) infinite;
  }
}
@keyframes fix {
  0% {
    opacity: 1;
    inset: -4px;
  }
  15% {
    opacity: 0.55;
    inset: -6px;
  }
}
</style>

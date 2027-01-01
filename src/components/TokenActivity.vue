<script setup lang="ts">
import { computed, ref } from 'vue'
import { devices, useTokenDays } from '~/logics/tokenDays'

const bands = [
  { min: 0, color: '#222222' },
  { min: 1, color: '#42c96b' },
  { min: 1e6, color: '#19c6b0' },
  { min: 3e6, color: '#20bbed' },
  { min: 5e6, color: '#368ff2' },
  { min: 10e6, color: '#506ef2' },
  { min: 15e6, color: '#6658ec' },
  { min: 30e6, color: '#8049e5' },
  { min: 60e6, color: '#903ad7' },
  { min: 100e6, color: '#6924ae' },
]
const history = useTokenDays()
const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
function format(n?: number) {
  return n == null
    ? '—'
    : compact.format(n)
}
const days = computed(() => history.value.map(day => ({
  ...day,
  color: bands.reduce((color, band) => day.total >= band.min
    ? band.color
    : color, bands[0].color),
})))
const offset = computed(() => (days.value[0].date.getUTCDay() + 6) % 7)
const selected = ref(364)
const current = computed(() => days.value[selected.value])
const month = computed(() => months[current.value.date.getUTCMonth()])
function move(step: number) {
  selected.value = Math.max(0, Math.min(364, selected.value + step))
}
</script>

<template>
  <div class="win activity">
    <div class="wbar">
      <span>Token activity</span><span class="grow" />
      <a class="meta" href="https://chatgpt.com/u/neilzee" target="_blank" rel="noopener" title="Codex Profile · 2027-01-01">LIFETIME ↗</a>
    </div>
    <div class="body">
      <div class="row range">
        <span>{{ days[0].key }}</span><span>CODEX · 365D</span><b>{{ days[364].key }}</b>
      </div>
      <div
        class="heat" tabindex="0" role="slider" aria-label="Codex daily tokens" aria-valuemin="0" aria-valuemax="364" :aria-valuenow="selected" :aria-valuetext="`${current.key} ${current.total || 'No data'}`"
        @keydown.left.prevent="move(-7)" @keydown.right.prevent="move(7)" @keydown.up.prevent="move(-1)" @keydown.down.prevent="move(1)"
      >
        <i v-for="n in offset" :key="n" />
        <i
          v-for="(day, i) in days" :key="day.key" :class="{ active: selected === i, empty: !day.total }" :style="{ backgroundColor: day.total ? day.color : undefined }"
          :title="`${day.key} · ${day.total ? day.total.toLocaleString('en-US') : 'No data'}`" @pointerenter="selected = i" @click="selected = i"
        />
      </div>
      <div class="row legend">
        LESS <i v-for="band in bands" :key="band.min" :title="band.min ? `${format(band.min)}+ tokens` : 'No data'" :style="{ backgroundColor: band.color }" /> MORE
        <span>{{ month }} {{ current.key.slice(0, 4) }}</span>
      </div>
      <div class="row detail">
        <span>{{ current.key }} · {{ ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][current.date.getUTCDay()] }}</span>
        <b>{{ current.total ? `${format(current.total)} TOKENS` : 'NO DATA' }}</b>
      </div>
      <div class="row values">
        <span v-for="(name, i) in devices" :key="name">{{ name }} <b>{{ format(current.values[i]) }}</b></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.activity {
  min-width: 0;
  margin: 0;
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
}
.meta {
  color: var(--color-text-secondary);
  letter-spacing: 0;
}
.body {
  container-type: inline-size;
  padding: 12px 14px;
  height: 200px;
  font: 500 11px/18px var(--font-mono);
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.range,
.legend {
  font-size: 10px;
  color: var(--color-text-secondary);
}
.heat {
  --cell: min(8px, round(nearest, 1.51cqw, 1px));
  display: grid;
  grid-template: repeat(7, var(--cell)) / repeat(53, var(--cell));
  grid-auto-flow: column;
  justify-content: space-between;
  align-content: center;
  height: 68px;
  row-gap: min(2px, 0.38cqw);
  margin-top: 5px;
}
.heat i[title] {
  cursor: crosshair;
}
.empty {
  box-shadow: inset 0 0 0 1px rgb(54 48 35 / 16%);
}
html.dark .empty:not(.active) {
  box-shadow: inset 0 0 0 1px rgb(238 229 207 / 20%);
}
.empty.active {
  box-shadow: inset 0 0 0 1px #574a15;
}
.active {
  outline: 1px solid #f7da32;
  box-shadow: inset 0 0 0 1px #111;
  z-index: 1;
}
:global(html.away) .active {
  outline-color: var(--color-text-muted);
}
.legend {
  height: 32px;
  justify-content: start;
  gap: 3px;
}
.legend i {
  height: 8px;
  width: 7px;
  cursor: default;
}
.legend span {
  margin-left: auto;
}
.detail {
  border-top: 1px dashed var(--edge-k);
  padding-top: 9px;
  font-size: 12px;
}
.values {
  margin-top: 5px;
  color: var(--color-text-secondary);
}
b {
  color: var(--color-text);
}
</style>

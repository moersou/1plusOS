<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import snapshot from '~/data/token-usage.json'

const devices = ['GB', 'Surface', 'mini'] as const
const records: Partial<Record<typeof devices[number], { days: Record<string, number> }>> = snapshot.devices
const dayMs = 86400000
const localDay = (time: number) => Math.floor((time + 8 * 3600000) / dayMs)
const end = ref(localDay(Date.parse(snapshot.updatedAt)))
function refreshDay() {
  end.value = localDay(Date.now())
}
onMounted(refreshDay)
useIntervalFn(refreshDay, 30000)
const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
function format(n?: number) {
  return n == null
    ? '—'
    : compact.format(n)
}
const days = computed(() => Array.from({ length: 365 }, (_, i) => {
  const date = new Date((end.value - 364 + i) * dayMs)
  const key = date.toISOString().slice(0, 10)
  const values = devices.map(name => records[name]?.days[key])
  const total = values.reduce<number>((sum, n) => sum + (n ?? 0), 0)
  const level = [1, 1e6, 5e6, 10e6, 30e6].filter(limit => total >= limit).length
  return { key, values, total, level, date }
}))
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
      <a class="meta" href="https://chatgpt.com/u/neilzee" target="_blank" rel="noopener" title="Codex Profile · 2027-01-01">146.8M LIFETIME ↗</a>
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
          v-for="(day, i) in days" :key="day.key" :class="{ active: selected === i }" :style="{ '--level': day.level }"
          :title="`${day.key} · ${day.total ? day.total.toLocaleString('en-US') : 'No data'}`" @pointerenter="selected = i" @click="selected = i"
        />
      </div>
      <div class="row legend">
        LESS <i v-for="n in 6" :key="n" :style="{ '--level': n - 1 }" /> MORE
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
  display: grid;
  grid-template: repeat(7, 9px) / repeat(53, 1fr);
  grid-auto-flow: column;
  gap: 1px;
  margin-top: 5px;
}
i[style] {
  background: color-mix(in srgb, var(--color-text) calc(11% + var(--level) * 17%), transparent);
  cursor: crosshair;
}
.active {
  outline: 1px solid #f7da32;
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

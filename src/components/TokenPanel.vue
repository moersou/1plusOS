<script setup lang="ts">
import { computed, ref } from 'vue'
import snapshot from '~/data/token-usage.json'

import { devices as names, useTokenDays } from '~/logics/tokenDays'

interface Device { updatedAt: string, days: Record<string, number> }
interface Platform { date: string, totals: (number | null)[] }
const devices: Partial<Record<string, Device>> = snapshot.devices
const platform = snapshot.deepseek as Platform | null
const history = useTokenDays()
const icons = [
  'M2 3H18V14H2ZM10 14V17M6 17H14',
  'M3 4H17V14H3ZM1 16H19',
  'M2 6H18V15H2ZM14 12H16',
]
const period = ref(2)
const localTime = (iso: string) => new Date(Date.parse(iso) + 28800000).toISOString().slice(0, 16).replace('T', ' ')
const stamp = localTime(snapshot.updatedAt)
const readings = computed(() => {
  const days = history.value.slice(-[1, 7, 30][period.value])
  return names.map((_, i) => days.reduce<number | null>((sum, day) => {
    const value = day.values[i]
    return value == null
      ? sum
      : (sum ?? 0) + value
  }, null))
})
const codex = computed(() => readings.value.every(n => n === null)
  ? null
  : readings.value.reduce<number>((s, n) => s + (n ?? 0), 0))
const reporting = computed(() => readings.value.filter(n => n !== null).length)
const snapshotValue = computed(() => platform?.totals[period.value] ?? null)
// A platform snapshot contains rolling totals, so it cannot be shifted to another day.
const excluded = computed(() => snapshotValue.value !== null && platform?.date !== history.value.at(-1)?.key)
const deepseek = computed(() => excluded.value ? null : snapshotValue.value)
const summary = computed(() => {
  if (codex.value !== null && deepseek.value === null)
    return 'CODEX'
  if (codex.value === null && deepseek.value !== null)
    return 'DEEPSEEK'
  return 'TOTAL'
})
const total = computed(() => codex.value === null && deepseek.value === null
  ? null
  : (codex.value ?? 0) + (deepseek.value ?? 0))
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
function format(n: number | null) {
  return n === null
    ? '—'
    : compact.format(n)
}
function exact(n: number | null) {
  return n === null
    ? 'Pending'
    : `${n.toLocaleString('en-US')} tokens`
}
</script>

<template>
  <div class="win tokens">
    <div class="wbar">
      <span>Tokens</span><span class="grow" />
      <time class="meta" :datetime="snapshot.updatedAt">UPDATED · {{ stamp }} UTC+8</time>
    </div>
    <div class="token-body">
      <div class="summary">
        <div :title="exact(total)" aria-live="polite">
          <small>{{ summary }}</small> <strong>{{ format(total) }}</strong>
        </div>
        <div role="group" aria-label="Period ending today (UTC+8)">
          <button v-for="(label, i) in ['TODAY', '7D', '30D']" :key="label" type="button" :aria-pressed="period === i" @click="period = i">
            <span>{{ label }}</span>
          </button>
        </div>
      </div>
      <div v-for="(value, i) in [snapshotValue, codex]" :key="i" class="reading" :title="i || !platform ? exact(value) : `${exact(value)} · ${platform.date}`">
        <b>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <template v-if="i === 0">
              <path fill="currentColor" stroke="none" d="M1 6Q5 10 9 7T16 9Q18 8 17 4L20 5Q20 16 10 16Q3 16 1 6" />
              <path d="M9 5Q8 1 5 2M10 5Q11 2 13 3" />
              <circle cx="6" cy="10" r="1" stroke="none" fill="var(--color-bg, white)" />
            </template>
            <template v-else>
              <rect x="1" y="3" width="18" height="14" rx="2" fill="currentColor" />
              <path stroke="var(--color-bg, white)" d="M4 7L7 10L4 13M9 13H15" />
            </template>
          </svg>
          {{ i ? 'CODEX' : 'DEEPSEEK' }}
          <small v-if="i" title="Devices with data in this period">{{ reporting }}/{{ names.length }}</small>
        </b>
        <small v-if="!i && excluded" class="excluded" title="Snapshot excluded from this period">
          EXCL · {{ platform?.date }}
        </small>
        <small v-else-if="value === null">PENDING</small>
        <span v-else class="token-meter"><i :style="{ width: `${value / (total || 1) * 100}%` }" /></span>
        <strong>{{ format(value) }}</strong>
      </div>
      <div class="devices">
        <span v-for="(name, i) in names" :key="name" :title="devices[name] ? `${exact(readings[i])} · ${localTime(devices[name]!.updatedAt)} UTC+8` : 'Pending'">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path :d="icons[i]" /></svg>
          {{ name }} <b>{{ format(readings[i]) }}</b>
        </span>
      </div>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.tokens {
  min-width: 0;
  max-width: none;
  margin: 0;
  border: 1px solid var(--edge-k);
  box-shadow: var(--raise);
  container-type: inline-size;
}
.tokens .meta {
  letter-spacing: 0;
}
.token-body {
  position: relative;
  height: 200px;
  padding: 1px 14px 0;
  color: var(--color-text);
  font: 500 12px/18px var(--font-mono);
}
.summary,
.reading b,
.devices,
.devices span,
[role='group'] {
  display: flex;
  align-items: center;
}
.summary {
  justify-content: space-between;
  height: 44px;
}
.summary strong {
  font-size: 16px;
}
small {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--color-text-secondary);
}
button {
  height: 44px;
  min-width: 44px;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: 600 11px var(--font-mono);
}
button span {
  padding: 3px 5px;
}
button[aria-pressed='true'] span {
  background: #f7da32;
  color: #171612;
}
:global(html.away) button[aria-pressed='true'] span {
  background: #c6c2b9;
}
button:hover span {
  outline: 1px solid currentColor;
}
.reading {
  display: grid;
  grid-template-columns: 90px 1fr 62px;
  gap: 9px;
  height: 26px;
  align-items: center;
  font-size: 13px;
}
.reading b {
  gap: 6px;
}
.excluded {
  letter-spacing: 0;
  line-height: 12px;
}
.reading strong {
  text-align: right;
  font-size: 14px;
}
svg {
  width: 16px;
  height: 16px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linejoin: round;
}
.token-meter {
  height: 10px;
  background: color-mix(in srgb, currentColor 12%, transparent);
  mask: repeating-linear-gradient(90deg, black 0 6px, transparent 6px 8px);
}
.token-meter i {
  display: block;
  height: 100%;
  background: #e8c526;
}
.reading + .reading i {
  background: #20bbed;
}
.devices {
  position: relative;
  margin: 1px 0 0 4px;
  border-left: 1px solid var(--edge-lo);
  padding-left: 12px;
  height: 21px;
}
.devices::before {
  content: '';
  position: absolute;
  left: 0;
  width: 7px;
  border-top: 1px solid var(--edge-lo);
}
.devices span {
  flex: 1;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
}
.devices span + span {
  border-left: 1px solid var(--edge-lo);
}
.devices svg {
  width: 15px;
  color: var(--color-text-muted);
}
@container (max-width: 394px) {
  .devices {
    margin-left: 0;
    padding: 0;
    border: none;
  }
  .devices::before,
  .devices svg {
    display: none;
  }
  .devices span {
    font-size: 11px;
    gap: 3px;
  }
  .reading {
    grid-template-columns: 84px 1fr 54px;
    gap: 4px;
    font-size: 12px;
  }
  .tokens .meta {
    font-size: 10px;
  }
  .token-body {
    padding-inline: 10px;
  }
}
@container (max-width: 280px) {
  .summary small {
    display: none;
  }
  .devices span {
    font-size: 10px;
  }
  .tokens .wbar {
    gap: 2px;
  }
}
</style>

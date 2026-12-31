import { computed, onMounted, ref } from 'vue'
import snapshot from '~/data/token-usage.json'

export const devices = ['GB', 'Surface', 'mini'] as const
const records: Partial<Record<typeof devices[number], { days: Record<string, number> }>> = snapshot.devices
const dayMs = 86400000
const localDay = (time: number) => Math.floor((time + 8 * 3600000) / dayMs)

export function useTokenDays() {
  const end = ref(localDay(Date.parse(snapshot.updatedAt)))
  function refreshDay() {
    end.value = localDay(Date.now())
  }
  onMounted(refreshDay)
  useIntervalFn(refreshDay, 30000)
  return computed(() => Array.from({ length: 365 }, (_, i) => {
    const date = new Date((end.value - 364 + i) * dayMs)
    const key = date.toISOString().slice(0, 10)
    const values = devices.map(name => records[name]?.days[key])
    const total = values.reduce<number>((sum, n) => sum + (n ?? 0), 0)
    return { key, values, total, date }
  }))
}

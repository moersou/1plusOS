// The site's light runs on the sun over SJZ, wherever the visitor is: public astronomy, nothing about Neil.
// Every choice is a time in Beijing (live = now, Paper = 15:30, Screen = 22:00, At = a time picked on the dial); the
// look follows from the sun then: below -6° (civil twilight) the page is Screen. The desk takes the rest (angle,
// colour, golden hour) from `sky`. index.html runs the same formula before paint, so keep the two in step.
import { useLocalStorage } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'
import { beijingMidnight, DAY, jstOf, phaseOf, PINNED, sunAt, sunTimes } from './solar.js'

export { jstOf, phaseOf, PINNED, sunAt, sunTimes }
export type Phase = ReturnType<typeof phaseOf>
export type SkyMode = 'live' | 'paper' | 'screen' | 'at'
export interface Sky {
  at: Date
  /** the time in Beijing, HH:MM */
  jst: string
  elevation: number
  azimuth: number
  phase: Phase
  dark: boolean
  sunrise: string
  sunset: string
}

/** the instant a choice stands for: now, or the pinned or picked time on today's date in Beijing */
export function timeFor(mode: SkyMode, at: string, now: Date) {
  if (mode === 'live')
    return now
  const hm = mode === 'at'
    ? at
    : PINNED[mode]
  const [hh, mm] = hm.split(':').map(Number)
  return new Date(beijingMidnight(now) + ((hh || 0) * 60 + (mm || 0)) * 6e4)
}

export function replayOf(mode: SkyMode, jst: string) {
  return mode === 'live'
    ? ''
    : `REPLAY ${jst}`
}

/** the next sunrise or sunset over SJZ after `at`: which, at what time in Beijing, and how many minutes off */
export function nextTurn(at: Date) {
  const day = beijingMidnight(at)
  for (const d of [day, day + DAY]) {
    const t = sunTimes(new Date(d))
    for (const [kind, hm] of [
      ['SUNRISE', t.sunrise],
      ['SUNSET', t.sunset],
    ] as const) {
      const when = d + (+hm.slice(0, 2) * 60 + +hm.slice(3, 5)) * 6e4
      if (hm && when > +at) {
        return {
          kind,
          at: hm,
          min: Math.round((when - +at) / 6e4),
        }
      }
    }
  }
  return null
}

export function skyOf(at: Date): Sky {
  const { elevation, azimuth } = sunAt(at)
  const rising = sunAt(new Date(+at + 6e4)).elevation > elevation
  return {
    at,
    jst: jstOf(at),
    elevation,
    azimuth,
    phase: phaseOf(elevation, rising),
    dark: elevation < -6,
    ...sunTimes(at),
  }
}

/** the Jialing anchor of the map round the window (scripts/SJZ-map.ts's box): the overhead feed's id */
export const FEED = { lat: 29.5696, lon: 106.5582 }
/** 29.5696N 106.5582E */
export function coordOf(lat: number, lon: number, dp = 4) {
  return `${Math.abs(lat).toFixed(dp)}${lat < 0
    ? 'S'
    : 'N'} ${Math.abs(lon).toFixed(dp)}${lon < 0
    ? 'W'
    : 'E'}`
}

/**
 * The weather for SJZ (a WMO code, the cloud cover in %), as the map shows it: rain or snow over
 * the feed, and the HUD's word. Nothing known, nothing shown
 */
export function weatherOf(code: number | null | undefined, cloud?: number | null) {
  if (code == null)
    return { kind: '' as const, word: '' }
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86
  const rain = !snow && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95)
  const pct = cloud == null
    ? null
    : Math.round(Math.min(100, Math.max(0, cloud)))
  const word = code >= 95
    ? 'STORM'
    : snow
      ? 'SNOW'
      : code >= 51 && code <= 57
        ? 'DRIZZLE'
        : rain
          ? 'RAIN'
          : code === 45 || code === 48
            ? 'FOG'
            : pct != null
              ? pct < 10
                ? 'CLEAR'
                : `CLOUD ${pct}%`
              : [
                  'CLEAR',
                  'MAINLY CLEAR',
                  'PARTLY CLOUDY',
                  'OVERCAST',
                ][code] ?? ''
  return {
    kind: snow
      ? 'snow' as const
      : rain ? 'rain' as const : '' as const,
    word,
  }
}

/**
 * something real just happened on the page (the Machine's view came on, a sound played, the set powered up): a camera
 * on the map round the window goes live for a moment (SkyMap.vue)
 */
export const feed = shallowRef(0)
export function feedLive() {
  feed.value++
}

// ---- the state: one choice, kept in the browser ----
const KEY = 'poi-sky'
const browser = typeof window !== 'undefined'
// the old Paper/Screen switch, read once: light → Paper, dark → Screen, auto → live
if (browser && localStorage.getItem(KEY) == null) {
  const old = localStorage.getItem('vueuse-color-scheme')
  if (old) {
    localStorage.setItem(KEY, old === 'light'
      ? 'paper'
      : old === 'dark'
        ? 'screen'
        : 'live')
    localStorage.removeItem('vueuse-color-scheme')
  }
}
export const skyMode = useLocalStorage<SkyMode>(KEY, 'live')
export const skyAt = useLocalStorage(`${KEY}-at`, '12:00')
const now = shallowRef(new Date())
export const sky = computed<Sky>(() => skyOf(timeFor(skyMode.value, skyAt.value, now.value)))
/** the time in Beijing now, whatever the look: a clock never shows a pinned time */
export const clock = computed(() => jstOf(now.value))
/** a pinned or picked look is a replay of that time and says so: 'REPLAY 22:00'; live, '' */
export const replay = computed(() => replayOf(skyMode.value, sky.value.jst))
/** the three looks, as every picker names them; a picked time shows as its replay */
export const LOOKS = [
  ['live', 'LIVE'],
  ['paper', 'DAY'],
  ['screen', 'NIGHT'],
] as const
/** the sun on a dial's strip is being dragged: the desk follows it closely, and eases once it is let go */
export const skyHeld = ref(false)
/** a time on today's dial, in minutes after Beijing's midnight: the look follows it */
export function pickAt(minutes: number) {
  const v = Math.max(0, Math.min(1439, Math.round(minutes)))
  skyAt.value = `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
  skyMode.value = 'at'
}
/** a quarter of an hour on or back from the time shown, to whole quarters */
export function stepAt(dir: 1 | -1) {
  const [h, m] = sky.value.jst.split(':').map(Number)
  const cur = h * 60 + m
  pickAt(dir > 0
    ? Math.floor(cur / 15) * 15 + 15
    : Math.ceil(cur / 15) * 15 - 15)
}
/** live mode just crossed -6° with the page open: SkyDial says so */
export const crossing = ref<{ kind: 'SUNSET' | 'SUNRISE', at: string, key: number } | null>(null)

let fade = false
let last = Date.now()
function tick() {
  if (document.visibilityState !== 'visible')
    return
  const was = sky.value.dark
  const open = Date.now() - last < 150e3
  last = Date.now()
  now.value = new Date()
  const is = sky.value
  if (skyMode.value === 'live' && was !== is.dark && open) {
    fade = true
    crossing.value = {
      kind: is.dark ? 'SUNSET' : 'SUNRISE',
      at: is.dark ? is.sunset : is.sunrise,
      key: Date.now(),
    }
  }
}

// one crossfade of the page colours (SkyDial's view-transition rules) when live mode crosses; else at once
function paint(dark: boolean) {
  const el = document.documentElement
  const soft = fade
  fade = false
  if (el.classList.contains('dark') === dark)
    return
  const vt = (document as any).startViewTransition
  if (!soft || !vt || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.classList.toggle('dark', dark)
    return
  }
  el.classList.add('sky-x')
  vt.call(document, () => el.classList.toggle('dark', dark)).finished.finally(() => el.classList.remove('sky-x'))
}

if (browser) {
  // on the minute, while the tab is in front
  setTimeout(() => {
    tick()
    setInterval(tick, 6e4)
  }, 6e4 - Date.now() % 6e4)
  document.addEventListener('visibilitychange', tick)
  watch(() => sky.value.dark, paint, { immediate: true })
}

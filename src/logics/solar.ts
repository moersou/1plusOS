export const SJZ = { lat: 38.0428, lon: 114.5149 }
const OFFSET = 8 * 3600e3
export const DAY = 864e5
const R = Math.PI / 180
/** the looks' fixed times */
export const PINNED = { paper: '15:30', screen: '22:00' } as const
/** sunrise and sunset: the sun's upper edge on the horizon, refraction included */
const RISE = -0.833

/** NOAA's general solar position (fractional year): elevation and azimuth (from north, clockwise), in degrees */
export function sunAt(date: Date, { lat, lon } = SJZ) {
  const t = +date
  const y = new Date(t).getUTCFullYear()
  const doy = Math.floor((t - Date.UTC(y, 0, 1)) / DAY)
  const h = (t % DAY) / 3600e3
  const g = 2 * Math.PI / ((y % 4
    ? 365
    : 366)) * (doy + (h - 12) / 24)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g)
    + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const ha = ((h * 60 + eq + 4 * lon) / 4 - 180) * R
  const la = lat * R
  const cz = Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(ha)
  const zen = Math.acos(Math.max(-1, Math.min(1, cz)))
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(decl) * Math.cos(la)) / R + 180
  return { elevation: 90 - zen / R, azimuth: (az + 360) % 360 }
}

export function phaseOf(elevation: number, rising: boolean): 'night' | 'dawn' | 'day' | 'golden' | 'dusk' {
  if (elevation < -6)
    return 'night'
  if (elevation < 0)
    return rising ? 'dawn' : 'dusk'
  if (elevation < 6 && !rising)
    return 'golden'
  return 'day'
}

/** HH:MM in Beijing */
export function jstOf(date: Date) {
  return new Date(+date + OFFSET).toISOString().slice(11, 16)
}
/** Beijing's midnight on the day of `date`, as an instant */
export function beijingMidnight(date: Date) {
  return Math.floor((+date + OFFSET) / DAY) * DAY - OFFSET
}

/** sunrise and sunset over SJZ on the day it is in Beijing at `date`, as HH:MM CST */
export function sunTimes(date: Date) {
  const day = beijingMidnight(date)
  const e = (t: number) => sunAt(new Date(t)).elevation - RISE
  const out = { sunrise: '', sunset: '' }
  const step = 15 * 6e4
  for (let t = day; t < day + DAY; t += step) {
    const a = e(t)
    const b = e(t + step)
    if ((a < 0) === (b < 0))
      continue
    let lo = t
    let hi = t + step
    while (hi - lo > 1000) {
      const m = (lo + hi) / 2
      if ((e(m) < 0) === (a < 0))
        lo = m
      else hi = m
    }
    // round to the nearest minute, as almanacs do
    out[a < 0
      ? 'sunrise'
      : 'sunset'] = jstOf(new Date(Math.round(lo / 6e4) * 6e4))
  }
  return out
}

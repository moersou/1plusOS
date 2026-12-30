import { Lunar } from 'lunar-typescript'
import { DAY, jstOf, SJZ, sunTimes } from '../../src/logics/solar.js'

export const forecast = `https://api.open-meteo.com/v1/forecast?latitude=${SJZ.lat}&longitude=${SJZ.lon}&current=temperature_2m,weather_code,cloud_cover&timezone=Asia%2FShanghai`

const law = 'https://www.gov.cn/zhengce/zhengceku/202411/content_6986381.htm'
const calendar = new Map<number, ReturnType<typeof yearDays>>()

// Statutory festival dates, excluding the annual weekend swaps.
function yearDays(year: number) {
  const spring = Lunar.fromYmd(year, 1, 1)
  const dates: [string, string, string, number][] = [
    [
      `${year}-01-01`,
      'New Year\'s Day',
      '元旦',
      1,
    ],
    [
      spring.getSolar().next(-1).toYmd(),
      'Spring Festival',
      '春节',
      4,
    ],
    [
      spring.getJieQiTable()['清明'].toYmd(),
      'Qingming Festival',
      '清明节',
      1,
    ],
    [
      `${year}-05-01`,
      'Labour Day',
      '劳动节',
      2,
    ],
    [
      Lunar.fromYmd(year, 5, 5).getSolar().toYmd(),
      'Dragon Boat Festival',
      '端午节',
      1,
    ],
    [
      Lunar.fromYmd(year, 8, 15).getSolar().toYmd(),
      'Mid-Autumn Festival',
      '中秋节',
      1,
    ],
    [
      `${year}-10-01`,
      'National Day',
      '国庆节',
      3,
    ],
  ]
  return dates.map(([from, en, zh, length]) => ({
    from,
    en,
    zh,
    url: law,
    end: new Date(Date.parse(from) + (length - 1) * DAY).toISOString().slice(0, 10),
  })).sort((a, b) => a.from.localeCompare(b.from))
}

export function holidays(date: Date) {
  const today = new Date(+date + 8 * 3600e3).toISOString().slice(0, 10)
  const year = Number(today.slice(0, 4))
  const days = [year, year + 1].flatMap((y) => {
    if (!calendar.has(y))
      calendar.set(y, yearDays(y))
    return calendar.get(y)!
  })
  return {
    today: days.filter(d => d.from <= today && today <= d.end).map(({ en, zh, url }) => ({ en, zh, url })),
    next: days.filter(d => d.from > today).slice(0, 2).map(({ from, en, zh, url }) => ({ from, en, zh, url })),
  }
}

function condition(code: number | null) {
  if (code == null)
    return null
  if (code >= 95)
    return 'storm'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return 'snow'
  if (code >= 51)
    return 'rain'
  if (code === 45 || code === 48)
    return 'fog'
  return code <= 1
    ? 'clear'
    : 'cloudy'
}

export function localWeather(date: Date, temp: number | null, code: number | null, cloud: number | null) {
  const { sunrise, sunset } = sunTimes(date)
  const time = jstOf(date)
  const day = time >= sunrise && time < sunset
  const rise = time >= sunset
    ? sunTimes(new Date(+date + DAY)).sunrise
    : sunrise
  const next = day
    ? `SUNSET ${sunset}`
    : `SUNRISE ${rise}`
  return {
    temp,
    code,
    cloud,
    kind: condition(code),
    day,
    sunrise,
    sunset,
    next,
  }
}

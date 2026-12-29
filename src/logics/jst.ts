// Neil's clock: every date the site prints is Beijing's, whatever the reader's or the build machine's time zone.
// Pure, so the tests can run it (machine.ts needs a browser)

/** The instant as Beijing's wall clock, ISO with its offset: slice(0, 10) is the date there, new Date() the same instant */
export function jst(dt: string | number | Date) {
  return new Date(+new Date(dt) + 8 * 3600e3).toISOString().replace('Z', '+08:00')
}

/** Its day in Beijing, YYYY-MM-DD; the site's day turns over at midnight there */
export function jstDay(d: string | number | Date = new Date()) {
  return jst(d).slice(0, 10)
}

import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { describe, it } from 'node:test'
import { jst, jstDay } from '../jst.js'

// a reader in New York: the site still prints Beijing's dates
process.env.TZ = 'America/New_York'

describe('jst', () => {
  it('runs here in New York', () => {
    assert.equal(new Date('2026-06-06T12:00:00Z').getTimezoneOffset(), 240)
  })
  it('prints a post written late in China on its day in Beijing, the same everywhere', () => {
    const fm = '2026-06-06T23:59:59.000+0800'
    assert.equal(jstDay(fm), '2026-06-06')
    assert.equal(jst(fm).slice(0, 10), jstDay(fm))
    assert.equal(jstDay(new Date(fm)), '2026-06-06')
    assert.equal(jstDay('2026-06-07T00:00:00+0800'), '2026-06-07')
  })
  it('keeps the instant, so sorting and gaps are unchanged', () => {
    for (const t of ['2026-06-06T23:59:59.000+0800', '2019-01-01T00:00:00Z', '2025-12-31T15:00:00Z'])
      assert.equal(+new Date(jst(t)), +new Date(t))
  })
  it('turns the day over at midnight in Beijing', () => {
    assert.equal(jstDay('2025-12-31T15:59:59Z'), '2025-12-31')
    assert.equal(jstDay('2025-12-31T16:00:00Z'), '2026-01-01')
    assert.equal(jst('2025-12-31T16:00:00Z'), '2026-01-01T00:00:00.000+08:00')
  })
})

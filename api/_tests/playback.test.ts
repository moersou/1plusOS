import assert from 'node:assert/strict'
// eslint-disable-next-line test/no-import-node-test
import { after, it, mock } from 'node:test'
import { GET, POST } from '../playback.js'

const original = { ...process.env }
const token = 'x'.repeat(32)
process.env.MUSIC_PUSH_TOKEN = token
delete process.env.UPSTASH_REDIS_REST_TOKEN
delete process.env.UPSTASH_REDIS_REST_URL
delete process.env.NETLIFY
delete process.env.VERCEL
process.env.NODE_ENV = 'test'
after(() => {
  process.env = original
  mock.restoreAll()
})

async function push(source: string, state: string, key = token) {
  const response = await POST(new Request('https://example.com/api/playback', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}` },
    body: JSON.stringify({
      source,
      state,
      title: '晴天',
      artist: '周杰伦',
      position: 5000,
      duration: 30000,
      private: 'secret',
    }),
  }))
  return response.status
}
async function read() {
  return (await GET()).json()
}

it('requires the server token and accepts only web player reports with known states', async () => {
  assert.equal(await push('web', 'playing', 'wrong'), 401)
  assert.equal(await push('other', 'playing'), 400)
  assert.equal(await push('web', 'other'), 400)
  assert.equal(await read(), null)
})

it('advances playing tracks, freezes pauses, clears stopped tracks and expires stale reports', async () => {
  let time = 100000
  mock.method(Date, 'now', () => time)
  assert.equal(await push('web', 'playing'), 204)
  time += 2000
  assert.deepEqual(await read(), {
    title: '晴天',
    artist: '周杰伦',
    position: 7000,
    duration: 30000,
    state: 'playing',
    at: 100000,
    remaining: 73000,
  })
  assert.equal(await push('web', 'paused'), 204)
  time += 3000
  assert.equal((await read()).position, 5000)
  assert.equal((await read()).state, 'paused')
  assert.equal(await push('web', 'stopped'), 204)
  assert.equal(await read(), null)
  await push('web', 'playing')
  time += 26000
  assert.equal((await read()).position, 30000)
  time += 50000
  assert.equal(await read(), null)
  mock.restoreAll()
})

it('accepts copied REST configuration and never echoes upstream secrets on failures', async () => {
  process.env.UPSTASH_REDIS_REST_URL = 'UPSTASH_REDIS_REST_URL="https://example.upstash.io"'
  assert.equal((await GET()).headers.get('x-playback-error'), 'missing-token')
  process.env.UPSTASH_REDIS_REST_TOKEN = '"test-secret"'
  mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://example.upstash.io')
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer test-secret')
    return new Response('test-secret', { status: 401 })
  })
  const response = await GET()
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('x-playback-error'), 'authentication')
  assert.equal(await response.text(), '')
})

import assert from 'node:assert/strict'
import { createClient, threadUrl } from '../../src/logics/remark42.js'

// Run explicitly against the disposable local backend only. No browser cookies are used.
const host = 'http://localhost:4383'
const origin = 'http://localhost:3333'
const url = threadUrl('/posts/local-remark42-check/')
const cookies = new Map<string, string>()
function client() {
  return createClient({
    host,
    async fetch(input, init) {
      assert.ok(String(input).startsWith(`${host}/`))
      const headers = new Headers(init?.headers)
      headers.set('Origin', origin)
      headers.set('Cookie', [...cookies].map(([k, v]) => `${k}=${v}`).join('; '))
      const response = await fetch(input, { ...init, redirect: 'error', headers })
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin)
      assert.equal(response.headers.get('Access-Control-Allow-Credentials'), 'true')
      for (const line of response.headers.getSetCookie()) {
        const pair = line.split(';')[0]!
        cookies.set(pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1))
      }
      return response
    },
  })
}

for (const [method, source, status] of [
  ['GET', 'https://example.org', 403],
  ['GET', '', 403],
  ['POST', origin, 405],
  ['GET', origin, 200],
] as const) {
  const res = await fetch(`${host}/xsrf`, {
    method,
    headers: { Origin: source, Cookie: 'JWT=private; XSRF-TOKEN=sample; other=private' },
  })
  assert.equal(res.status, status)
  assert.match(res.headers.get('Cache-Control') ?? '', /no-store/)
  const body = await res.text()
  if (status === 200)
    assert.equal(body, 'sample')
  else
    assert.doesNotMatch(body, /sample|private/)
}
assert.equal(await (await fetch(`${host}/xsrf`, {
  headers: { Origin: origin },
})).text(), '')
console.log('PASS token isolation and cache policy')
const reader = client()
await reader.anonymousLogin('LocalCheck')
assert.ok((await reader.user())?.id)
const post = await reader.post({ text: `Local integration check ${Date.now()}`, url })
// Space writes to respect Remark42's posting limit.
await new Promise(resolve => setTimeout(resolve, 6000))
const reply = await reader.post({ text: 'Local reply check', url, pid: post.id })
const fresh = client()
assert.ok((await fresh.user())?.id)
const tree = await fresh.find(url)
assert.ok(tree.comments.some(n => n.comment.id === post.id && n.replies?.some(r => r.comment.id === reply.id)))
assert.ok((await fresh.count(url)).count >= 2)
await fresh.logout()
assert.equal(await client().user(), null)
console.log('PASS sign-in, post, reply, fresh session lookup, count and logout')

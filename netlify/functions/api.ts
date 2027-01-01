// Netlify does not run Vercel's api/ functions. This one function keeps the site's own API routes alive on Netlify.
// The paths are listed explicitly so a missing route is a normal 404 rather than a silent catch-all.
import * as ask from '../../api/ask.js'
import * as comments from '../../api/daily/comments.js'
import * as feed from '../../api/daily/feed.js'
import * as daily from '../../api/daily/index.js'
import media from '../../api/daily/media.js'
import * as replyMedia from '../../api/daily/reply-media.js'
import * as now from '../../api/now.js'
import * as playback from '../../api/playback.js'

type Handler = (request: Request) => Promise<Response>

const routes: Record<string, Partial<Record<string, Handler>>> = {
  '/api/ask': { POST: ask.POST },
  '/api/playback': { GET: playback.GET, POST: playback.POST },
  '/api/now': { GET: now.GET },
  '/api/daily': { GET: daily.GET },
  '/api/daily/feed': { GET: feed.GET },
  '/api/daily/comments': { GET: comments.GET },
  '/api/daily/media': { GET: media },
  '/api/daily/reply-media': { GET: replyMedia.GET },
  '/daily/feed.xml': { GET: feed.GET },
}

export default async function handler(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/'
  const route = routes[path]
  if (!route)
    return Response.json({ error: 'Not found' }, { status: 404 })
  const run = route[request.method.toUpperCase()]
  if (!run) {
    return new Response('Method not allowed', {
      status: 405,
      headers: {
        allow: Object.keys(route).join(', '),
      },
    })
  }
  return run(request)
}

export const config = {
  path: [
    '/api/ask',
    '/api/now',
    '/api/playback',
    '/api/daily',
    '/api/daily/feed',
    '/api/daily/comments',
    '/api/daily/media',
    '/api/daily/reply-media',
    '/daily/feed.xml',
  ],
}

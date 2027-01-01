import process from 'node:process'

// A public chart until the owner supplies a shared Apple Music playlist.
const chart = 'https://music.apple.com/cn/playlist/chart/pl.134996c706dd4dddaea911a68b10241a'

function label(value: unknown) {
  return typeof value === 'string'
    ? value.trim().slice(0, 160)
    : ''
}

export function parsePlaylist(html: string, url: string) {
  const raw = html.match(/<script\s[^>]*application\/ld\+json[^>]*>([^<]+)<\/script>/i)?.[1]
  if (!raw)
    return null
  const data = JSON.parse(raw)
  if (data?.['@type'] !== 'MusicPlaylist' || !Array.isArray(data.track))
    return null
  const tracks = data.track.slice(0, 12).flatMap((item: Record<string, unknown> | null) => {
    const title = label(item?.name)
    const href = item?.url
    if (!title || typeof href !== 'string' || !/^https:\/\/music\.apple\.com\/[a-z]{2}\/song\/[^/?#]+\/\d+$/.test(href))
      return []
    const image = (item?.audio as { thumbnailUrl?: unknown })?.thumbnailUrl
    const cover = typeof image === 'string' && /^https:\/\/is\d+-ssl\.mzstatic\.com\/image\/thumb\//.test(image)
      ? image.replace(/\/\d+x\d+bb\.jpg$/, '/160x160bb.jpg')
      : null
    return [
      { title, href, cover },
    ]
  })
  return tracks.length
    ? {
        name: label(data.name),
        url,
        total: Number.isSafeInteger(data.numTracks) && data.numTracks >= data.track.length
          ? data.numTracks
          : data.track.length,
        tracks,
      }
    : null
}

type Playlist = NonNullable<ReturnType<typeof parsePlaylist>>
let saved: { playlist: Playlist, expires: number } | undefined

export async function applePlaylist() {
  try {
    const link = new URL(process.env.APPLE_MUSIC_PLAYLIST_URL || chart)
    if (link.origin !== 'https://music.apple.com' || link.username || link.password || !/^\/[a-z]{2}\/playlist\/(?:[^/]+\/)?pl\.[\w-]+\/?$/.test(link.pathname))
      return null
    const url = link.origin + link.pathname
    const cached = saved?.playlist.url === url
      ? saved
      : undefined
    if (cached && cached.expires > Date.now())
      return cached.playlist
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    })
    const playlist = response.ok
      ? parsePlaylist(await response.text(), url)
      : null
    if (playlist)
      saved = { playlist, expires: Date.now() + 900_000 }
    return playlist
  }
  catch {
    return null
  }
}

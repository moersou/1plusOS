import type { Box } from '../src/logics/boxes'
import detections from './boxes.json'
import sizes from './sizes.json'

export interface PhotoMate {
  text?: string
  lang?: string
  boxes?: Box[]
}

export interface Photo extends PhotoMate {
  name: string
  url: string
  width?: number
  height?: number
}

const metaInfo = Object.entries(
  import.meta.glob<PhotoMate>(['./**/*.json', '!./sizes.json', '!./boxes.json'], {
    eager: true,
    import: 'default',
  }),
).map(([name, data]) => {
  name = name.replace(/\.\w+$/, '').replace(/^\.\//, '')
  return {
    name,
    data,
  }
})

const photos = Object.entries(
  import.meta.glob<string>('./**/*.{jpg,png,JPG,PNG,webp,WEBP,avif,AVIF}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
)
  .map(([name, url]): Photo => {
    name = name.replace(/\.\w+$/, '').replace(/^\.\//, '')
    const size = (sizes as Record<string, number[]>)[name]
    return {
      boxes: (detections as Record<string, Box[]>)[name],
      width: size?.[0],
      height: size?.[1],
      ...metaInfo.find(info => info.name === name)?.data,
      name,
      url,
    }
  })
  .sort((a, b) => b.name.localeCompare(a.name))

export default photos

// What api/ask.ts knows: every record, numbered as the CRT numbers them (machineRecords in src/logics/machine.ts, oldest
// R-001), with the topics the knobs use, and the public facts. Runs in the build; never anything about the current work
import fg from 'fast-glob'
import fs from 'fs-extra'
import matter from 'gray-matter'
import { topicsOf } from '../src/logics/crt-intent'
import { jst } from '../src/logics/jst'
import { MANIFEST, manifest } from './machine-manifest'

const OUT = 'api/_data/records.json'

// public facts about the site and its admin. No job, no employer, no years a work history could hang on
const ABOUT = [
  'Handle Neil. The site is 1plus.me.',
  'Location: Chongqing. Timezone: Asia/Shanghai (Beijing time).',
  'The blog is mostly in Chinese.',
  'The site runs on Vue and Vite on Vercel.',
  'Elsewhere: github.com/moersou, helloneilzee@gmail.com.',
  'Sections: /posts /notes /talks /daily /media /photos /friends /chat /house.',
]

async function run() {
  const files = await fg(['pages/posts/**/*.md', 'pages/zh/**/*.md', 'pages/notes/**/*.md'])
  const list = files.flatMap((file) => {
    const fm = matter(fs.readFileSync(file, 'utf-8')).data as Record<string, any>
    if (!fm.date || fm.draft || fm.redirect)
      return []
    const path = `/${file.replace(/^pages\//, '').replace(/\.md$/, '').replace(/(?:^|\/)index$/, '')}`
    return [
      {
        no: 0,
        date: jst(fm.date).slice(0, 10),
        at: +new Date(fm.date),
        path,
        title: String(fm.title || '').trim(),
        description: String(fm.description || '').trim().slice(0, 140),
        topics: [] as string[],
      },
    ]
  }).sort((a, b) => b.at - a.at)
  list.forEach((r, i) => {
    r.no = list.length - i
    r.topics = topicsOf(r)
  })
  const records = list.map(({ at, description, ...r }) => description
    ? { ...r, description }
    : r)
  await fs.outputFile(OUT, `${JSON.stringify({ about: ABOUT, records }, null, 1)}\n`)
  await fs.outputFile(MANIFEST, `${JSON.stringify(manifest(records), null, 1)}\n`)
  console.log(`records: ${records.length} → ${OUT}, ${MANIFEST}`)
}

run()

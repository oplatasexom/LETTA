import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import subsetFont from 'subset-font'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC_DIR = join(root, 'design', 'fonts')
const OUT_DIR = join(root, 'public', 'fonts')

const FACES = [
  { file: 'MyriadPro-Regular.otf', weight: 400 },
  { file: 'MyriadPro-Semibold.otf', weight: 600 },
  { file: 'MyriadPro-Bold.otf', weight: 700 },
]

function range(from, to) {
  let out = ''
  for (let c = from; c <= to; c++) out += String.fromCodePoint(c)
  return out
}

const CHARSET = [
  range(0x20, 0x7E),
  range(0x0400, 0x045F),
  ' «»×–—‘’“”„…№₽→©‑',
].join('')

async function main() {
  await mkdir(OUT_DIR, { recursive: true })

  const rows = []
  for (const face of FACES) {
    const srcPath = join(SRC_DIR, face.file)
    let src
    try {
      src = await readFile(srcPath)
    } catch {
      console.error(`\n  Не найден исходник: ${srcPath}`)
      console.error('  Положите OTF-файлы Myriad Pro в design/fonts/ и запустите снова.\n')
      process.exitCode = 1
      return
    }

    const subset = await subsetFont(src, CHARSET, { targetFormat: 'woff2' })
    const outName = `myriadpro-${face.weight}.woff2`
    await writeFile(join(OUT_DIR, outName), subset)

    rows.push({
      'Начертание': face.file,
      'Вес': face.weight,
      'Исходник, КБ': Math.round(src.length / 1024),
      'WOFF2, КБ': Math.round(subset.length / 1024),
      'Файл': `public/fonts/${outName}`,
    })
  }

  console.table(rows)
  console.log(`Итого: ${rows.reduce((s, r) => s + r['WOFF2, КБ'], 0)} КБ на ${rows.length} начертания.`)
}

await main()

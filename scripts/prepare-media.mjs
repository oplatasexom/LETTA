import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC_DIR = join(root, 'design', 'source-photos')
const OUT_DIR = join(root, 'public', 'images', 'interiors')
const LQIP_FILE = join(root, 'app', 'assets', 'data', 'lqip.json')
const MAX_SIDE = 2000
const JPEG_QUALITY = 82
const LQIP_WIDTH = 24
const OG_SOURCE_SLUG = 'home-office-desk'

async function main() {
  await mkdir(OUT_DIR, { recursive: true })
  await mkdir(dirname(LQIP_FILE), { recursive: true })

  let files
  try {
    files = (await readdir(SRC_DIR)).filter(f => /\.(jpe?g|png|webp)$/i.test(f))
  } catch {
    console.error(`\n  Нет папки ${SRC_DIR}. Положите туда оригиналы фотографий.\n`)
    process.exitCode = 1
    return
  }

  if (files.length === 0) {
    console.error(`\n  В ${SRC_DIR} не найдено изображений.\n`)
    process.exitCode = 1
    return
  }

  const lqip = {}
  const rows = []

  for (const file of files.sort()) {
    const slug = basename(file, extname(file))
    const src = await readFile(join(SRC_DIR, file))
    const meta = await sharp(src).metadata()
    const pipeline = sharp(src)
      .rotate()
      .resize({
        width: MAX_SIDE,
        height: MAX_SIDE,
        fit: 'inside',
        withoutEnlargement: true,
      })

    const out = await pipeline
      .jpeg({ quality: JPEG_QUALITY, progressive: true, mozjpeg: true })
      .toBuffer({ resolveWithObject: true })

    await writeFile(join(OUT_DIR, `${slug}.jpg`), out.data)

    const preview = await sharp(src)
      .resize({ width: LQIP_WIDTH })
      .blur(1.2)
      .jpeg({ quality: 40 })
      .toBuffer()

    lqip[slug] = `data:image/jpeg;base64,${preview.toString('base64')}`

    rows.push({
      'Файл': file,
      'Было': `${meta.width}×${meta.height}`,
      'Стало': `${out.info.width}×${out.info.height}`,
      'МБ было': +(src.length / 1024 / 1024).toFixed(1),
      'КБ стало': Math.round(out.data.length / 1024),
      'LQIP, Б': lqip[slug].length,
    })
  }

  await writeFile(LQIP_FILE, `${JSON.stringify(lqip, null, 2)}\n`)

  const ogSource = join(SRC_DIR, files.find(f => f.startsWith(OG_SOURCE_SLUG)) ?? files[0])
  await mkdir(join(root, 'public', 'og'), { recursive: true })
  const og = await sharp(await readFile(ogSource))
    .resize(1200, 630, { fit: 'cover', position: 'centre' })
    .jpeg({ quality: 82, progressive: true, mozjpeg: true })
    .toBuffer()
  await writeFile(join(root, 'public', 'og', 'default.jpg'), og)
  console.log(`Обложка public/og/default.jpg — 1200×630, ${Math.round(og.length / 1024)} КБ.`)

  console.table(rows)
  const before = rows.reduce((s, r) => s + r['МБ было'] * 1024, 0)
  const after = rows.reduce((s, r) => s + r['КБ стало'], 0)
  console.log(`Суммарно: ${Math.round(before / 1024)} МБ → ${Math.round(after / 1024 * 10) / 10} МБ (в ${Math.round(before / after)} раз меньше).`)
  console.log(`LQIP записан в app/assets/data/lqip.json (${Object.keys(lqip).length} шт).`)
}

await main()

import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const MAX_SIDE = 1600
const QUALITY = 82

async function orderFromSpec(page) {
  try {
    const nodes = JSON.parse(await readFile(join(root, 'design', 'spec', `${page}.json`), 'utf8'))
    const seen = []
    for (const node of nodes) {
      const ref = node.fill?.match(/image\([^|]*\|([0-9a-f]{40})\)/)?.[1]
      if (ref && !seen.includes(ref)) seen.push(ref)
    }
    return seen
  } catch {
    return []
  }
}

async function preparePage(page) {
  const sourceDir = join(root, 'design', 'raw', 'images', page)

  let files
  try {
    files = (await readdir(sourceDir)).filter(name => name.endsWith('.png'))
  } catch {
    console.warn(`  Нет ${sourceDir} — пропускаю.`)
    return
  }

  const order = await orderFromSpec(page)
  const refs = files.map(name => name.replace(/\.png$/, ''))
  refs.sort((a, b) => {
    const ia = order.indexOf(a)
    const ib = order.indexOf(b)
    return (ia === -1 ? 1e6 : ia) - (ib === -1 ? 1e6 : ib)
  })

  const outDir = join(root, 'public', 'images', page)
  await mkdir(outDir, { recursive: true })

  const media = {}
  let bytes = 0

  for (const [index, ref] of refs.entries()) {
    const name = `${page}-${index + 1}.jpg`
    const out = await sharp(join(sourceDir, `${ref}.png`))
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: QUALITY, progressive: true, mozjpeg: true })
      .toBuffer({ resolveWithObject: true })

    await writeFile(join(outDir, name), out.data)
    bytes += out.data.length
    media[ref] = { src: `/images/${page}/${name}`, width: out.info.width, height: out.info.height }
  }

  await writeFile(
    join(root, 'design', 'spec', `${page}.media.json`),
    `${JSON.stringify(media, null, 2)}\n`,
  )

  console.log(`  ${page.padEnd(16)} ${String(refs.length).padStart(2)} шт, ${Math.round(bytes / 1024 / 1024 * 10) / 10} МБ → public/images/${page}/`)
}

const requested = process.argv.slice(2)
const pages = requested.length
  ? requested
  : (await readdir(join(root, 'design', 'raw', 'images'), { withFileTypes: true }))
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)

for (const page of pages) await preparePage(page)

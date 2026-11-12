import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const MAX_SIDE = 1200
const QUALITY = 82

const SPECS = ['catalog', 'catalog-tables', 'catalog-mobile']
const PRICE = /^[\d\s]+₽$/

function extractCards(tree) {
  const lines = tree.split('\n')
  const cards = []

  for (let i = 0; i < lines.length; i++) {
    const ref = lines[i].match(/image\(FILL\|([0-9a-f]{40})\)/)?.[1]
    if (!ref) continue

    const texts = []
    for (let j = i + 1; j < Math.min(i + 8, lines.length) && texts.length < 2; j++) {
      const text = lines[j].match(/"([^"]*)"\s*$/)?.[1]
      if (text !== undefined) texts.push(text.trim())
    }

    const [name, price] = texts
    if (!name || !price || !PRICE.test(price)) continue

    cards.push({
      ref,
      name: name.replace(/\s+/g, ' ').trim(),
      price: Number(price.replace(/\D/g, '')) * 100,
    })
  }

  return cards
}

const TRANSLIT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i',
  й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
  у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '',
  э: 'e', ю: 'yu', я: 'ya',
}

function slugify(name) {
  return name.toLowerCase()
    .replace(/[а-яё]/g, ch => TRANSLIT[ch] ?? '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/* ------------------------------------------------------------------ */

async function main() {
  const cards = []
  for (const name of SPECS) {
    let tree
    try {
      tree = await readFile(join(root, 'design', 'spec', `${name}.txt`), 'utf8')
    } catch {
      console.warn(`  Нет design/spec/${name}.txt — пропускаю.`)
      continue
    }
    const found = extractCards(tree)
    console.log(`  ${name}.txt → ${found.length} карточек`)
    cards.push(...found)
  }

  if (!cards.length) {
    console.error('\n  Карточек не найдено. Сначала выгрузите спеку:')
    console.error('  pnpm figma:pull --node 156:1237 --name catalog --images\n')
    process.exitCode = 1
    return
  }

  const byRef = new Map()
  for (const card of cards) {
    const seen = byRef.get(card.ref)
    if (!seen) byRef.set(card.ref, { ...card })
    else if (card.name.length > seen.name.length) seen.name = card.name
  }

  const outDir = join(root, 'public', 'images', 'products')
  await mkdir(outDir, { recursive: true })

  const used = new Map()
  const products = []

  for (const card of byRef.values()) {
    const base = slugify(card.name)
    const seen = (used.get(base) ?? 0) + 1
    used.set(base, seen)
    const slug = seen === 1 ? base : `${base}-${seen}`

    const source = join(root, 'design', 'raw', 'images', 'catalog', `${card.ref}.png`)
    let out
    try {
      out = await sharp(source)
        .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: QUALITY, progressive: true, mozjpeg: true })
        .toBuffer({ resolveWithObject: true })
    } catch {
      console.warn(`  Нет картинки ${card.ref.slice(0, 10)} — товар «${card.name}» пропущен.`)
      continue
    }

    await writeFile(join(outDir, `${slug}.jpg`), out.data)

    products.push({
      slug,
      name: card.name,
      price: card.price,
      image: {
        src: `/images/products/${slug}.jpg`,
        width: out.info.width,
        height: out.info.height,
      },
      bytes: out.data.length,
    })
  }

  const specFile = join(root, 'design', 'spec', 'catalog-products.json')
  const facts = products.map(p => ({ slug: p.slug, name: p.name, price: p.price, image: p.image }))
  await writeFile(specFile, `${JSON.stringify(facts, null, 2)}\n`)

  const total = products.reduce((sum, p) => sum + p.bytes, 0)
  console.log(`\n  Товаров: ${products.length}, суммарно ${Math.round(total / 1024 / 1024 * 10) / 10} МБ`)
  console.log(`  → public/images/products/*.jpg`)
  console.log(`  → design/spec/catalog-products.json\n`)
}

await main()

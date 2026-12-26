import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { coverSource, parseSnapshot } from '../server/catalog/schema.ts'

const target = fileURLToPath(new URL('../server/catalog/snapshot.json', import.meta.url))

export async function checkCatalog(input) {
  const data = parseSnapshot(input)
  const errors = []
  for (const row of data.products) {
    for (const photo of [{ ...row.image, src: coverSource(row) }, ...row.gallery ?? []]) {
      try {
        const image = await sharp(fileURLToPath(new URL('../public' + photo.src, import.meta.url))).metadata()
        if (image.width !== photo.width || image.height !== photo.height) {
          errors.push(row.sku + ' ' + photo.src + ' — размер файла ' + image.width + '×' + image.height)
        }
      } catch {
        errors.push(row.sku + ' — отсутствует или поврежден файл ' + photo.src)
      }
    }
  }
  if (errors.length) throw new Error(errors.join('\n'))
  return data
}

export async function importCatalog(input, destination) {
  const data = await checkCatalog(input)
  if (data.mode !== 'catalog') throw new Error('Для импорта нужен снимок с mode=catalog')
  const temp = destination + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
    await rename(temp, destination)
  } finally {
    await rm(temp, { force: true })
  }
  return data
}

async function main() {
  const [, , arg, filename] = process.argv
  const publish = arg === '--write'
  if (publish && !filename) throw new Error('Укажите путь к JSON-файлу')
  const path = publish ? filename : arg ?? target
  const input = JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''))
  const { products, mode, showcase } = publish ? await importCatalog(input, target) : await checkCatalog(input)
  console.log(mode, 'Товаров:', products.length, 'Связано интерьеров:', Object.keys(showcase).length)
  for (const field of ['dimensions', 'weight', 'offers']) {
    const missing = products.filter(row => field === 'offers' ? !row.offers?.length : !row[field])
    if (missing.length) console.warn('Нет ' + field + ' (' + missing.length + '):', missing.map(row => row.sku).join(', '))
  }
  if (publish) console.log('Снимок обновлен. Для публикации пересоберите сайт.')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

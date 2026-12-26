import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { demoRows } from '../server/mocks/data/products'
import { importCatalog } from './import-catalog.mjs'

it('проверяет файлы до замены снимка и оставляет рабочий каталог при ошибке', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'letta-import-'))
  const file = join(dir, 'snapshot.json')
  try {
    await writeFile(file, '{}')
    const row = { ...demoRows[1]!, description: 'Пилотный товар' }
    const input = { mode: 'catalog', products: [row] }
    await importCatalog(input, file)
    const saved = await readFile(file, 'utf8')
    expect(JSON.parse(saved).products[0].sku).toBe(row.sku)
    await expect(importCatalog({
      mode: 'catalog',
      products: [{ ...row, image: { ...row.image, src: '/images/missing-product.jpg' } }],
    }, file)).rejects.toThrow('missing-product')
    await expect(importCatalog({ mode: 'demo' }, file)).rejects.toThrow('mode=catalog')
    expect(await readFile(file, 'utf8')).toBe(saved)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

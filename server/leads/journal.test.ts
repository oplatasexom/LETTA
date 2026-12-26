import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLeadJournal } from './journal'
import { createLeadDelivery } from './delivery'
import { silent } from './testing'
import { createLeadRecord } from './record'

let dir: string

beforeEach(async () => {
  dir = join(await mkdtemp(join(tmpdir(), 'letta-leads-')), 'journal')
})

afterEach(async () => {
  await rm(join(dir, '..'), { recursive: true, force: true })
})

function lead(id: string, createdAt: string) {
  return createLeadRecord({
    id,
    createdAt,
    request: { type: 'callback', name: 'Анна', phone: '+79535770304', consent: true },
    siteUrl: 'https://letta.ru',
    channels: ['email'],
  })
}

describe('журнал заявок', () => {
  it('после перезапуска повторяет только недоставленную заявку из файлового журнала', async () => {
    const journal = createLeadJournal(dir)
    const send = vi.fn().mockRejectedValueOnce(new Error('SMTP недоступен')).mockResolvedValue(undefined)
    const channels = [{ name: 'email' as const, send }]
    const first = createLeadDelivery({ journal, channels, log: silent })
    try {
      await first.submit(lead('retry', new Date().toISOString()))
      await vi.waitFor(async () => {
        expect((await journal.read('retry'))?.delivery.email.lastError).toBe('SMTP недоступен')
      })
    } finally {
      first.stop()
    }

    const demo = lead('demo', new Date().toISOString())
    demo.delivery.email.status = 'skipped'
    await journal.write(demo)
    const restarted = createLeadDelivery({ journal: createLeadJournal(dir), channels, log: silent })
    try {
      expect(await restarted.resume()).toBe(1)
      await vi.waitFor(async () => {
        expect((await journal.read('retry'))?.delivery.email).toMatchObject({ status: 'sent', attempts: 2 })
      })
      expect(await restarted.resume()).toBe(0)
      expect(send).toHaveBeenCalledTimes(2)
      expect((await journal.read('demo'))?.delivery.email.status).toBe('skipped')
    } finally {
      restarted.stop()
    }
  })

  it('создаёт каталог, пишет по файлу на заявку и перезаписывает его при смене статуса', async () => {
    const journal = createLeadJournal(dir)
    const record = lead('a1', '2026-11-13T10:45:12.345Z')

    await journal.write(record)
    record.delivery.email.status = 'sent'
    await journal.write(record)

    expect(await readdir(dir)).toEqual(['2026-11-13T10-45-12-345Z_a1.json'])
    const saved = JSON.parse(await readFile(join(dir, '2026-11-13T10-45-12-345Z_a1.json'), 'utf8'))
    expect(saved.delivery.email.status).toBe('sent')
    expect(await journal.list()).toEqual([record])
  })

  it('без каталога список пуст, битые и чужие файлы пропускает', async () => {
    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
    const journal = createLeadJournal(dir, log)
    expect(await journal.list()).toEqual([])

    await journal.write(lead('a1', '2026-11-13T10:00:00.000Z'))
    await writeFile(join(dir, '2026-11-13T11-00-00-000Z_broken.json'), '{"id": "brok')
    await writeFile(join(dir, 'notes.txt'), 'не заявка')

    expect((await journal.list()).map(record => record.id)).toEqual(['a1'])
    expect(log.warn).toHaveBeenCalledWith(expect.stringContaining('_broken.json'))
  })

  it('очистка удаляет заявки старше границы и забытые временные файлы', async () => {
    const journal = createLeadJournal(dir)
    await journal.write(lead('old', '2026-10-01T08:00:00.000Z'))
    await journal.write(lead('edge', '2026-10-14T10:00:00.000Z'))
    await journal.write(lead('new', '2026-11-13T10:00:00.000Z'))
    await writeFile(join(dir, '2026-10-01T08-00-00-000Z_old2.json.0a1b2c3d.tmp'), '{')

    await expect(journal.purge(new Date('2026-10-14T10:00:00.000Z'))).resolves.toEqual(['old'])
    expect((await readdir(dir)).sort()).toEqual([
      '2026-10-14T10-00-00-000Z_edge.json',
      '2026-11-13T10-00-00-000Z_new.json',
    ])
  })

  it('читает заявку по id, не путая с временными файлами; нет заявки — undefined', async () => {
    const journal = createLeadJournal(dir)
    await expect(journal.read('a1')).resolves.toBeUndefined()

    const record = lead('a1', '2026-11-13T10:00:00.000Z')
    await journal.write(record)
    await journal.write(lead('a11', '2026-11-13T10:01:00.000Z'))
    await writeFile(join(dir, '2026-11-13T09-00-00-000Z_a1.json.0a1b2c3d.tmp'), '{')

    await expect(journal.read('a1')).resolves.toEqual(record)
    await expect(journal.read('a2')).resolves.toBeUndefined()
  })
})

import { describe, expect, it } from 'vitest'
import type { LeadRequest } from '#shared/schemas/lead'
import { buildLeadMessage, escapeHtml, parseTakeAction, renderPlainText, renderReminder, renderTaken, renderTelegramHtml, telegramLeadMessage } from './message'
import { createLeadRecord } from './record'

function record(request: Partial<LeadRequest> = {}, extra: { productName?: string } = {}) {
  return createLeadRecord({
    id: '0b6a3c1e-1f6e-4c55-9d1a-6a2c2f0e9b11',
    createdAt: '2026-11-13T10:45:00.000Z',
    request: { type: 'dealer', name: 'Анна', phone: '+79535770304', consent: true, ...request },
    siteUrl: 'https://letta.ru/',
    channels: ['email', 'telegram'],
    ...extra,
  })
}

describe('текст заявки', () => {
  it('собирает все поля: тип по-русски, телефон в читаемом виде, товар со ссылкой, страница и UTM', () => {
    const text = renderPlainText(buildLeadMessage(record({
      type: 'price_list',
      email: 'anna@example.com',
      comment: 'Нужен прайс\nна всю коллекцию',
      productSlug: 'shkaf-komod-letta-frame',
      source: { page: '/product/shkaf-komod-letta-frame?utm_source=yandex', utmSource: 'yandex', utmMedium: 'cpc', referrer: 'https://ya.ru/' },
    }, { productName: 'Шкаф комод LETTA Frame' })))

    expect(text).toBe([
      'Заявка с сайта: оптовый прайс-лист',
      '',
      'Имя: Анна',
      'Телефон: +7 953 577 03 04',
      'E-mail: anna@example.com',
      'Комментарий:\nНужен прайс\nна всю коллекцию',
      'Товар: Шкаф комод LETTA Frame\nhttps://letta.ru/product/shkaf-komod-letta-frame',
      'Страница: https://letta.ru/product/shkaf-komod-letta-frame?utm_source=yandex',
      'UTM: utm_source=yandex, utm_medium=cpc',
      '',
      'Отправлена 13.11.2026 в 13:45 по Москве',
      'ID заявки: 0b6a3c1e-1f6e-4c55-9d1a-6a2c2f0e9b11',
    ].join('\n'))
  })

  it('пустые поля не выводит, тип заявки переводит', () => {
    const message = buildLeadMessage(record({ type: 'callback', comment: '   ' }))

    expect(message.title).toBe('Заявка с сайта: обратный звонок')
    expect(message.fields.map(field => field.label)).toEqual(['Имя', 'Телефон'])
    expect(message.subject).toBe('Заявка с сайта: обратный звонок — Анна, +7 953 577 03 04')
    expect(buildLeadMessage(record({ type: 'dealer' })).title).toBe('Заявка с сайта: стать дилером')
  })

  it('товара нет в каталоге — пишет артикул без ссылки', () => {
    const message = buildLeadMessage(record({ productSlug: 'net-takogo' }))
    expect(message.fields.find(field => field.label === 'Товар')?.value).toBe('net-takogo (нет в каталоге)')
  })

  it('страницу не с нашего сайта не превращает в ссылку на него', () => {
    const message = buildLeadMessage(record({ source: { page: '//evil.example/x' } }))
    expect(message.fields.find(field => field.label === 'Страница')?.value).toBe('//evil.example/x')
  })

  it('переводы строк в имени не ломают тему письма', () => {
    expect(buildLeadMessage(record({ name: 'Анна\r\nBcc: spam@example.com' })).subject)
      .toBe('Заявка с сайта: стать дилером — Анна Bcc: spam@example.com, +7 953 577 03 04')
  })

  it('длинные значения обрезает, и сообщение влезает в лимит Telegram', () => {
    const long = 'я'.repeat(3000)
    const message = buildLeadMessage(record({
      name: 'Я'.repeat(80),
      email: `${'a'.repeat(3000)}@example.com`,
      city: 'Г'.repeat(120),
      comment: long,
      productSlug: long,
      source: { page: `/${long}`, utmSource: long, utmMedium: long, utmCampaign: long, utmContent: long, utmTerm: long },
    }))

    expect(message.fields.find(field => field.label === 'Комментарий')?.value).toHaveLength(1000)
    expect(message.fields.find(field => field.label === 'Комментарий')?.value.endsWith('…')).toBe(true)
    expect(renderPlainText(message).length).toBeLessThan(4096)
  })
})

describe('экранирование для Telegram', () => {
  it('escapeHtml заменяет &, < и >', () => {
    expect(escapeHtml('<b>Tom & Jerry</b>')).toBe('&lt;b&gt;Tom &amp; Jerry&lt;/b&gt;')
  })

  it('пользовательский ввод не становится разметкой, своя разметка остаётся', () => {
    const html = renderTelegramHtml(buildLeadMessage(record({
      name: '<a href="https://evil.example">Анна</a>',
      comment: 'Скидка <b>50%</b> & доставка',
    })))

    expect(html).toContain('<b>Заявка с сайта: стать дилером</b>')
    expect(html).toContain('<b>Имя:</b> &lt;a href="https://evil.example"&gt;Анна&lt;/a&gt;')
    expect(html).toContain('<b>Комментарий:</b>\nСкидка &lt;b&gt;50%&lt;/b&gt; &amp; доставка')
    expect(html).toContain('<code>0b6a3c1e-1f6e-4c55-9d1a-6a2c2f0e9b11</code>')
    expect(html).not.toContain('<a ')
  })
})

describe('заявка в чате менеджеров', () => {
  it('с кнопкой «Взял в работу», пока заявку никто не взял', () => {
    const lead = record()

    expect(telegramLeadMessage(lead, true)).toEqual({
      text: renderTelegramHtml(buildLeadMessage(lead)),
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: 'Взял в работу', callback_data: `take:${lead.id}` }]] },
    })
    expect(telegramLeadMessage(lead, false)).not.toHaveProperty('reply_markup')
  })

  it('взятая заявка — без кнопки, с отметкой, кто и когда взял; имя экранировано', () => {
    const lead = record()
    lead.taken = { at: '2026-11-13T11:05:00.000Z', by: { id: 501, name: 'Иван <Петров>', username: 'ivan' } }

    const message = telegramLeadMessage(lead, true)
    expect(message).not.toHaveProperty('reply_markup')
    expect(message.text.endsWith('\n\n✅ <b>В работе:</b> Иван &lt;Петров&gt; (@ivan), 13.11.2026 в 14:05')).toBe(true)
    expect(renderTaken({ at: lead.taken.at, by: { id: 502, name: 'Мария' } })).toBe('✅ <b>В работе:</b> Мария, 13.11.2026 в 14:05')
  })

  it('id заявки из кнопки: только своя кнопка и только похожий на id текст', () => {
    expect(parseTakeAction('take:0b6a3c1e-1f6e-4c55-9d1a-6a2c2f0e9b11')).toBe('0b6a3c1e-1f6e-4c55-9d1a-6a2c2f0e9b11')
    expect(parseTakeAction('take:../../etc/passwd')).toBeUndefined()
    expect(parseTakeAction('take:')).toBeUndefined()
    expect(parseTakeAction('other:1')).toBeUndefined()
    expect(parseTakeAction(undefined)).toBeUndefined()
  })

  it('напоминание называет заявку, ввод экранирован', () => {
    expect(renderReminder(record({ type: 'callback', name: 'Анна <b>' }))).toEqual({
      text: '⏰ <b>Заявку пока никто не взял в работу</b>\nЗаявка с сайта: обратный звонок — Анна &lt;b&gt;, +7 953 577 03 04',
      parse_mode: 'HTML',
    })
  })
})

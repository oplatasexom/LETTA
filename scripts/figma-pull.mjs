import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

try {
  process.loadEnvFile(join(root, '.env'))
} catch {
  // .env может отсутствовать, полагаемся на переменные окружения
}

const TOKEN = process.env.FIGMA_TOKEN?.trim()
const FILE_KEY = process.env.FIGMA_FILE_KEY?.trim()

if (!TOKEN || !FILE_KEY) {
  console.error('\n  Нужны FIGMA_TOKEN и FIGMA_FILE_KEY в .env (см. .env.example).\n')
  process.exit(1)
}

const nonAscii = [...TOKEN].findIndex(ch => ch.codePointAt(0) > 126)
if (nonAscii !== -1) {
  console.error(`\n  FIGMA_TOKEN содержит недопустимый символ на позиции ${nonAscii + 1} из ${TOKEN.length}.`)
  console.error('  В токене Figma бывают только латиница, цифры, «_» и «-».')
  console.error('  Проверьте .env — скорее всего, символ залетел при вставке.\n')
  process.exit(1)
}

/* ------------------------------------------------------------------ */
/* Аргументы                                                           */
/* ------------------------------------------------------------------ */

function arg(flag, fallback = null) {
  const i = process.argv.indexOf(flag)
  return i !== -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')
    ? process.argv[i + 1]
    : fallback
}
const has = flag => process.argv.includes(flag)

/* ------------------------------------------------------------------ */
/* Запросы к API                                                       */
/* ------------------------------------------------------------------ */

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

/** Дольше этого ждать бессмысленно — см. пояснение про квоту ниже. */
const MAX_RETRY_WAIT = 120

async function figma(path, attempt = 1) {
  const res = await fetch(`https://api.figma.com/v1/${path}`, {
    headers: { 'X-Figma-Token': TOKEN },
  })

  if (res.status === 429) {
    const wait = Number(res.headers.get('retry-after')) || attempt * 20

    if (wait > MAX_RETRY_WAIT) {
      const hours = Math.round(wait / 360) / 10
      throw new Error(
        `квота Figma API исчерпана (тариф «${res.headers.get('x-figma-plan-tier') ?? '?'}»).\n`
        + `  Повтор возможен через ~${hours} ч.\n`
        + '  Эндпоинты /files/{key}/nodes и /images закрываются первыми, но выгрузка\n'
        + '  всего файла целиком обычно ещё работает — этим скрипт и пользуется.',
      )
    }

    if (attempt <= 5) {
      console.warn(`  Лимит Figma API. Жду ${wait} с и повторяю (попытка ${attempt} из 5)…`)
      await sleep(wait * 1000)
      return figma(path, attempt + 1)
    }
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Figma API ${res.status} ${res.statusText}: ${body.slice(0, 300)}`)
  }

  return res.json()
}

/* ------------------------------------------------------------------ */
/* Кэш файла                                                           */
/* ------------------------------------------------------------------ */

const CACHE_FILE = join(root, 'design', 'raw', '_file.json')

async function loadDocument({ refresh = false } = {}) {
  if (!refresh) {
    try {
      const cached = JSON.parse(await readFile(CACHE_FILE, 'utf8'))
      const age = Math.round((Date.now() - new Date(cached.fetchedAt).getTime()) / 3600000)
      console.log(`  Кэш макета: design/raw/_file.json (обновлён ${age} ч назад, --refresh чтобы перекачать)`)
      return cached
    } catch {
      // Кэша нет или он битый - качаем заново
    }
  }

  console.log('  Качаю файл целиком…')
  const data = await figma(`files/${FILE_KEY}`)
  const payload = { fetchedAt: new Date().toISOString(), name: data.name, lastModified: data.lastModified, document: data.document }

  await mkdir(dirname(CACHE_FILE), { recursive: true })
  await writeFile(CACHE_FILE, JSON.stringify(payload))
  console.log(`  Готово: «${data.name}», обновлён ${data.lastModified}`)
  return payload
}

/** Поиск узла по id в дереве документа */
function findNode(node, id) {
  if (node.id === id) return node
  for (const child of node.children ?? []) {
    const found = findNode(child, id)
    if (found) return found
  }
  return null
}

/* ------------------------------------------------------------------ */
/* Преобразование узлов                                                */
/* ------------------------------------------------------------------ */

const round = n => (typeof n === 'number' ? Math.round(n * 100) / 100 : n)

function toHex({ r, g, b } = {}) {
  if (r === undefined) return null
  const c = v => Math.round(v * 255).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

function paintOf(paint) {
  if (!paint || paint.visible === false) return null

  if (paint.type === 'SOLID') {
    const alpha = (paint.opacity ?? 1) * (paint.color?.a ?? 1)
    const hex = toHex(paint.color)
    return alpha < 1 ? `${hex} ${Math.round(alpha * 100)}%` : hex
  }

  if (paint.type === 'IMAGE') return `image(${paint.scaleMode ?? ''}|${paint.imageRef ?? ''})`

  if (paint.type?.startsWith('GRADIENT')) {
    const stops = (paint.gradientStops ?? []).map(s => toHex(s.color)).join(' → ')
    return `${paint.type.toLowerCase()}(${stops})`
  }

  return paint.type
}

function firstPaint(list) {
  for (const p of list ?? []) {
    const v = paintOf(p)
    if (v) return v
  }
  return null
}

function effectOf(effect) {
  if (!effect || effect.visible === false) return null
  const { type, offset = {}, radius = 0, spread = 0, color } = effect

  if (type === 'DROP_SHADOW' || type === 'INNER_SHADOW') {
    const alpha = color?.a ?? 1
    const rgba = `rgb(${Math.round((color?.r ?? 0) * 255)} ${Math.round((color?.g ?? 0) * 255)} ${Math.round((color?.b ?? 0) * 255)} / ${round(alpha)})`
    const inset = type === 'INNER_SHADOW' ? 'inset ' : ''
    return `${inset}${round(offset.x ?? 0)}px ${round(offset.y ?? 0)}px ${round(radius)}px ${round(spread)}px ${rgba}`
  }

  return `${type} ${round(radius)}`
}

function cornerOf(node) {
  if (Array.isArray(node.rectangleCornerRadii)) {
    const [a, b, c, d] = node.rectangleCornerRadii
    return a === b && b === c && c === d ? a : node.rectangleCornerRadii.join(' ')
  }
  return node.cornerRadius ?? null
}

/** Разворачивает дерево в плоский список с координатами относительно корня */
function flatten(node, origin, depth = 0, path = [], out = []) {
  const box = node.absoluteBoundingBox
  const name = node.name ?? ''
  const here = [...path, name]

  const entry = {
    depth,
    // id нужен, чтобы потом выдернуть отдельный узел на экспорт
    // pnpm figma:pull --node <id> --name <имя> --render
    id: node.id,
    path: here.join(' / '),
    name,
    type: node.type,
    visible: node.visible !== false,
  }

  if (box) {
    entry.x = round(box.x - origin.x)
    entry.y = round(box.y - origin.y)
    entry.w = round(box.width)
    entry.h = round(box.height)
  }

  const fill = firstPaint(node.fills)
  if (fill) entry.fill = fill

  const stroke = firstPaint(node.strokes)
  if (stroke) {
    entry.stroke = stroke
    if (node.strokeWeight) entry.strokeWidth = round(node.strokeWeight)
  }

  const radius = cornerOf(node)
  if (radius) entry.radius = radius

  const effects = (node.effects ?? []).map(effectOf).filter(Boolean)
  if (effects.length) entry.effects = effects

  if (node.opacity !== undefined && node.opacity !== 1) entry.opacity = round(node.opacity)

  if (node.layoutMode && node.layoutMode !== 'NONE') {
    entry.layout = {
      direction: node.layoutMode === 'HORIZONTAL' ? 'row' : 'column',
      gap: round(node.itemSpacing ?? 0),
      padding: [node.paddingTop, node.paddingRight, node.paddingBottom, node.paddingLeft].map(v => round(v ?? 0)),
      justify: node.primaryAxisAlignItems ?? null,
      align: node.counterAxisAlignItems ?? null,
    }
  }

  if (node.type === 'TEXT') {
    const s = node.style ?? {}
    entry.text = node.characters
    entry.font = {
      family: s.fontFamily,
      weight: s.fontWeight,
      size: round(s.fontSize),
      lineHeight: round(s.lineHeightPx),
      letterSpacing: round(s.letterSpacing ?? 0),
      align: s.textAlignHorizontal,
      case: s.textCase ?? 'ORIGINAL',
    }
  }

  out.push(entry)

  for (const child of node.children ?? []) {
    flatten(child, origin, depth + 1, here, out)
  }

  return out
}

function toTree(entries) {
  return entries
    .filter(e => e.visible)
    .map((e) => {
      const pad = '  '.repeat(e.depth)
      const parts = [`${pad}${e.name} [${e.type} ${e.id}]`]

      if (e.w !== undefined) parts.push(`@${e.x},${e.y} ${e.w}×${e.h}`)
      if (e.fill) parts.push(`fill:${e.fill}`)
      if (e.stroke) parts.push(`stroke:${e.stroke}/${e.strokeWidth ?? 1}`)
      if (e.radius) parts.push(`r:${e.radius}`)
      if (e.opacity) parts.push(`opacity:${e.opacity}`)
      if (e.effects) parts.push(`shadow:[${e.effects.join(', ')}]`)
      if (e.layout) {
        parts.push(`flex:${e.layout.direction} gap:${e.layout.gap} pad:${e.layout.padding.join('/')}`)
      }
      if (e.font) {
        parts.push(`font:${e.font.family} ${e.font.weight} ${e.font.size}/${e.font.lineHeight} ls:${e.font.letterSpacing}${e.font.case !== 'ORIGINAL' ? ` ${e.font.case}` : ''}`)
      }
      if (e.text !== undefined) parts.push(`"${e.text.replace(/\s+/g, ' ').slice(0, 90)}"`)

      return parts.join('  ')
    })
    .join('\n')
}

function collectTokens(entries) {
  const colors = new Map()
  const texts = new Map()

  for (const e of entries) {
    if (!e.visible) continue

    for (const value of [e.fill, e.stroke]) {
      if (value && value.startsWith('#')) colors.set(value, (colors.get(value) ?? 0) + 1)
    }

    if (e.font?.size) {
      const key = `${e.font.family} ${e.font.weight} ${e.font.size}/${e.font.lineHeight} ls:${e.font.letterSpacing}`
      texts.set(key, (texts.get(key) ?? 0) + 1)
    }
  }

  const bySize = m => [...m.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, count }))
  return { colors: bySize(colors), textStyles: bySize(texts) }
}

/* ------------------------------------------------------------------ */
/* Сценарии                                                            */
/* ------------------------------------------------------------------ */

async function listFrames(file) {
  console.log(`\nФайл: ${file.name}   (обновлён ${file.lastModified})\n`)

  for (const page of file.document.children ?? []) {
    console.log(`  СТРАНИЦА: ${page.name}`)
    for (const frame of page.children ?? []) {
      const box = frame.absoluteBoundingBox
      const size = box ? `${Math.round(box.width)}×${Math.round(box.height)}` : '—'
      console.log(`    ${frame.id.padEnd(12)} ${size.padEnd(12)} ${frame.name}`)
    }
    console.log('')
  }
  console.log('Дальше: pnpm figma:pull --node <id> --name <имя>\n')
}

async function pullNode(file, nodeId, name, { render = false, images = false } = {}) {
  await mkdir(join(root, 'design', 'spec'), { recursive: true })

  const doc = findNode(file.document, nodeId)

  if (!doc) {
    console.error(`\n  Узел ${nodeId} не найден. Посмотрите список: pnpm figma:pull --list`)
    console.error('  Если фрейм добавили недавно — обновите кэш: pnpm figma:pull --refresh\n')
    process.exit(1)
  }

  const origin = doc.absoluteBoundingBox ?? { x: 0, y: 0 }
  const entries = flatten(doc, origin)
  const tokens = collectTokens(entries)

  await writeFile(join(root, 'design', 'spec', `${name}.json`), JSON.stringify(entries, null, 2))
  await writeFile(join(root, 'design', 'spec', `${name}.txt`), `${toTree(entries)}\n`)
  await writeFile(join(root, 'design', 'spec', `${name}.tokens.json`), JSON.stringify(tokens, null, 2))

  const box = doc.absoluteBoundingBox
  console.log(`\n  Фрейм «${doc.name}» ${Math.round(box?.width ?? 0)}×${Math.round(box?.height ?? 0)}`)
  console.log(`  Узлов: ${entries.length} (видимых ${entries.filter(e => e.visible).length})`)
  console.log(`  Цветов: ${tokens.colors.length}, текстовых стилей: ${tokens.textStyles.length}`)
  console.log(`  → design/spec/${name}.{txt,json,tokens.json}`)

  if (images) await pullImages(doc, name)

  if (render) {
    try {
      await mkdir(join(root, 'design', 'renders'), { recursive: true })
      const result = await figma(`images/${FILE_KEY}?ids=${encodeURIComponent(nodeId)}&format=png&scale=2`)
      const url = result.images?.[nodeId]

      if (url) {
        const png = Buffer.from(await (await fetch(url)).arrayBuffer())
        await writeFile(join(root, 'design', 'renders', `${name}@2x.png`), png)
        console.log(`  → design/renders/${name}@2x.png (${Math.round(png.length / 1024)} КБ)`)
      } else {
        console.warn('  Рендер не отдан API — пропускаю.')
      }
    } catch (error) {
      console.warn(`  Рендер пропущен: ${error.message}`)
    }
  }

  console.log('')
}

async function pullImages(doc, name) {
  const refs = new Set()
  ;(function walk(node) {
    for (const paint of node.fills ?? []) {
      if (paint.type === 'IMAGE' && paint.imageRef) refs.add(paint.imageRef)
    }
    for (const child of node.children ?? []) walk(child)
  })(doc)

  if (!refs.size) {
    console.log('  Картинок-заливок в узле нет.')
    return
  }

  const outDir = join(root, 'design', 'raw', 'images', name)
  await mkdir(outDir, { recursive: true })

  const urls = (await figma(`files/${FILE_KEY}/images`)).meta?.images ?? {}
  let saved = 0
  let bytes = 0

  for (const ref of refs) {
    const url = urls[ref]
    if (!url) {
      console.warn(`  Нет ссылки на заливку ${ref.slice(0, 12)} — пропускаю.`)
      continue
    }
    const buffer = Buffer.from(await (await fetch(url)).arrayBuffer())
    await writeFile(join(outDir, `${ref}.png`), buffer)
    saved++
    bytes += buffer.length
  }

  console.log(`  → design/raw/images/${name}/ — ${saved} шт, ${Math.round(bytes / 1024 / 1024 * 10) / 10} МБ`)
}

/* ------------------------------------------------------------------ */

const file = await loadDocument({ refresh: has('--refresh') })

if (has('--list')) {
  await listFrames(file)
} else if (has('--refresh') && !has('--node')) {
  console.log('\n  Кэш обновлён. Дальше: pnpm figma:pull --node <id> --name <имя>\n')
} else {
  const nodeId = arg('--node', process.env.FIGMA_HOME_NODE)
  const name = arg('--name', 'home')
  if (!nodeId) {
    console.error('\n  Укажите --node <id> или FIGMA_HOME_NODE в .env. Список: pnpm figma:pull --list\n')
    process.exit(1)
  }
  await pullNode(file, nodeId, name, { render: has('--render'), images: has('--images') })
}

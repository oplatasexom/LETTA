import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { PRIVACY_POLICY_VERSION } from '../shared/utils/privacy.ts'

const host = '127.0.0.1'
const root = await mkdtemp(join(tmpdir(), 'letta-smoke-'))
const journal = join(root, 'leads')
const children = []
const staticLayout = process.argv.includes('--ssr-layout')
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(ASSEMBLY|NUXT|NITRO)_/i.test(key)))
const alive = url => fetch(url + '/healthz', { signal: AbortSignal.timeout(1000) }).then(r => r.ok, () => false)

function launch(command, args, options = {}) {
  const child = spawn(command, args, { windowsHide: true, stdio: 'ignore', ...options })
  children.push(child)
  return child
}

async function port() {
  const socket = createServer()
  await new Promise(resolve => socket.listen(0, host, resolve))
  const value = socket.address().port
  await new Promise(resolve => socket.close(resolve))
  return value
}

async function waitFor(test, label) {
  for (let i = 0; i < 300; i++) {
    if (await test()) return
    await sleep(100)
  }
  throw new Error('Таймаут: ' + label)
}

async function startNuxt(backend, dir, journalOnly) {
  const serverPort = await port()
  const site = 'http://' + host + ':' + serverPort
  launch(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...env, NITRO_HOST: host, NITRO_PORT: String(serverPort), NUXT_LEADS_DIR: dir,
      NUXT_LEADS_JOURNAL_ONLY: String(journalOnly), NUXT_PUBLIC_SITE_URL: site, NUXT_ASSEMBLY_API_URL: backend,
    },
  })
  await waitFor(() => alive(site), 'Nuxt')
  assert.equal((await fetch(site + '/api/v1/site-settings').then(r => r.json())).demoLeads, journalOnly)
  return site
}

async function startSite() {
  const api = await port()
  const python = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python'
  assert(existsSync('backend/' + python), 'Нужно установить зависимости backend')
  const fixture = `
import sys, uvicorn
from pathlib import Path
from pydantic import SecretStr
from letta_assembly.main import create_app, Settings
from letta_assembly.db import migrate
from tests.helpers import add_guide, TEST_SECRET
settings = Settings(_env_file=None, data_dir=Path(sys.argv[1]), secret_key=SecretStr(TEST_SECRET))
migrate(settings)
app = create_app(settings)
add_guide(app.state.ctx, skus=sys.argv[3], title="Демо " + sys.argv[3])
uvicorn.run(app, host="127.0.0.1", port=int(sys.argv[2]), forwarded_allow_ips="127.0.0.1")
`
  const backend = 'http://' + host + ':' + api
  const site = await startNuxt(backend, journal, true)
  const { items } = await fetch(site + '/api/v1/products?perPage=1').then(r => r.json())
  const product = items[0]
  launch(python, ['-c', fixture, join(root, 'assembly'), String(api), product.sku], {
    cwd: 'backend', env, stdio: ['ignore', 'ignore', 'inherit'],
  })
  await waitFor(() => alive(backend), 'FastAPI')
  const admin = await fetch(backend + '/admin/', { redirect: 'manual' })
  assert([302, 303, 307].includes(admin.status))
  const login = new URL(admin.headers.get('location'), backend)
  assert.equal(login.origin, backend)
  assert(login.pathname.endsWith('/login'))
  assert.equal((await fetch(login)).status, 200)
  const detail = await fetch(site + '/api/v1/products/' + product.slug).then(r => r.json())
  assert.equal(detail.sku, product.sku)
  assert.deepEqual(detail.price, product.price)
  assert(detail.assemblyGuideUrl, 'У карточки должна быть схема')
  const pdf = await fetch(site + detail.assemblyGuideUrl)
  assert.equal(pdf.status, 200)
  assert.equal((await pdf.text()).slice(0, 5), '%PDF-')
  assert.equal((await fetch(site + '/readyz')).status, 503)
  for (const path of ['/', '/catalog', '/assembly', '/contacts', '/partners', '/about', '/delivery', '/privacy', '/robots.txt']) {
    assert.equal((await fetch(site + path)).status, 200, path)
  }
  const home = await fetch(site).then(r => r.text())
  assert(home.includes('Заявка сохранится локально'), 'Предупреждение в демонстрационной форме')
  // HTTP 200 у страницы не гарантирует, что IPX смог прочитать исходное фото.
  async function checkImage(html) {
    const path = html.match(/<img\b[^>]*\ssrc="(\/_ipx\/[^"]+)"/i)?.[1]?.replaceAll('&amp;', '&')
    assert(path, 'Нет оптимизированного изображения')
    const response = await fetch(site + path)
    assert.equal(response.status, 200, path)
    assert.match(response.headers.get('content-type') ?? '', /^image\//)
    assert((await response.arrayBuffer()).byteLength > 0)
  }
  await checkImage(home)
  const paths = new Set([...home.matchAll(/href="(\/(?:catalog|product|about|partners|contacts|delivery|privacy|assembly)[^"]*)"/g)]
    .map(match => match[1].replaceAll('&amp;', '&')))
  for (const path of paths) assert.equal((await fetch(site + path)).status, 200, path)
  const list = await fetch(site + '/api/v1/products?perPage=60').then(r => r.json())
  const sitemap = await fetch(site + '/sitemap.xml').then(r => r.text())
  const llms = await fetch(site + '/llms-full.txt').then(r => r.text())
  for (const item of list.items) {
    const page = await fetch(site + '/product/' + item.slug)
    assert.equal(page.status, 200)
    const html = await page.text()
    assert(html.includes(item.sku))
    assert(sitemap.includes('/product/' + item.slug + '</loc>'), 'sitemap: ' + item.slug)
    assert(llms.includes('/product/' + item.slug + ')') && llms.includes('арт. ' + item.sku), 'llms: ' + item.slug)
    if (item.slug === product.slug) {
      await checkImage(html)
      assert(html.includes(detail.assemblyGuideUrl))
      const schemas = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)]
        .flatMap(match => JSON.parse(match[1])['@graph'] ?? [])
      assert(schemas.some(entity => entity.sku === item.sku), 'Артикул в JSON-LD')
    } else {
      assert(!html.includes(detail.assemblyGuideUrl), 'Схема другого товара')
    }
  }
  const guide = await fetch(site + '/api/v1/assembly-guides?sku=' + encodeURIComponent(product.sku)).then(r => r.json())
  assert.equal(guide.items[0].url, detail.assemblyGuideUrl)
  const post = body => fetch(site + '/api/v1/leads', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  assert.equal((await post({})).status, 422)
  for (const type of ['price_list', 'dealer', 'callback']) {
    const response = await post({
      type, name: 'QA test', phone: '+70000000000', consent: true,
      ...(type === 'price_list' ? { productSlug: product.slug } : {}),
    })
    assert.equal(response.status, 202)
  }
  const files = (await readdir(journal)).filter(name => name.endsWith('.json'))
  assert.equal(files.length, 3)
  const records = await Promise.all(files.map(async name => JSON.parse(await readFile(join(journal, name), 'utf8'))))
  assert(records.every(record => record.consent.given && record.consent.policyVersion === PRIVACY_POLICY_VERSION))
  assert(records.find(record => record.lead.type === 'price_list').productName.includes(product.sku))
  assert(records.every(record => record.delivery.telegram.status === 'skipped' && record.delivery.email.status === 'skipped'))
  console.log('SSR, Nitro, FastAPI, PDF, формы: OK. Ссылок с главной:', paths.size, 'карточек:', list.items.length)
  return { site, product }
}

// Ответы из изолированных процессов повторяем в браузере без изменения рабочего сервера.
async function checkFailures({ site, product }) {
  const dir = join(root, 'offline')
  const offline = await startNuxt('', dir, false)
  const home = await fetch(offline).then(r => r.text())
  assert(!home.includes('Заявка сохранится локально'), 'Предупреждение только при отключенной отправке')
  const failures = new Map()
  async function capture(path, response, status, code) {
    assert.equal(response.status, status, path)
    if (status === 429) assert(Number(response.headers.get('retry-after')) > 0)
    const body = await response.clone().json()
    assert.equal(body.code, code)
    failures.set(path + status, { response, message: body.message })
  }
  const guide = '/api/v1/assembly-guides'
  const query = guide + '?sku=' + encodeURIComponent(product.sku)
  await capture(guide, await fetch(offline + query), 503, 'assembly_unavailable')
  const headers = { 'x-forwarded-for': '192.0.2.1' }
  for (let i = 0; i < 30; i++) assert.equal((await fetch(site + query, { headers })).status, 200)
  await capture(guide, await fetch(site + query, { headers }), 429, 'rate_limited')
  const leads = '/api/v1/leads'
  const submit = () => fetch(offline + leads, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'callback', name: 'QA test', phone: '+70000000000', consent: true }),
  })
  await capture(leads, await submit(), 503, 'leads_unavailable')
  for (let i = 1; i < 5; i++) assert.equal((await submit()).status, 503)
  await capture(leads, await submit(), 429, 'rate_limited')
  assert(!(await readdir(dir)).some(name => name.endsWith('.json')))
  console.log('Поиск и заявки: 429, Retry-After, 503 OK')
  return failures
}

async function openBrowser(site) {
  const exe = [
    process.env.CHROME_BIN,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(path => path && existsSync(path))
  assert(exe, 'Укажите путь к Chromium в CHROME_BIN')
  const profile = join(root, 'browser') // отдельный временный профиль
  launch(exe, ['--headless=new', '--disable-extensions', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--user-data-dir=' + profile, '--remote-debugging-port=0', 'about:blank'], {
    stdio: ['ignore', 'ignore', process.env.DEBUG_BROWSER ? 'inherit' : 'ignore'],
  })
  const file = join(profile, 'DevToolsActivePort')
  await waitFor(() => existsSync(file), 'Chromium')
  const debug = (await readFile(file, 'utf8')).split(/\r?\n/)[0]
  const browser = await fetch('http://' + host + ':' + debug + '/json/version').then(r => r.json())
  const ws = new WebSocket(browser.webSocketDebuggerUrl)
  let sessionId
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = reject
  })
  console.log('Chromium connected')
  let seq = 0
  const pending = new Map()
  ws.onmessage = ({ data }) => {
    const { id, result, error, method, params } = JSON.parse(data)
    if (method === 'Fetch.requestPaused') {
      void respond(params).catch((err) => {
        if (!err.message.includes('Invalid InterceptionId')) console.warn(err.message)
      })
      return
    }
    const request = pending.get(id)
    if (!request) return
    pending.delete(id)
    if (error) request.reject(new Error(error.message))
    else request.resolve(result)
  }
  const send = (method, params = {}, timeoutMs = 35_000) => new Promise((resolve, reject) => {
    const id = ++seq
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error('Таймаут Chromium: ' + method))
    }, timeoutMs)
    pending.set(id, {
      resolve(result) {
        clearTimeout(timer)
        resolve(result)
      },
      reject(error) {
        clearTimeout(timer)
        reject(error)
      },
    })
    ws.send(JSON.stringify({ id, method, params, sessionId }))
  })
  const run = async (fn, ...args) => {
    const expression = '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')'
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    return result.result.value
  }
  // Задерживаем ответ, чтобы воспроизвести гонку
  let blocked
  function hold(test) {
    const released = Promise.withResolvers()
    const received = Promise.withResolvers()
    const done = Promise.withResolvers()
    blocked = { test, released, received, done }
    return {
      received: received.promise,
      release() {
        released.resolve()
        return done.promise
      },
    }
  }

  let override
  function respondOnce(path, response) {
    assert(!override, 'Предыдущий ответ не использован')
    override = { path, response }
  }

  async function respond({ requestId, request }) {
    assert(request.url.startsWith(site + '/'))
    const mock = override?.path === new URL(request.url).pathname ? override : undefined
    if (mock) override = undefined
    const response = mock?.response ?? await fetch(request.url, {
      method: request.method,
      headers: { 'accept-encoding': 'identity', 'content-type': request.headers['Content-Type'] ?? 'application/json' },
      body: request.postData,
      redirect: 'manual',
    })
    const responseHeaders = [...response.headers]
      .filter(([name]) => !['content-length', 'content-encoding', 'transfer-encoding'].includes(name))
      .map(([name, value]) => ({ name, value }))
    const body = Buffer.from(await response.arrayBuffer()).toString('base64')
    const gate = blocked?.test(new URL(request.url)) ? blocked : undefined
    if (gate) {
      blocked = undefined
      gate.received.resolve()
      await gate.released.promise
    }
    await send('Fetch.fulfillRequest', { requestId, responseCode: response.status, responseHeaders, body })
    gate?.done.resolve()
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true })
    sessionId = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId
    try {
      await send('Runtime.evaluate', { expression: 'document.readyState' }, 5000)
      break
    } catch (error) {
      if (attempt === 3 || process.platform !== 'win32') throw error
      sessionId = undefined
      await send('Target.closeTarget', { targetId })
    }
  }
  console.log('Вкладка готова')
  if (process.platform === 'win32' && !staticLayout) await sleep(2500)
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  if (!staticLayout) await send('Fetch.enable', { patterns: [{ urlPattern: site + '/api/v1/*' }] })
  return { send, run, hold, respondOnce }
}

// Отдельный замер до гидратации. Edge получает разметку и стили без сетевой навигации.
async function staticRenderer(site, send) {
  const dir = '.output/public'
  const entry = (await readdir(dir + '/_nuxt')).find(name => /^entry\..+\.css$/.test(name))
  assert(entry, 'Не найдены стили сборки')
  let css = await readFile(join(dir, '_nuxt', entry), 'utf8')
  for (const weight of [400, 600]) {
    const path = '/fonts/myriadpro-' + weight + '.woff2'
    const font = await readFile(dir + path, 'base64')
    const data = 'data:font/woff2;base64,' + font
    css = css.replaceAll('..' + path, data).replaceAll(path, data)
  }
  const frameId = (await send('Page.getFrameTree')).frameTree.frame.id
  return async (path) => {
    const page = await fetch(site + path)
    assert.equal(page.status, 200, path)
    const body = (await page.text()).match(/<body[^>]*>([\s\S]+?)<\/body>/)?.[1]
      ?.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/\s(?:src|srcset)="[^"]*"/g, '')
    assert(body, path)
    const html = '<!doctype html><html lang="ru"><head><style>' + css + '</style></head><body>' + body + '</body></html>'
    await send('Page.setDocumentContent', { frameId, html })
  }
}

async function scenarios({ site, product }, { run, send, hold, respondOnce }, failures) {
  const render = staticLayout ? await staticRenderer(site, send) : null
  const resize = width => send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
  async function visit(path) {
    if (render) {
      await render(path)
      console.log('SSR', path)
      await run(async () => {
        await document.fonts.load('16px "Myriad Pro"')
        await document.fonts.load('600 16px "Myriad Pro"')
        await document.fonts.ready
      })
    } else {
      await send('Page.navigate', { url: site + path })
      console.log('Загрузка', path)
      await waitFor(() => run(expected => location.pathname === expected && document.readyState === 'complete'
        && Boolean(document.querySelector('#__nuxt')?.__vue_app__), path), path)
    }
    for (const width of [375, 768, 1024, 1440]) {
      await resize(width)
      const overflow = await run(() => document.documentElement.scrollWidth - innerWidth)
      assert(overflow <= 0, path + ' шире окна на ' + overflow + 'px при ' + width)
      if (width === 1440 && ['/delivery', '/partners', '/about', '/contacts'].includes(path)) {
        const sizes = await run(() => {
          const grid = document.querySelector('main [aria-labelledby$="-form-title"]').closest(':has(> img):has(form)')
          return [...grid.children].map(element => Math.round(element.getBoundingClientRect().width))
        })
        assert.deepEqual(sizes, [790, 513], 'Фото и форма ' + path)
      }
      if (process.argv.includes('--screenshots') && [375, 1440].includes(width)) {
        await run(async () => {
          await document.fonts.ready
        })
        await sleep(250)
        const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 })
        await mkdir('.data/screenshots', { recursive: true })
        await writeFile(join('.data/screenshots', (path.split('/')[1] || 'home') + '-' + width + '.jpg'), Buffer.from(data, 'base64'))
      }
      if (path === '/assembly') {
        const [field, button] = await run(() => {
          const input = document.querySelector('input[type=search]')
          return [input.closest('label'), input.form.querySelector('button')].map(el => el.getBoundingClientRect().toJSON())
        })
        assert.equal(field.height, 50)
        assert.equal(button.height, 50)
        if (width === 375) {
          assert.equal(button.width, 343)
          assert.equal(field.width, button.width)
          assert.equal(button.y - field.bottom, 16)
        } else {
          assert.equal(button.y, field.y)
          assert.equal(button.x - field.right, 8)
        }
      }
    }
    console.log(path, '375/768/1024/1440 OK')
  }

  if (render) {
    for (const path of ['/', '/assembly', '/catalog', '/product/' + product.slug, '/contacts', '/partners', '/about', '/delivery', '/privacy']) {
      await visit(path)
    }
    console.log('Проверена верстка SSR без клиентского JavaScript и изображений')
    return
  }
  await visit('/')
  const reviews = await fetch(site + '/api/v1/reviews').then(r => r.json())
  if (reviews.items.length > 1) {
    await run(() => document.getElementById('reviews-title').scrollIntoView({ behavior: 'instant' }))
    await waitFor(() => run((count) => {
      const section = document.querySelector('[aria-labelledby="reviews-title"]')
      if (section.innerText.includes('Отзыв 2 из ' + count)) return true
      // До гидратации видимый элемент еще не реагирует на клик
      section.querySelector('[aria-label="Следующий отзыв"]').click()
      return false
    }, reviews.items.length), 'листание отзывов')
    await run(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  }
  const links = await run(() => [...new Set([...document.links].filter(a => a.origin === location.origin).map(a => a.href))])
  for (const url of links) assert.equal((await fetch(url)).status, 200, url)
  await run(() => [...document.querySelectorAll('header button')].find(el => el.innerText.includes('Стать дилером')).click())
  await waitFor(() => run(() => document.activeElement?.closest('[role=dialog]') != null), 'фокус диалога')
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await waitFor(() => run(() => !document.querySelector('[role=dialog]')), 'Escape')

  await visit('/catalog')
  const paginated = await run(() => [...document.querySelectorAll('button')].some(el => el.innerText.includes('Показать еще')))
  if (paginated) {
    const nextPage = hold(url => url.pathname === '/api/v1/products' && url.searchParams.get('page') === '2')
    await run(() => [...document.querySelectorAll('button')].find(el => el.innerText.includes('Показать еще')).click())
    await nextPage.received
    await run(() => [...document.querySelectorAll('aside input[type=checkbox]')].find(el => !el.disabled).click())
    await waitFor(() => run(() => location.search && !document.body.innerText.includes('Загружаем')), 'смена фильтра')
    await nextPage.release()
    await sleep(250)
  }
  const matches = await run(async () => {
    const response = await fetch('/api/v1/products' + location.search).then(r => r.json())
    const actual = [...document.querySelectorAll('article a[href^="/product/"]')].map(a => a.pathname)
    return { actual, expected: response.items.map(item => '/product/' + item.slug) }
  })
  assert.deepEqual(matches.actual, matches.expected)

  await visit('/assembly')
  const search = value => run((query) => {
    const input = document.querySelector('input[type=search]')
    input.value = query
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.form.requestSubmit()
  }, value)
  await search('999999999')
  await waitFor(() => run(() => document.querySelector('#assembly-hint').innerText.includes('Артикул не найден')), 'нет схемы')
  for (const status of [429, 503]) {
    const path = '/api/v1/assembly-guides'
    const { response, message } = failures.get(path + status)
    respondOnce(path, response)
    await search(product.sku)
    await waitFor(() => run(text => document.querySelector('#assembly-hint').innerText.includes(text), message), 'поиск ' + status)
  }
  const missing = hold(url => url.searchParams.get('sku') === '999999999')
  await search('999999999')
  await missing.received
  await search(product.sku)
  await waitFor(() => run(() => document.querySelector('a[download]') != null), 'доступная схема')
  await missing.release()
  await sleep(250)
  assert(await run(sku => document.querySelector('a[download]')?.innerText.includes(sku), product.sku), 'Схема последнего запроса')

  for (const path of ['/contacts', '/partners', '/about', '/delivery', '/privacy']) await visit(path)
  await visit('/product/' + product.slug)
  await waitFor(() => run(() => document.querySelector('[aria-label^="Открыть фотографию"] img')?.naturalWidth > 0), 'фото товара')
  await run(() => [...document.querySelectorAll('button')].find(el => el.innerText.includes('Получить оптовую цену')).click())
  await waitFor(() => run(() => Boolean(document.querySelector('[role=dialog] form'))), 'форма прайса')
  assert(await run(() => document.querySelector('[role=dialog] form').innerText.includes('Заявка сохранится локально')))
  await run(() => {
    const form = document.querySelector('[role=dialog] form')
    for (const [type, value] of [['text', 'QA test'], ['tel', '9000000000']]) {
      const input = form.querySelector('input[type=' + type + ']')
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    form.querySelector('input[type=checkbox]').click()
  })
  for (const status of [503, 429]) {
    const path = '/api/v1/leads'
    const { response, message } = failures.get(path + status)
    respondOnce(path, response)
    await run(() => document.querySelector('[role=dialog] form').requestSubmit())
    await waitFor(() => run(text => document.querySelector('[role=dialog] [role=alert]')?.innerText.includes(text), message), 'форма ' + status)
    assert(await run(() => document.querySelector('[role=dialog] input[type=text]').value === 'QA test'))
  }
  await run(() => {
    const form = document.querySelector('[role=dialog] form')
    form.requestSubmit()
    form.requestSubmit()
  })
  await waitFor(() => run(() => document.body.innerText.includes('Тестовая заявка сохранена')), 'приём прайса')
  const files = (await readdir(journal)).filter(name => name.endsWith('.json'))
  assert.equal(files.length, 4)
  const record = JSON.parse(await readFile(join(journal, files.sort().at(-1)), 'utf8'))
  assert.equal(record.lead.productSlug, product.slug)
  assert(record.productName.includes(product.sku))
  assert.equal(record.delivery.telegram.status, 'skipped')
  assert.equal(record.delivery.email.status, 'skipped')
  console.log('Переходы, модалка, фильтры, поиск, заявка: OK')
}

const timeout = setTimeout(() => {
  for (const child of children) child.kill()
  process.exit(1)
}, 180_000)
try {
  if (staticLayout) {
    const site = await startNuxt('', journal, true)
    const { items } = await fetch(site + '/api/v1/products?perPage=1').then(r => r.json())
    await scenarios({ site, product: items[0] }, await openBrowser(site))
  } else {
    const server = await startSite()
    const failures = await checkFailures(server)
    if (!process.argv.includes('--api-only')) await scenarios(server, await openBrowser(server.site), failures)
  }
} finally {
  clearTimeout(timeout)
  for (const child of children.reverse()) {
    child.kill()
    child.unref()
  }
  await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}

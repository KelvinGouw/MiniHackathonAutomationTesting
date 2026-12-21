const path = require('node:path')
const { excel } = require('./data')

// Fungsi ini berjalan di halaman supaya tidak perlu 350 perjalanan Node -> browser.
async function fillForms(rows) {
  const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'
  const normalize = s => s.toLowerCase().replace(/[^a-z]/g, '')
  const keyOf = s => normalize(s).replace(/inputfield.*$/, '')
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))
  function fields(row) {
    const inputs = [...document.querySelectorAll('input')].filter(el =>
      visible(el) && !el.disabled && !el.readOnly && ['text','tel','number','search'].includes(el.type))
    const map = new Map()
    for (const input of inputs) {
      const names = [input.labels?.[0]?.innerText, input.getAttribute('aria-label'), input.placeholder]
      // Label dapat berpindah ke sisi mana pun di dalam pembungkus input.
      for (let el = input.parentElement; el && el.querySelectorAll('input').length === 1; el = el.parentElement) {
        names.push(el.innerText)
      }
      names.push(input.id, input.name)
      const key = names.filter(Boolean).map(keyOf).find(k => Object.hasOwn(row, k))
      if (key) {
        if (map.has(key)) return null
        map.set(key, input)
      }
    }
    return map.size === Object.keys(row).length ? map : null
  }

  for (const [i, row] of rows.entries()) {
    const deadline = performance.now() + 180000
    while (true) {
      if (performance.now() > deadline) throw Error('Form belum siap pada baris ' + (i+1))
      const submit = [...document.querySelectorAll('button,input[type=submit],a,[role=button],div,span')]
        .find(el => (el.childElementCount < 3 && /^(submit|submit form)$/i.test((el instanceof HTMLInputElement ? el.value : el.textContent).trim()))
          && visible(el) && !el.disabled)
      const map = fields(row)
      const popup = document.querySelector('dialog[open], [role=dialog][aria-modal=true], iframe[src*="recaptcha/api2/bframe"]')
      if ((!popup || !visible(popup)) && submit && map && [...map.values()].every(el => !el.value)) {
        submit.scrollIntoView({block:'nearest'})
        const box = submit.getBoundingClientRect()
        const top = document.elementFromPoint(box.x + box.width/2, box.y + box.height/2)
        if (top && (submit.contains(top) || top.contains(submit))) {
          for (const [key,input] of map) {
            setter.call(input, row[key])
            for (const type of ['input','change','blur']) input.dispatchEvent(new Event(type,{bubbles:true}))
          }
          await Promise.resolve()
          for (const [key,input] of map) {
            if (input.value !== row[key]) throw Error('Nilai berubah pada ' + key + ' baris ' + (i+1))
          }
          submit.click()
          break
        }
      }
      await nextFrame()
    }
    await nextFrame()
  }
}

async function form(page, dir, workbook) {
  await page.goto('https://www.theautomationchallenge.com/', {waitUntil:'domcontentloaded'})
  const start = page.getByRole('button',{name:/^start$/i})
  await start.waitFor()
  if (!workbook) {
    const pending = page.waitForEvent('download')
    await page.getByText(/Download Excel Spreadsheet/i).last().click()
    workbook = path.join(dir, 'challenge.xlsx')
    await (await pending).saveAs(workbook)
  }
  const rows = excel(workbook)
  console.log(rows.length + ' baris siap. Jika diminta, login dan selesaikan verifikasi di browser.')
  await start.click()
  const login = page.locator('input[type=password]:visible').first()
  const ready = page.getByText(/^submit$/i).filter({visible:true}).first()
  await login.or(ready).first().waitFor({timeout:2500}).catch(() => {})
  if (await login.isVisible()) {
    await login.waitFor({state:'hidden',timeout:180000})
    if (await start.isVisible() && !await ready.isVisible()) await start.click()
  }
  await page.evaluate(fillForms, rows)
  await page.getByText(/congratulations|your score|your accuracy|\d+(?:\.\d+)?\s*%.*(?:second|time)|challenge completed|\d+(?:\.\d+)?\s*seconds?\b/i)
    .filter({visible:true}).first().waitFor({timeout:30000})
}

module.exports = { form, fillForms }

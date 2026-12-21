const fs = require('node:fs')
const path = require('node:path')
const { invoice, csv, dateKey, powershell, header } = require('./data')

async function readTable(page) {
  const rows = []
  const table = page.locator('#tableSandbox tbody tr')
  while (true) {
    await table.first().locator('a[href]').waitFor()
    const batch = await table.evaluateAll(trs => trs.map(tr => ({
      position: Number(tr.cells[0].innerText),
      id: tr.cells[1].innerText.trim(),
      due: tr.cells[2].innerText.trim(),
      url: tr.cells[3].querySelector('a').href
    })))
    for (const item of batch) {
      if (item.position !== rows.length+1 || !item.id || rows.some(r=>r.id===item.id))
        throw Error('Urutan tabel berubah atau ID duplikat')
      rows.push(item)
    }
    const next = page.locator('#tableSandbox_next')
    if (!await next.count() || await next.evaluate(el =>
      !!el.closest('.disabled,[disabled],[aria-disabled=true]'))) break
    await next.click()
    await page.waitForFunction(id => document.querySelector('#tableSandbox tbody tr td:nth-child(2)')
      ?.innerText.trim() !== id, batch[0].id)
  }
  return rows
}

function extract(folder, rows) {
  const result = new Map()
  for (const scale of [2,1,3]) {
    if (result.size === rows.length) break
    const remaining = rows.filter(r => !result.has(r.id)).map(r => r.file).join(',')
    const text = powershell('ocr.ps1', folder, String(scale), remaining)
    fs.writeFileSync(path.join(folder,'ocr-' + scale + '.json'), JSON.stringify(text,null,2))
    for (const row of rows) {
      if (result.has(row.id)) continue
      try {
        result.set(row.id, invoice(text[row.file]))
      } catch (err) {
        console.warn(row.file, err.message)
      }
    }
  }
  if (result.size !== rows.length) throw Error('OCR belum valid. CSV tidak diunggah.')
  return rows.map(row => [row.id, row.due, ...result.get(row.id)])
}

async function ocr(page, dir) {
  await page.goto('https://rpachallengeocr.azurewebsites.net/', {waitUntil:'domcontentloaded'})
  const example = await page.locator('a[href*="example.csv"]').first().evaluate(a=>a.href)
  const reference = await page.request.get(example, {failOnStatusCode:true})
  if ((await reference.text()).split(/\r?\n/)[0] !== header) throw Error('Header contoh berubah')
  await page.getByRole('button',{name:/^start$/i}).click()
  await page.locator('#tableSandbox tbody tr a').first().waitFor()
  const rows = await readTable(page)
  const today = new Date().setHours(0,0,0,0)
  fs.writeFileSync(path.join(dir,'table.json'),JSON.stringify(rows,null,2))
  await Promise.all(rows.map(async row => {
    const response = await page.request.get(row.url,{failOnStatusCode:true, maxRetries:2})
    row.file = row.position + '.jpg'
    fs.writeFileSync(path.join(dir,row.file), await response.body())
    await response.dispose()
  }))
  const due = rows.filter(row => dateKey(row.due) <= today)
  console.log(rows.length + ' invoice, ' + due.length + ' jatuh tempo.')
  const file = path.join(dir,'result.csv')
  fs.writeFileSync(file, csv(extract(dir,due)))
  await page.locator('input[type=file]').first().setInputFiles(file)
  const status = page.getByText(/congrats|congratulations|failed|incorrect|try again|wrong data/i)
    .filter({visible:true}).first()
  // Sebagian versi memproses berkas langsung saat input berubah.
  const submit = page.locator('button:visible,input[type=submit]:visible')
    .filter({hasText:/^submit$/i}).or(page.locator('input[type=submit]:visible'))
  if (!await status.isVisible() && await submit.first().isVisible() && await submit.first().isEnabled())
    await submit.first().click()
  await status.waitFor({timeout:30000})
  console.log("Status halaman:",await status.innerText())
  if (!/congrats|congratulations/i.test(await status.innerText())) throw Error('CSV ditolak situs')
}
module.exports = { ocr, readTable, extract }

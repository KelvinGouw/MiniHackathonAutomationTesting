const {test,after} = require('node:test')
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const { excel, csv, dateKey, invoice, header } = require('./data')
const { fillForms } = require('./form')
const { ocr } = require('./invoices')
const path = require('node:path')
const fs = require('node:fs')
const sample = path.join(require('node:os').homedir(), 'Downloads')
const book = path.join(sample, 'challenge.xlsx')

async function localPage(t) {
  const browser = await chromium.launch({channel:'chrome', headless:true})
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  return page
}

const { saveReport } = require('./report')
const dir = path.resolve('output','tests',new Date().toISOString().replace(/[:.]/g,'-'))
fs.mkdirSync(dir,{recursive:true})
const started = performance.now()
const run = { started:new Date().toISOString(), tests:[], form:[], invoices:[], filter:[] }
const exists = file => fs.existsSync(file)
const example = path.join(sample, 'example.csv')
const samples = ['sample1.jpg','sample2.jpg'].map(f=>path.join(sample,f))

function scenario(name, execute, files=[]) {
  test(name, async t => {
    const entry = {name, status:'LULUS', detail:''}
    run.tests.push(entry)
    const start = performance.now()
    try {
      const missing = files.filter(f=>!exists(f)).map(f=>path.basename(f))
      if (missing.length) {
        entry.status = 'DILEWATI'
        entry.detail = 'Tidak ditemukan di Downloads — '+missing.join(', ')
        return t.skip(entry.detail)
      }
      await execute(t,entry)
    } catch (err) {
      entry.status = 'GAGAL'
      entry.error = err.message
      throw err
    } finally {
      entry.ms = Math.round(performance.now()-start)
      console.log('['+entry.status+'] '+name+' | '+entry.ms+' ms | '+entry.detail)
    }
  })
}
after(async () => {
  run.ms = Math.round(performance.now()-started)
  await saveReport(run,dir)
})

scenario('Urutan tanggal lintas tahun', (_,e) => {
  assert.ok(dateKey('31-12-2025') < dateKey('01-01-2026'))
  e.detail = '31-12-2025 lebih awal dari 01-01-2026'
})
scenario('Tanggal tidak valid', (_,e) => {
  assert.throws(() => dateKey('31-02-2026'), /Tanggal tidak valid/)
  e.detail = '31 Februari 2026 ditolak'
})
scenario('Validasi nilai tagihan', (_,e) => {
  assert.throws(() => invoice(['Aenean LLC','Invoice #284228','2019-06-28','100.00','20.00','130.00']), /Total/)
  e.detail = 'Total 130.00 ditolak karena 100.00 + 20.00 = 120.00'
})
scenario('CSV dengan koma dan tanda kutip', (_,e) => {
  assert.equal(csv([['A, "B"']]),header+'\r\n"A, ""B"""\r\n')
  e.detail = 'Tanda kutip ganda dan akhir baris CRLF sesuai'
})
scenario('Perbandingan dengan example.csv', (_,e) => {
  const contents = csv([['5jef1y8yx4t8yupbpo3fzg','25-02-2019','10021','13-02-2019','Sit Amet Corp.','1234.40'],
    ['g11rzk7loegnitbclwnh8k','06-04-2019','223543','30-01-2019','Aenean LLC','976.00']])
  const expected = fs.readFileSync(example)
  e.detail = 'Contoh '+expected.length+' byte, hasil '+Buffer.byteLength(contents)+' byte'
  assert.deepEqual(Buffer.from(contents),expected)
  e.detail += ' identik, termasuk header dan CRLF'
},[example])

scenario('Form dinamis dan dialog setelah baris 10', async (t,e) => {
  const page = await localPage(t)
  const rows = excel(book)
  await page.setContent('<main></main><button>Submit</button><dialog>Verifikasi simulasi</dialog>')
  await page.evaluate(() => {
    const labels = ['Company Name','Address','EIN','Sector','Automation Tool','Annual Saving','Date']
    window.sent = []
    window.dialogLog = []
    function render() {
      labels.push(labels.shift())
      const main = document.querySelector('main')
      main.innerHTML = labels.map((label,i)=>{
        const input = '<input id="random' + i + '">'
        return '<div>' + (i%2 ? input+label : label+input) + '</div>'
      }).join('')
    }
    document.querySelector('button').onclick = () => {
      if (document.querySelector("dialog").open) dialogLog.push("submit saat dialog aktif")
      sent.push(Object.fromEntries([...document.querySelectorAll('input')].map((el,i)=>
        [labels[i].toLowerCase().replaceAll(' ',''),el.value])))
      render()
      if (sent.length === 10) {
        const dialog = document.querySelector('dialog')
        dialog.showModal()
        dialogLog.push(sent.length)
        setTimeout(() => {dialogLog.push(sent.length); dialog.close()}, 100)
      }
    }
    render()
  })
  const start = performance.now()
  try {
    await page.evaluate(fillForms,rows)
  } finally {
    run.fillMs = Math.round(performance.now()-start)
    const actual = await page.evaluate(()=>sent)
    run.form = rows.map((expected,i) => ({row:i+1, expected, actual:actual[i] || {}}))
    const counts = Object.keys(rows[0]).map(key=>({
      kolom:key, cocok:run.form.filter(r=>r.expected[key]===r.actual[key]).length, total:rows.length
    }))
    console.table(counts)
    console.table(actual.filter((_,i)=>[0,9,49].includes(i)))
    const matches = counts.reduce((n,r)=>n+r.cocok,0)
    e.detail = actual.length+' kiriman, '+matches+'/'+(counts.length*rows.length)+' nilai cocok dalam '+run.fillMs+' ms'
  }
  assert.deepEqual(await page.evaluate(()=>sent),rows)
  assert.deepEqual(await page.evaluate(()=>dialogLog),[10,10])
  e.detail += '. Tidak ada kiriman selama dialog terbuka.'
},[book])

scenario('OCR, pagination, filter dan unggah lokal', async (t,e) => {
  const page = await localPage(t)
  const today = new Date().toLocaleDateString('en-GB').replaceAll('/','-')
  await page.route('**/*', route=>route.fulfill({contentType:'text/html',body:`
    <a href="example.csv">Download</a><button>START</button>
    <table id="tableSandbox"><tbody>
    <tr><td>1</td><td>abc</td><td>21-12-2000</td><td><a href="1.jpg">1</a></td></tr>
    <tr><td>2</td><td>def</td><td>21-12-2099</td><td><a href="2.jpg">2</a></td></tr>
    </tbody></table>
    <a id="tableSandbox_next" href="#">Next</a><input type="file">
    <h1 hidden>CONGRATS! (simulasi unggah lokal)</h1>
    <script>
      document.querySelector('#tableSandbox_next').onclick = function(){
        this.className='disabled'
        document.querySelector('tbody').innerHTML='<tr><td>3</td><td>ghi</td><td>${today}</td><td><a href="2.jpg">2</a></td></tr>'
      }
      document.querySelector('input').onchange=()=>document.querySelector('h1').hidden=false
    </script>`}))
  t.mock.method(page.request,'get',async url=>({
    text:async()=>fs.readFileSync(example,"utf8"),body:async()=>fs.readFileSync(samples[url.endsWith('1.jpg')?0:1]),dispose:async()=>{}
  }))
  const start = performance.now()
  await ocr(page,dir)
  run.ocrMs = Math.round(performance.now()-start)
  const uploaded = await page.locator('input').evaluate(el=>el.files[0].text())
  run.csv = uploaded
  const records = uploaded.trimEnd().split('\r\n').slice(1).map(r=>r.split(','))
  const table = JSON.parse(fs.readFileSync(path.join(dir,'table.json')))
  run.filter = table.map(r=>({
    id:r.id, due:r.due, reason:({abc:'Sudah lewat',def:'Belum jatuh tempo',ghi:'Hari ini'})[r.id],
    expected:r.id!=='def', actual:records.some(cols=>cols[0]===r.id)
  }))
  const expected = [
    ['abc','21-12-2000','11577','30-06-2019','Sit Amet Corp.','17310.00'],
    ['ghi',today,'284228','28-06-2019','Aenean LLC','1800.00']
  ]
  run.invoices = expected.map((values,i)=>({
    file:'sample'+(i+1)+'.jpg', expected:values, actual:records[i]||[]
  }))
  console.table(run.filter)
  console.table(records.map(cols=>Object.fromEntries(header.split(',').map((k,i)=>[k,cols[i]]))))
  e.detail = '2 halaman, '+table.length+' baris, '+records.length+' masuk CSV. Proses lokal '+run.ocrMs+' ms.'
  assert.deepEqual(table.map(r=>r.id),['abc','def','ghi'])
  assert.equal(uploaded,header+'\r\n'+expected.map(v=>v.join(',')).join('\r\n')+'\r\n')
  assert.equal(uploaded,fs.readFileSync(path.join(dir,'result.csv'),'utf8'))
},[...samples,example])

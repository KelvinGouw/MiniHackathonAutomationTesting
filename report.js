const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright-core')
const { header } = require('./data')

const esc = value => String(value ?? '—').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;')
const seconds = ms => ms==null ? '—' : (ms/1000).toFixed(3).replace('.',',')+' dtk'
const badge = state => `<span class="badge ${state}">${state}</span>`
const flag = ok => badge(ok?'LULUS':'GAGAL')
const names = {ein:'EIN',companyname:'Company Name',sector:'Sector',address:'Address',
  automationtool:'Automation Tool',annualsaving:'Annual Saving',date:'Date'}
function comparisons(labels,expected,actual) {
  return `<table><thead><tr><th>Kolom</th><th>Harapan</th><th>Aktual</th><th>Status</th></tr></thead><tbody>${Object.entries(labels).map(([k,name])=>
    `<tr><td>${esc(name)}</td><td>${esc(expected[k])}</td><td>${esc(actual[k])}</td><td>${flag(expected[k]===actual[k])}</td></tr>`).join('')}</tbody></table>`
}

function html(run,dir) {
  const {tests,form,invoices} = run
  const passed = tests.filter(t=>t.status==='LULUS').length
  const failed = tests.filter(t=>t.status==='GAGAL').length
  const skipped = tests.length-passed-failed
  const total = form.length*Object.keys(names).length
  const match = r => Object.keys(names).filter(k=>r.expected[k]===r.actual[k]).length
  const good = form.reduce((n,r)=>n+match(r),0)
  const invoiceCount = invoices.filter(r=>r.expected.slice(2).every((v,i)=>v===r.actual[i+2])).length
  const timestamp = new Date(run.started).toLocaleString('id-ID',{dateStyle:'long',timeStyle:'long'})
  const stat = (label,value,note)=>`<div><small>${label}</small><strong>${value}</strong><span>${note}</span></div>`
  const image = i => fs.readFileSync(path.join(dir,i===0?'1.jpg':'3.jpg')).toString('base64')
  return `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mini Hackathon · Hasil tes lokal</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f2f5f8;color:#182e42;font:15px/1.45 'Segoe UI',sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1216px;margin:auto;padding:30px 24px 60px}
header{background:#102d43;color:white;padding:26px 32px;border-radius:16px}
.top,nav,summary,.tools{display:flex;align-items:center;gap:16px;flex-wrap:wrap}.top,.tools{justify-content:space-between}
.top{color:#bdd5e2;font-size:14px}.top b,small{font-weight:700;letter-spacing:1.5px;text-transform:uppercase;font-size:12px}
.top b{color:#83e4ce}h1{font-size:35px;letter-spacing:-1px;margin:10px 0 2px}p{margin:0;color:#53697a}header p{color:#d9e6ee}
nav{margin-top:18px}a{color:#117061;font-weight:600;text-decoration:none}nav a{color:white;border-bottom:1px solid #76cbbd}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:18px 0}
.stats div,section{background:white;border:1px solid #dae3ea;border-radius:13px;padding:18px 22px}
.stats strong{display:block;font-size:29px;letter-spacing:-1px;margin:3px 0;color:#103a4f}
.stats span,small{color:#526879}.stats span{font-size:13px}
section{margin:16px 0;overflow:auto}h2{font-size:21px;margin:0 0 8px}h3{margin:0 0 8px;font-size:16px}
table{width:100%;border-collapse:collapse;font-size:14px;margin-top:12px}
th{text-align:left;background:#eef3f7;font-size:12px;color:#436075}td,th{padding:10px 12px;border-bottom:1px solid #e4ebee}
td:last-child{white-space:nowrap}tr:last-child td{border:0}
.badge{font-size:11px;font-weight:700;letter-spacing:.6px;padding:4px 9px;border-radius:6px;display:inline-block}
.LULUS{background:#dbf6ed;color:#086049}.GAGAL{background:#ffdfdc;color:#9d281d}.DILEWATI{background:#fff0d0;color:#83530d}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#102d43;color:#e7f7f8;border-radius:9px;padding:16px;font-size:14px}
.invoice{display:grid;grid-template-columns:185px 1fr;gap:22px;border-top:1px solid #dbe4e8;margin-top:18px;padding-top:18px}
img{width:100%;border:1px solid #dce3eb}details{border-top:1px solid #e2e9ef}summary{padding:11px 4px;cursor:pointer}
summary:before{content:'+';font-weight:bold;color:#157969}details[open] summary:before{content:'−'}summary b{margin-right:auto}
input,button{padding:9px 12px;font:inherit;border:1px solid #bacdd8;border-radius:7px;background:white;color:#153949}
button{cursor:pointer}.tools{margin:16px 0}footer{color:#526879;font-size:13px}
@media(max-width:850px){.stats{grid-template-columns:1fr 1fr}.invoice{display:block}img{width:140px}main{padding:10px}h1{font-size:27px}}
@media print{.tools,nav{display:none}section{overflow:visible}tr,.invoice,details{break-inside:avoid}*{print-color-adjust:exact}}
</style><main>
<header><div class="top"><b>Mini Hackathon &nbsp; / &nbsp; Automation Testing</b><span>${esc(timestamp)}</span></div>
<h1>Hasil pengujian lokal</h1><p>Form dan tabel dijalankan di Chrome dengan halaman simulasi. Skor dan waktu resmi hanya tersedia di situs challenge.</p>
<nav><a href="#cases">Skenario</a><a href="#ocr">Invoice &amp; CSV</a><a href="#form">Data formulir</a></nav></header>
<div class="stats">
${stat('Skenario',passed+' / '+tests.length,failed+' gagal · '+skipped+' dilewati')}
${stat('Nilai formulir',total?good+' / '+total:'—',form.length+' baris · '+seconds(run.fillMs))}
${stat('Invoice cocok',invoices.length?invoiceCount+' / '+invoices.length:'—','4 kolom OCR per invoice')}
${stat('Durasi tes',seconds(run.ms),'Termasuk persiapan dan validasi')}
</div>
<section id="cases"><h2>Hasil per skenario</h2>
<table><thead><tr><th>Status</th><th>Pengujian</th><th>Bukti pemeriksaan</th><th>Durasi</th></tr></thead>
<tbody>${tests.map(t=>`<tr><td>${badge(t.status)}</td><td><b>${esc(t.name)}</b></td><td>${esc(t.detail)}${t.error?'<pre>'+esc(t.error)+'</pre>':''}</td><td>${t.ms} ms</td></tr>`).join('')}</tbody></table></section>
<section id="ocr"><h2>Invoice dan CSV</h2>
${invoices.length ? `<p>Durasi alur lokal ${seconds(run.ocrMs)}. ID dan jatuh tempo berasal dari tabel simulasi. Empat kolom lainnya dibaca dari gambar dengan Windows OCR.</p>
<table><tr><th>ID</th><th>Jatuh tempo</th><th>Kondisi</th><th>Harapan</th><th>Aktual</th><th>Status</th></tr>
${run.filter.map(r=>`<tr><td>${esc(r.id)}</td><td>${esc(r.due)}</td><td>${r.reason}</td><td>${r.expected?'Masuk':'Lewati'}</td><td>${r.actual?'Masuk':'Lewati'}</td><td>${flag(r.expected===r.actual)}</td></tr>`).join('')}</table>
${invoices.map((r,i)=>`<div class="invoice"><div><img alt="${r.file}" src="data:image/jpeg;base64,${image(i)}"></div>
<div><h3>${r.file} · ${esc(r.expected[4])}</h3>${comparisons(header.split(','),r.expected,r.actual)}</div></div>`).join('')}
<h3>Isi berkas yang diterima formulir lokal</h3><pre>${esc(run.csv)}</pre>` : '<p>Belum ada hasil unggahan. Lihat status skenario OCR.</p>'}
</section>
<section id="form"><h2>Excel dan nilai yang diterima form</h2>
<p>Harapan diambil dari challenge.xlsx. Aktual direkam saat Submit ditekan. Buka baris untuk membandingkan tujuh nilai.</p>
<div class="tools"><input aria-label="Cari data" id="q" placeholder="Cari nama, EIN, alamat…"><label><input type="checkbox" id="diff"> Hanya yang berbeda</label>
<button id="expand">Buka semua</button><span id="count"></span></div>
${form.map(r=>`<details data-ok="${match(r)===7}" ${match(r)!==7||r.row===1?'open':''}><summary>${String(r.row).padStart(2,'0')}<b>${esc(r.expected.companyname)}</b>${match(r)} / 7 ${flag(match(r)===7)}</summary>
${comparisons(names,r.expected,r.actual)}</details>`).join('')}
</section>
<footer>Node.js ${process.version} · Playwright Core ${require('playwright-core/package.json').version} · Windows PowerShell · Windows OCR</footer>
</main>
<script>
const rows = [...document.querySelectorAll('details')]
const search = document.querySelector('#q'), diff = document.querySelector('#diff'), expand = document.querySelector('#expand')
function update(){
  for (const row of rows) row.hidden = (diff.checked && row.dataset.ok==='true') || !row.textContent.toLowerCase().includes(search.value.trim().toLowerCase())
  document.querySelector('#count').textContent = rows.filter(r=>!r.hidden).length+' dari '+rows.length+' baris'
}
search.oninput = diff.onchange = update
expand.onclick = () => {
  const open = expand.textContent==='Buka semua'
  for(const row of rows) row.open = open
  expand.textContent = open?'Tutup semua':'Buka semua'
}
update()
</script></html>`
}

async function saveReport(run,dir) {
  const file = path.join(dir,'laporan.html')
  fs.writeFileSync(path.join(dir,'hasil.json'),JSON.stringify(run,null,2))
  fs.writeFileSync(file,html(run,dir))
  fs.copyFileSync(file,path.resolve('output','laporan.html'))
  console.log('\nLaporan HTML | '+file+'\nData lengkap | '+path.join(dir,'hasil.json'))
  const browser = await chromium.launch({channel:'chrome',headless:true})
  try {
    const page = await browser.newPage({viewport:{width:1280,height:960}})
    await page.goto(require('node:url').pathToFileURL(file).href)
    const bottom = await page.locator('#cases').evaluate(el=>Math.ceil(el.getBoundingClientRect().bottom)+20)
    await page.screenshot({path:path.join(dir,'ringkasan.png'),clip:{x:0,y:0,width:1280,height:bottom},fullPage:true})
    await page.locator('#ocr').screenshot({path:path.join(dir,'invoice.png')})
    if (run.form.length) {
      const rows = page.locator('details')
      await page.locator('#q').fill(run.form[0].expected.companyname)
      if (!await rows.first().isVisible()) throw Error('Pencarian laporan gagal')
      await page.locator('#form').screenshot({path:path.join(dir,'form.png')})
      await page.locator('#q').fill('')
    }
    await page.locator('#diff').check()
    const mismatches = run.form.filter(r=>Object.keys(names).some(k=>r.expected[k]!==r.actual[k])).length
    if(await page.locator('details:visible').count()!==mismatches) throw Error('Filter laporan tidak sesuai')
    console.log('Bukti visual | '+path.join(dir,'ringkasan.png'))
  } finally { await browser.close() }
}
module.exports = {saveReport}

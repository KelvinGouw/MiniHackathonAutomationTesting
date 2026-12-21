const { execFileSync } = require('node:child_process')
const path = require('node:path')

function powershell(script, ...args) {
  const result = execFileSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-File', path.join(__dirname, script), ...args
  ], { encoding: 'utf8', windowsHide: true })
  return JSON.parse(result)
}

function excel(file) {
  const columns = {
    ein: 'employer_identification_number', companyname: 'company_name',
    sector: 'sector', address: 'company_address', automationtool: 'automation_tool',
    annualsaving: 'annual_automation_saving', date: 'date_of_first_project'
  }
  const rows = powershell('excel.ps1', path.resolve(file))
  if (rows.length !== 50) throw Error('Diperlukan 50 baris Excel')
  return rows.map((row, i) => Object.fromEntries(Object.entries(columns).map(([key, column]) => {
    if (!row[column]?.trim()) throw Error('Sel kosong ' + column + ' baris ' + (i + 2))
    return [key, row[column]]
  })))
}

function dateKey(value) {
  const [d,m,y] = value.split('-').map(Number)
  const dt = new Date(y, m-1, d)
  if (!/^\d\d-\d\d-\d{4}$/.test(value) || dt.getDate() !== d || dt.getMonth() !== m-1)
    throw Error('Tanggal tidak valid ' + value)
  return dt.getTime()
}

function invoice(lines) {
  const text = lines.join('\n')
  const company = /sit\s*amet\s*corp/i.test(text) ? 'Sit Amet Corp.' :
    /aenean\s*llc/i.test(text) ? 'Aenean LLC' : null
  const number = text.match(/#\s*(\d{4,8})\b/)?.[1]
  const iso = text.match(/\b(20\d\d)\s*-\s*(\d\d)\s*-\s*(\d\d)\b/)
  const us = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),?\s+(20\d\d)/i)
  const pad = n => String(n).padStart(2,'0')
  let date
  if (iso) date = [iso[3],iso[2],iso[1]].join('-')
  if (us) {
    const month = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(us[1].toLowerCase()) + 1
    date = [pad(us[2]),pad(month),us[3]].join('-')
  }
  if (!company || !number || !date) throw Error('Nama, nomor, atau tanggal invoice tidak terbaca')
  dateKey(date)
  // Kedua desain mencetak subtotal, pajak, dan total di bagian akhir.
  const amounts = [...text.matchAll(/\b\d+(?:,\d{3})*\.\d{2}\b/g)].map(m => Number(m[0].replace(/[,.]/g,'')))
  const [sub, tax, total] = amounts.slice(-3)
  if (sub + tax !== total || total === undefined) throw Error('Total OCR tidak cocok dengan subtotal + pajak')
  return [number, date, company, (total / 100).toFixed(2)]
}

const header = 'ID,DueDate,InvoiceNo,InvoiceDate,CompanyName,TotalDue'
function csv(records) {
  return [header, ...records.map(row => row.map(v => /[",\r\n]/.test(v) ?
    '"' + v.replaceAll('"','""') + '"' : v).join(',')), ''].join('\r\n')
}
module.exports = { excel, dateKey, invoice, csv, powershell, header }

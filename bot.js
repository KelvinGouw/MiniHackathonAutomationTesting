const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const { form } = require('./form')
const { ocr } = require('./invoices')

async function main() {
  const [mode, workbook] = process.argv.slice(2)
  if (!['form','ocr'].includes(mode)) throw Error('Pilih node bot.js form [file.xlsx] atau node bot.js ocr')
  const dir = path.resolve('output', mode + '-' + new Date().toISOString().replace(/[:.]/g,'-'))
  fs.mkdirSync(dir,{recursive:true})
  const browser = await chromium.launch({headless:false, channel:process.env.BROWSER_CHANNEL || 'chrome'})
  try {
    const page = await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true})
    page.setDefaultTimeout(25000)
    let name = 'diagnostic'
    try {
      if (mode === 'form') await form(page,dir,workbook)
      else await ocr(page,dir)
      name = 'result'
    } finally {
      if (!page.isClosed()) {
        await page.waitForTimeout(900)
        await page.screenshot({path:path.join(dir,name+'.png'),fullPage:true})
        const text = await page.locator('body').innerText()
        fs.writeFileSync(path.join(dir,'page.txt'),text)
        console.log(text.slice(-450))
        console.log('Berkas tersimpan di',dir)
      }
    }
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })

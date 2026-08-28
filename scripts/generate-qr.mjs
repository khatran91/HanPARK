import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import QRCode from 'qrcode'

const spots = [
  { code: '1024', name: 'Lý Thường Kiệt', address: '54 Lý Thường Kiệt · Hoàn Kiếm' },
  { code: '2208', name: 'Tràng Tiền', address: '18 Tràng Tiền · Hoàn Kiếm' },
  { code: '3106', name: 'Nguyễn Du', address: '72 Nguyễn Du · Hai Bà Trưng' },
]

const baseFlagIndex = process.argv.indexOf('--base-url')
const baseUrl = (
  baseFlagIndex >= 0 ? process.argv[baseFlagIndex + 1] : process.env.HANPARK_BASE_URL
) || 'http://172.20.10.2:4173/'

let parsedBase
try {
  parsedBase = new URL(baseUrl)
} catch {
  throw new Error(`Invalid base URL: ${baseUrl}`)
}

const outputDirectory = resolve('public/qr')
await mkdir(outputDirectory, { recursive: true })

function escapeXml(value) {
  return value.replace(/[<>&"']/g, (character) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
  })[character])
}

function createPoleSvg(spot, targetUrl) {
  const qr = QRCode.create(targetUrl, { errorCorrectionLevel: 'H' })
  const size = qr.modules.size
  const cardWidth = 1200
  const cardHeight = 1680
  const qrSize = 920
  const qrX = 140
  const qrY = 360
  const cell = qrSize / size
  const modules = []

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (!qr.modules.get(row, column)) continue
      modules.push(`<rect x="${(qrX + column * cell).toFixed(3)}" y="${(qrY + row * cell).toFixed(3)}" width="${(cell + 0.16).toFixed(3)}" height="${(cell + 0.16).toFixed(3)}"/>`)
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${cardHeight}" viewBox="0 0 ${cardWidth} ${cardHeight}" role="img" aria-labelledby="title desc">
  <title id="title">HanPark QR ${spot.code}</title>
  <desc id="desc">Quét để thanh toán đỗ xe tại ${escapeXml(spot.name)}</desc>
  <rect width="1200" height="1680" rx="64" fill="#f7f4ed"/>
  <rect width="1200" height="282" rx="64" fill="#173f35"/>
  <rect y="218" width="1200" height="64" fill="#173f35"/>
  <rect x="76" y="66" width="112" height="112" rx="28" fill="#fffefa"/>
  <text x="132" y="148" text-anchor="middle" font-family="Arial, sans-serif" font-size="80" font-weight="800" fill="#173f35">P</text>
  <circle cx="182" cy="174" r="18" fill="#ff725e"/>
  <text x="224" y="126" font-family="Arial, sans-serif" font-size="60" font-weight="800" fill="#fffefa">HanPark</text>
  <text x="224" y="176" font-family="Arial, sans-serif" font-size="25" font-weight="700" letter-spacing="5" fill="#bdd2c9">QUÉT ĐỂ ĐỖ XE</text>
  <rect x="90" y="310" width="1020" height="1020" rx="38" fill="#ffffff"/>
  <g fill="#173f35">${modules.join('')}</g>
  <text x="600" y="1402" text-anchor="middle" font-family="Arial, sans-serif" font-size="29" font-weight="700" letter-spacing="4" fill="#5f726b">MÃ Ô ĐỖ</text>
  <text x="600" y="1492" text-anchor="middle" font-family="Arial, sans-serif" font-size="76" font-weight="800" letter-spacing="9" fill="#173f35">${spot.code}</text>
  <text x="600" y="1555" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" font-weight="700" fill="#173f35">${escapeXml(spot.name)}</text>
  <text x="600" y="1604" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" fill="#667770">${escapeXml(spot.address)}</text>
  <text x="600" y="1651" text-anchor="middle" font-family="Arial, sans-serif" font-size="21" font-weight="700" fill="#a04f41">Ô TÔ CON · TỐI ĐA 2 GIỜ · MỖI 15 PHÚT</text>
</svg>`
}

const manifest = []
for (const spot of spots) {
  const target = new URL(parsedBase)
  target.searchParams.set('code', spot.code)
  target.searchParams.set('source', 'pole')
  const targetUrl = target.toString()

  await QRCode.toFile(resolve(outputDirectory, `qr-${spot.code}.png`), targetUrl, {
    width: 1400,
    margin: 4,
    errorCorrectionLevel: 'H',
    color: { dark: '#173F35', light: '#FFFFFF' },
  })
  await writeFile(resolve(outputDirectory, `pole-${spot.code}.svg`), createPoleSvg(spot, targetUrl), 'utf8')
  manifest.push({ ...spot, targetUrl, png: `qr-${spot.code}.png`, poleSvg: `pole-${spot.code}.svg` })
}

await writeFile(resolve(outputDirectory, 'manifest.json'), `${JSON.stringify({ generatedAt: new Date().toISOString(), baseUrl: parsedBase.toString(), spots: manifest }, null, 2)}\n`, 'utf8')

console.log(`Generated ${spots.length} HanPark QR sets in ${outputDirectory}`)
console.log(`Base URL: ${parsedBase.toString()}`)

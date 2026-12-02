// 生成多尺寸本地 SVG 演示图片到 public/images/
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images')
mkdirSync(outDir, { recursive: true })

const photos = [
  { name: 'mountain', hueA: 210, hueB: 280, ratio: 3 / 2 },
  { name: 'forest', hueA: 120, hueB: 180, ratio: 3 / 2 },
  { name: 'desert', hueA: 30, hueB: 50, ratio: 3 / 2 },
  { name: 'ocean', hueA: 190, hueB: 230, ratio: 3 / 2 },
  { name: 'sunset', hueA: 340, hueB: 20, ratio: 3 / 2 },
  { name: 'night', hueA: 250, hueB: 300, ratio: 3 / 2 },
]

const widths = [480, 960, 1600]

function svg(name, width, height, hueA, hueB) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="hsl(${hueA} 60% 45%)"/>
      <stop offset="1" stop-color="hsl(${hueB} 65% 30%)"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#g)"/>
  <circle cx="${width * 0.7}" cy="${height * 0.3}" r="${height * 0.18}" fill="hsl(${hueB} 80% 70% / 0.5)"/>
  <path d="M0 ${height} L${width * 0.3} ${height * 0.45} L${width * 0.55} ${height * 0.8} L${width * 0.8} ${height * 0.4} L${width} ${height * 0.7} L${width} ${height} Z" fill="hsl(${hueA} 50% 22% / 0.85)"/>
  <text x="${width / 2}" y="${height / 2}" text-anchor="middle" font-family="monospace" font-size="${Math.round(height / 10)}" fill="#ffffffcc">${name} ${width}x${height}</text>
</svg>
`
}

for (const p of photos) {
  for (const w of widths) {
    const h = Math.round(w / p.ratio)
    writeFileSync(join(outDir, `${p.name}-${w}.svg`), svg(p.name, w, h, p.hueA, p.hueB))
  }
}
console.log(`generated ${photos.length * widths.length} images in ${outDir}`)

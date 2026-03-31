import sharp from 'sharp'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const src = join(root, 'public', 'pwa-source.svg')

const svg = readFileSync(src)

for (const size of [192, 512]) {
  const out = join(root, 'public', `pwa-${size}.png`)
  await sharp(svg).resize(size, size).png().toFile(out)
  console.log('wrote', out)
}

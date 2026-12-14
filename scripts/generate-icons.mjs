// 由 docs/design 的 SVG 產生 public/icons 的 PNG：npm run icons
import sharp from 'sharp'

const rounded = 'docs/design/app-icon.svg'
// 滿版方形、主體縮在安全區內：Android 會裁成各種形狀
const maskable = 'docs/design/app-icon-maskable.svg'
// 滿版方形：iPhone 會自己加圓角，不能有透明的地方
const ios = 'docs/design/app-icon-ios.svg'

const outputs = [
  [rounded, 96, 'favicon-96'],
  [rounded, 192, 'icon-192'],
  [rounded, 512, 'icon-512'],
  [maskable, 512, 'icon-maskable-512'],
  [ios, 180, 'apple-touch-icon'],
]

for (const [source, size, name] of outputs) {
  await sharp(source, { density: 144 }).resize(size, size).png().toFile(`public/icons/${name}.png`)
}

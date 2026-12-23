import {tr} from './language.js'

const style = getComputedStyle(document.documentElement)
export const silenceLabel = () => tr('音が聴こえない|No sound detected.')

export function silenceImage() {
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 900
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 1600, 900)
  ctx.fillStyle = style.getPropertyValue('--ink')
  ctx.font = '600 104px ' + style.getPropertyValue('--serif')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(silenceLabel(), 800, 450, 1312)
  return canvas.toDataURL('image/png')
}

export async function captioned(image, title, url) {
  await image.decode()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const w = image.naturalWidth, h = image.naturalHeight
  const scale = Math.min(1, w / 1100)
  const font = 42 * scale + 'px ' + style.getPropertyValue('--serif')
  const small = 24 * scale + 'px ' + style.fontFamily
  const credit = 'Sonus Pictus: ' + url
  ctx.font = font
  const chars = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter().segment(title), s => s.segment) : Array.from(title)
  const lines = ['']
  for (const char of chars) {
    const i = lines.length - 1
    if (lines[i] && ctx.measureText(lines[i] + char).width > w * .6) lines.push(char)
    else lines[i] += char
  }
  const widths = lines.map(line => ctx.measureText(line).width)
  ctx.font = small
  const x = Math.max(30*scale, w - 56*scale - Math.max(...widths, ctx.measureText(credit).width))
  canvas.width = w
  canvas.height = h + Math.ceil((88 + 58 * lines.length) * scale)
  ctx.drawImage(image, 0, 0)
  ctx.beginPath()
  ctx.rect(0, h, w, canvas.height-h)
  ctx.clip()
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, h, w, canvas.height-h)
  ctx.fillStyle = style.getPropertyValue('--ink')
  ctx.font = font
  lines.forEach((line,i) => ctx.fillText(line, x, h + (66 + 58*i)*scale, w-x-30*scale))
  ctx.font = small
  ctx.fillStyle = '#696969'
  ctx.fillText(credit, x+2*scale, canvas.height-34*scale, w-x-32*scale)
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw Error('PNG encoding failed')
  return blob
}

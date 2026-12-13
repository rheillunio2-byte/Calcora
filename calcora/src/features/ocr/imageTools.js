// Rotates / crops an image on a canvas before recognition and caps its size to protect memory.
// Browser-only (needs canvas); the OCR panel falls back to the original file when it is unavailable.
const MAX_SIDE = 2200

export async function prepareImage(file, { rotation = 0, crop = { top: 0, right: 0, bottom: 0, left: 0 } } = {}) {
  const untouched = rotation % 360 === 0 && !crop.top && !crop.right && !crop.bottom && !crop.left
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file
  const bmp = await createImageBitmap(file)
  try {
    if (untouched && Math.max(bmp.width, bmp.height) <= MAX_SIDE) return file
    const sx = Math.round((bmp.width * crop.left) / 100), sy = Math.round((bmp.height * crop.top) / 100)
    const sw = Math.max(1, Math.round(bmp.width * (1 - (crop.left + crop.right) / 100))), sh = Math.max(1, Math.round(bmp.height * (1 - (crop.top + crop.bottom) / 100)))
    const scale = Math.min(1, MAX_SIDE / Math.max(sw, sh))
    const w = Math.round(sw * scale), h = Math.round(sh * scale)
    const turned = rotation % 180 !== 0
    const canvas = document.createElement('canvas')
    canvas.width = turned ? h : w; canvas.height = turned ? w : h
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate((rotation * Math.PI) / 180)
    ctx.drawImage(bmp, sx, sy, sw, sh, -w / 2, -h / 2, w, h)
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'))
    canvas.width = canvas.height = 0 // release the pixel buffer
    return blob || file
  } finally { bmp.close?.() }
}

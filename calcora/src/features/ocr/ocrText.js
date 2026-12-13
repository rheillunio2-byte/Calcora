// Cleans raw Tesseract output into text a person can review. It only normalises symbols that are
// unambiguous; it never guesses digits or letters, so recognition errors stay visible to the user.
export function cleanOcrText(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/[–—−]/g, '-')
    .replace(/[ \t]+/g, ' ')
    .split('\n').map((l) => l.trim()).filter(Boolean).join('\n')
}

export const OCR_LIMITS = { maxBytes: 8 * 1024 * 1024, types: ['image/png', 'image/jpeg', 'image/webp', 'image/bmp'] }

export function validateImageFile(file) {
  if (!file) return 'No file selected.'
  if (!OCR_LIMITS.types.includes(file.type)) return 'Unsupported file type. Please choose a PNG, JPG, WEBP or BMP image.'
  if (file.size > OCR_LIMITS.maxBytes) return `This image is ${(file.size / 1048576).toFixed(1)} MB. Please use an image under ${OCR_LIMITS.maxBytes / 1048576} MB.`
  if (file.size === 0) return 'This file is empty.'
  return null
}

export function lineCount(text) { return String(text || '').split('\n').filter((l) => l.trim()).length }

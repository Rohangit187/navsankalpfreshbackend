const multer     = require('multer')
const path       = require('path')
const sharp      = require('sharp')
const cloudinary = require('cloudinary').v2

// ── Cloudinary config ─────────────────────────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

// ── Multer (memory storage, 20MB accept limit) ────────────────
const storage    = multer.memoryStorage()
const ALLOWED_EXTS  = ['.jpg', '.jpeg', '.png', '.webp']
const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp']
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase()
  if (ALLOWED_EXTS.includes(ext) && ALLOWED_MIMES.includes(file.mimetype)) cb(null, true)
  else cb(new Error('Only jpg, jpeg, png, webp images are allowed'), false)
}
const upload      = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 }, fileFilter })
const uploadLarge = upload

// ── Compression presets ───────────────────────────────────────
const PRESETS = {
  listings: { width: 1200, height: 900, quality: 82 },
  offers:   { width: 800,  height: 533, quality: 85 },
  default:  { width: 1200, height: 900, quality: 80 },
}

// ── Upload to Cloudinary ──────────────────────────────────────
const uploadToStorage = async (file, folder = 'listings') => {
  const preset = PRESETS[folder] || PRESETS.default

  const compressed = await sharp(file.buffer)
    .resize(preset.width, preset.height, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: preset.quality })
    .toBuffer()

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `navsankalp/${folder}`, resource_type: 'image', format: 'webp' },
      (err, result) => {
        if (err) reject(err)
        else resolve(result.secure_url)
      }
    )
    stream.end(compressed)
  })
}

const deleteFromStorage = async (url) => {
  try {
    // Extract public_id from URL: .../navsankalp/listings/abc123.webp → navsankalp/listings/abc123
    const match = url.match(/\/navsankalp\/(.+)\.\w+$/)
    if (match) await cloudinary.uploader.destroy(`navsankalp/${match[1]}`)
  } catch (err) {
    console.error('Cloudinary delete failed:', err.message)
  }
}

module.exports = { upload, uploadLarge, uploadToStorage, deleteFromStorage }

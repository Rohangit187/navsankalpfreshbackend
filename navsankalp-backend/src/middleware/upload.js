const multer     = require('multer')
const path       = require('path')
const sharp      = require('sharp')
const cloudinary = require('cloudinary').v2

// ── Provider switch ───────────────────────────────────────────
// Set STORAGE_PROVIDER=r2 in .env for production (Cloudflare R2)
// Default = cloudinary (easier for dev, no bucket setup needed)
const PROVIDER = process.env.STORAGE_PROVIDER || 'cloudinary'

// ── Cloudinary config ─────────────────────────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

// ── R2 config (lazy — only loaded if provider = r2) ───────────
let r2, PutObjectCommand, DeleteObjectCommand
if (PROVIDER === 'r2') {
  const { S3Client, PutObjectCommand: P, DeleteObjectCommand: D } = require('@aws-sdk/client-s3')
  PutObjectCommand    = P
  DeleteObjectCommand = D
  r2 = new S3Client({
    region:   'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId:     process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
  })
}

// ── Multer (memory storage, 20MB accept limit) ────────────────
const storage    = multer.memoryStorage()
const fileFilter = (req, file, cb) => {
  const allowed = ['.jpg', '.jpeg', '.png', '.webp']
  const ext     = path.extname(file.originalname).toLowerCase()
  if (allowed.includes(ext)) cb(null, true)
  else cb(new Error('Only jpg, jpeg, png, webp allowed'), false)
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
const uploadToCloudinary = async (file, folder = 'listings') => {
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

const deleteFromCloudinary = async (url) => {
  try {
    // Extract public_id from URL: .../navsankalp/listings/abc123.webp → navsankalp/listings/abc123
    const match = url.match(/\/navsankalp\/(.+)\.\w+$/)
    if (match) await cloudinary.uploader.destroy(`navsankalp/${match[1]}`)
  } catch (err) {
    console.error('Cloudinary delete failed:', err.message)
  }
}

// ── Upload to R2 ──────────────────────────────────────────────
const crypto = require('crypto')

const uploadToR2 = async (file, folder = 'listings') => {
  const preset = PRESETS[folder] || PRESETS.default

  const compressed = await sharp(file.buffer)
    .resize(preset.width, preset.height, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: preset.quality })
    .toBuffer()

  const key = `${folder}/${crypto.randomUUID()}.webp`
  await r2.send(new PutObjectCommand({
    Bucket:      process.env.R2_BUCKET_NAME,
    Key:         key,
    Body:        compressed,
    ContentType: 'image/webp',
  }))
  return `${process.env.R2_PUBLIC_URL}/${key}`
}

const deleteFromR2 = async (url) => {
  try {
    const key = url.replace(`${process.env.R2_PUBLIC_URL}/`, '')
    await r2.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: key }))
  } catch (err) {
    console.error('R2 delete failed:', err.message)
  }
}

// ── Unified exports (caller never knows which provider) ───────
const uploadToStorage  = PROVIDER === 'r2' ? uploadToR2        : uploadToCloudinary
const deleteFromStorage = PROVIDER === 'r2' ? deleteFromR2      : deleteFromCloudinary

module.exports = { upload, uploadLarge, uploadToR2: uploadToStorage, deleteFromR2: deleteFromStorage }

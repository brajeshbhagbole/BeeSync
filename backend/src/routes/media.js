const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const router = express.Router();
const uploadDirectory = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (req, file, callback) => {
    const mediaId = String(req.body.media_id || '');
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(mediaId)) { const error = new Error('media_id is invalid'); error.status = 400; return callback(error); }
    const extension = file.mimetype === 'image/png' ? '.png' : file.mimetype === 'image/webp' ? '.webp' : '.jpg';
    callback(null, `${mediaId}${extension}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      const error = new Error('Only JPEG, PNG, and WebP photos are accepted'); error.status = 415; return callback(error);
    }
    callback(null, true);
  },
});

router.post('/', upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'photo is required' });
  const pathOnServer = `/uploads/${encodeURIComponent(req.file.filename)}`;
  res.status(200).json({
    media_id: req.body.media_id,
    path: pathOnServer,
    size_bytes: req.file.size,
    content_type: req.file.mimetype,
  });
});

module.exports = { router, uploadDirectory };

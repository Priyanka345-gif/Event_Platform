const multer = require('multer');
const cloudinary = require('cloudinary').v2;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(png|jpeg|webp)$/.test(file.mimetype)),
});

const uploadImage = (file, folder) => new Promise((resolve, reject) => {
  cloudinary.uploader
    .upload_stream({ folder }, (err, res) => (err ? reject(err) : resolve(res.secure_url)))
    .end(file.buffer);
});

module.exports = { upload, uploadImage };

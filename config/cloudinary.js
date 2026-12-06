const cloudinary = require('cloudinary').v2;
const multer = require('multer');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

const uploadToCloudinary = (fileBuffer, mimetype = 'image/jpeg') => {
  return new Promise((resolve, reject) => {
    // Fallback if demo credentials are still in .env
    if (!process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME === 'demo_cloud') {
      const base64 = fileBuffer.toString('base64');
      return resolve({ secure_url: `data:${mimetype};base64,${base64}` });
    }

    const stream = cloudinary.uploader.upload_stream(
      { folder: 'sahulat_provider_docs', resource_type: 'auto' },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    stream.end(fileBuffer);
  });
};

module.exports = { upload, uploadToCloudinary };

const { cloudinary, isConfigured } = require('../config/cloudinary');
const { AppError } = require('../utils/errors');

function uploadPosterBuffer(buffer, folder = 'imovies/posters') {
  if (!isConfigured) {
    throw new AppError(
      'Cloudinary is not configured. Provide CLOUDINARY_* keys in server/.env or leave posterUrl blank to use built-in procedural posters.',
      503,
      'CLOUDINARY_NOT_CONFIGURED'
    );
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ width: 700, height: 1050, crop: 'limit', quality: 'auto' }],
      },
      (err, result) => {
        if (err) return reject(err);
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
    stream.end(buffer);
  });
}

module.exports = { uploadPosterBuffer, isCloudinaryConfigured: isConfigured };

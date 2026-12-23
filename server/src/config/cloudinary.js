const cloudinary = require('cloudinary').v2;
const env = require('./env');

if (env.hasCloudinary) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

module.exports = {
  cloudinary,
  isConfigured: env.hasCloudinary,
};

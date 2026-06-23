// Load Cloudinary for hosted property images.
const cloudinary = require('cloudinary').v2;

// Read image hosting credentials from the environment.
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_KEY,
    api_secret: process.env.CLOUDINARY_SECRET,
    secure: true
});

// Export the raw Cloudinary client used by image processing and templates.
module.exports = {
    cloudinary
};

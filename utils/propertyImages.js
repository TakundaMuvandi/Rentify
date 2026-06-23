// Load upload, compression, Cloudinary, and error helpers.
const multer = require('multer');
const { cloudinary } = require('../cloudinary');
const ExpressError = require('./ExpressError');

// Keep upload limits centralized for routes and controllers.
const MAX_PROPERTY_IMAGES = 8;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_SOURCE_BYTES = 4 * 1024 * 1024;
let sharpModule;

const getSharp = () => {
    if (!sharpModule) {
        sharpModule = require('sharp');
    }

    return sharpModule;
};

const getUploadFormat = file => {
    const mimeFormat = file.mimetype.split('/')[1];

    if (mimeFormat === 'jpeg') {
        return 'jpg';
    }

    return mimeFormat;
};

// Accept image files into memory so they can be compressed before upload.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_SOURCE_BYTES,
        files: MAX_PROPERTY_IMAGES
    },
    fileFilter: (req, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
            return cb(new ExpressError('Please upload an image file.', 400));
        }
        cb(null, true);
    }
});

// Convert multer errors into user-friendly validation messages.
const uploadPropertyImages = (req, res, next) => {
    upload.array('images', MAX_PROPERTY_IMAGES)(req, res, error => {
        if (!error) {
            return next();
        }

        if (error.code === 'LIMIT_FILE_SIZE') {
            return next(new ExpressError('Images must be prepared by your browser before upload. Choose a smaller image and try again.', 400));
        }

        if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
            return next(new ExpressError(`Choose no more than ${MAX_PROPERTY_IMAGES} images at a time.`, 400));
        }

        next(error);
    });
};

// Resize and compress one source file until it fits the hosted image limit.
const compressImage = async file => {
    let sharp;

    try {
        sharp = getSharp();
    } catch (error) {
        if (file.size <= MAX_IMAGE_BYTES) {
            return {
                buffer: file.buffer,
                format: getUploadFormat(file)
            };
        }

        throw new ExpressError(`"${file.originalname}" is too large. Image compression is temporarily unavailable, so choose an image under 5 MB.`, 400);
    }

    try {
        const metadata = await sharp(file.buffer).metadata();
        const largestSide = Math.max(metadata.width || 0, metadata.height || 0);
        let maxDimension = Math.min(largestSide || 2560, 2560);
        let quality = 82;

        for (let attempt = 0; attempt < 12; attempt += 1) {
            const compressed = await sharp(file.buffer, { failOn: 'none' })
                .rotate()
                .resize({
                    width: maxDimension,
                    height: maxDimension,
                    fit: 'inside',
                    withoutEnlargement: true
                })
                .webp({ quality, effort: 5 })
                .toBuffer();

            if (compressed.length <= MAX_IMAGE_BYTES) {
                return {
                    buffer: compressed,
                    format: 'webp'
                };
            }

            if (quality > 50) {
                quality -= 8;
            } else {
                maxDimension = Math.max(800, Math.floor(maxDimension * 0.8));
            }
        }
    } catch (error) {
        throw new ExpressError(`"${file.originalname}" is not a supported or valid image.`, 400);
    }

    throw new ExpressError(`"${file.originalname}" could not be reduced to 5 MB.`, 400);
};

// Stream a compressed image buffer to Cloudinary and return stored metadata.
const uploadBuffer = file => new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
        folder: 'Rentify',
        resource_type: 'image',
        format: file.format
    }, (error, result) => {
        if (error) {
            return reject(error);
        }

        resolve({
            path: result.secure_url,
            filename: result.public_id,
            size: result.bytes
        });
    });

    stream.end(file.buffer);
});

// Compress and upload each selected image, cleaning up partial uploads on failure.
const processPropertyImages = async (req, res, next) => {
    const uploadedFiles = [];

    try {
        for (const file of req.files || []) {
            const compressed = await compressImage(file);
            uploadedFiles.push(await uploadBuffer(compressed));
        }

        req.files = uploadedFiles;
        next();
    } catch (error) {
        await Promise.all(uploadedFiles.map(file =>
            cloudinary.uploader.destroy(file.filename).catch(() => {})
        ));
        next(error);
    }
};

// Share upload middleware, compression helper, and limits with the rest of the app.
module.exports = {
    MAX_PROPERTY_IMAGES,
    uploadPropertyImages,
    processPropertyImages,
    compressImage
};

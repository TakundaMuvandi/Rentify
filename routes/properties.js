// Load Express routing helpers and the property controller actions.
const express = require('express');
const router = express.Router();
const catchAsync = require('../utils/catchAsync');
const properties = require('../controllers/properties');
const { isLoggedIn, isPropertyOwner, validateProperty, verifyCsrfToken } = require('../middleware');
const {
    uploadPropertyImages,
    processPropertyImages
} = require('../utils/propertyImages');

// Preserve the older /properties/home URL by sending visitors to the landing page.
router.route('/home')
.get(properties.redirectHome);

// List all properties and create new listings with image upload processing.
router.route('/')
.get(catchAsync(properties.index))
// Verify multipart CSRF after Multer has parsed the hidden _csrf field.
.post(isLoggedIn, uploadPropertyImages, processPropertyImages, verifyCsrfToken, validateProperty, catchAsync(properties.createProperty));

// Show the form for authenticated users to create a new listing.
router.route('/new')
.get(isLoggedIn, properties.renderNewForm);

// Let owners add extra images without editing the rest of the listing.
router.post(
    '/:id/images',
    isLoggedIn,
    isPropertyOwner,
    uploadPropertyImages,
    processPropertyImages,
    // Image uploads are multipart, so token verification happens after Multer.
    verifyCsrfToken,
    catchAsync(properties.addPropertyImages)
);

// Show, update, or delete a single property after permission checks when needed.
router.route('/:id')
.get(catchAsync(properties.showProperty))
// Edit forms can include uploads, so check CSRF after multipart parsing.
.put(isLoggedIn, isPropertyOwner, uploadPropertyImages, processPropertyImages, verifyCsrfToken, validateProperty, catchAsync(properties.updateProperty))

.delete(isLoggedIn, isPropertyOwner, catchAsync(properties.deleteProperty));  

// Render the edit form only for users who can manage the listing.
router.route('/:id/edit')
.get(isLoggedIn, isPropertyOwner, catchAsync(properties.renderEditForm));

// Export the configured router to be mounted by app.js.
module.exports = router;

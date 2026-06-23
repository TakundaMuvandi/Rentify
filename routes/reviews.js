// Load nested review routing helpers.
const express = require('express');
const router = express.Router({ mergeParams: true });

// Connect review routes to controller actions and validation middleware.
const catchAsync = require('../utils/catchAsync');
const reviews = require('../controllers/reviews');
const { isLoggedIn, isReviewAuthor, validateReview } = require('../middleware');

// Create reviews for the current property.
router.post('/', isLoggedIn, validateReview, catchAsync(reviews.createReview));

// Delete a review after confirming the user owns it or is an admin.
router.delete('/:reviewId', isLoggedIn, isReviewAuthor, catchAsync(reviews.deleteReview));

// Export the configured router to be mounted under a property.
module.exports = router;

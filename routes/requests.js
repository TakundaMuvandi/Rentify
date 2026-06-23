// Load nested viewing-request routing helpers.
const express = require('express');
const router = express.Router({ mergeParams: true });

// Connect request routes to controller actions and validation middleware.
const catchAsync = require('../utils/catchAsync');
const requests = require('../controllers/requests');
const { isLoggedIn, isRequestLandlord, validateViewingRequest } = require('../middleware');

// Tenants create viewing requests from a property page.
router.post('/', isLoggedIn, validateViewingRequest, catchAsync(requests.createRequest));

// Landlords update the workflow status for requests sent to their listings.
router.put('/:requestId', isLoggedIn, isRequestLandlord, catchAsync(requests.updateRequest));

// Export the configured router to be mounted by app.js.
module.exports = router;

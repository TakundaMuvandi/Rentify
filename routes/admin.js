// Load the admin router.
const express = require('express');
const router = express.Router();

// Connect the dashboard route to its controller and admin guard.
const catchAsync = require('../utils/catchAsync');
const admin = require('../controllers/admin');
const { isAdmin } = require('../middleware');

// Render the protected administration overview.
router.get('/', isAdmin, catchAsync(admin.index));

// Export the configured router to be mounted by app.js.
module.exports = router;

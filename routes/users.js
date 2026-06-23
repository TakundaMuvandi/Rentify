// Load user routes, Passport authentication, and shared route protection.
const express = require('express');
const router = express.Router();
const catchAsync = require('../utils/catchAsync');
const passport = require('passport');
const users = require('../controllers/users');
const { isLoggedIn } = require('../middleware');

// Render and process account registration.
router.route('/register')
.get(users.renderRegisterForm)
.post(catchAsync(users.register));

// Render the login form.
router.route('/login')
.get(users.renderLoginForm);

// Passport checks the username/password and redirects back on failed login.
router.post('/login', passport.authenticate('local', {
    failureFlash: true,
    failureRedirect: '/login'
}), users.login);

// End the current session.
router.post('/logout', users.logout);

// Show the signed-in user's dashboard.
router.route('/profile')
.get(isLoggedIn, catchAsync(users.showProfile));

// Export the configured router to be mounted by app.js.
module.exports = router;

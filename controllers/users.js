// Load account, listing, review, and viewing-request models for profile pages.
const User = require('../models/user');
const Property = require('../models/property');
const Review = require('../models/review');
const ViewingRequest = require('../models/viewingRequest');
const { sanitizePlainText } = require('../utils/htmlSanitizer');

// Render the registration form.
module.exports.renderRegisterForm = (req, res) => {
    res.render('Users/register');
};

// Create an account with Passport Local Mongoose and sign the user in.
module.exports.register = async (req, res, next) => {
    try {
        const { email, username, password } = req.body.user;
        // Keep account identity fields plain text; Passport handles password hashing separately.
        const user = new User({
            email: sanitizePlainText(email),
            username: sanitizePlainText(username)
        });
        const registeredUser = await User.register(user, password);

        req.login(registeredUser, err => {
            if (err) return next(err);

            req.flash('success', 'Welcome to Rentify!');
            req.session.save(() => {
                res.redirect('/properties');
            });
        });
    } catch (error) {
        req.flash('error', error.message);
        res.redirect('/register');
    }
};

// Render the login form.
module.exports.renderLoginForm = (req, res) => {
    res.render('Users/login');
};

// Redirect authenticated users after Passport has validated credentials.
module.exports.login = (req, res) => {
    req.flash('success', 'Welcome back!');
    req.session.save(() => {
        res.redirect('/properties');
    });
};

// End the Passport session and return visitors to the home page.
module.exports.logout = (req, res, next) => {
    req.logout(err => {
        if (err) return next(err);

        req.flash('success', 'Signed out successfully.');
        res.redirect('/');
    });
};

// Gather everything needed for the user's profile dashboard in parallel.
module.exports.showProfile = async (req, res) => {
    const [properties, reviews, tenantRequests, landlordRequests] = await Promise.all([
        Property.find({ owner: req.user._id }).sort({ createdAt: -1 }),
        Review.find({ author: req.user._id }),
        ViewingRequest.find({ tenant: req.user._id })
            .populate('property')
            .populate('landlord')
            .sort({ createdAt: -1 }),
        ViewingRequest.find({ landlord: req.user._id })
            .populate('property')
            .populate('tenant')
            .sort({ createdAt: -1 })
    ]);

    res.render('Users/Profiles/userProfile', {
        properties,
        reviews,
        tenantRequests,
        landlordRequests
    });
};

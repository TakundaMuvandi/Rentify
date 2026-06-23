// Load shared models, schemas, storage tools, and the custom error helper.
const crypto = require('crypto');
const ExpressError = require('./utils/ExpressError');
const Property = require('./models/property');
const Review = require('./models/review');
const ViewingRequest = require('./models/viewingRequest');
const { propertySchema, reviewSchema, viewingRequestSchema } = require('./schemas');
const { cloudinary } = require('./cloudinary');
const { sanitizeObjectStrings } = require('./utils/htmlSanitizer');

// Only requests that can change data need CSRF verification.
const csrfMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Generate a high-entropy token that is hard for another site to guess.
const newCsrfToken = () => crypto.randomBytes(32).toString('hex');

// Attach a per-session token so forms can prove they came from this app.
module.exports.attachCsrfToken = (req, res, next) => {
    if (req.session && !req.session.csrfToken) {
        req.session.csrfToken = newCsrfToken();
    }

    // Expose the token to EJS so every write form can include it as a hidden field.
    res.locals.csrfToken = req.session ? req.session.csrfToken : '';
    next();
};

// Reject state-changing requests that do not include the current session token.
module.exports.verifyCsrfToken = (req, res, next) => {
    if (!csrfMethods.has(req.method)) {
        return next();
    }

    // Accept form-submitted tokens and header tokens for future AJAX requests.
    const submittedToken = (req.body && req.body._csrf) || req.get('x-csrf-token');
    if (!submittedToken || !req.session || submittedToken !== req.session.csrfToken) {
        return next(new ExpressError('Invalid security token. Please refresh and try again.', 403));
    }

    next();
};

// Multipart forms are checked after Multer has parsed their fields.
module.exports.csrfProtection = (req, res, next) => {
    if (req.is('multipart/form-data')) {
        // Multer parses multipart fields later, so upload routes call verifyCsrfToken themselves.
        return next();
    }

    module.exports.verifyCsrfToken(req, res, next);
};

// Require an authenticated Passport session before protected actions.
module.exports.isLoggedIn = (req, res, next) => {
    if (!req.isAuthenticated()) {
        req.flash('error', 'You must be signed in first.');
        return res.redirect('/login');
    }
    next();
};

// Permit property changes by the owner or an administrator.
module.exports.isPropertyOwner = async (req, res, next) => {
    const { id } = req.params;
    const property = await Property.findById(id);

    if (!property) {
        req.flash('error', 'Property not found!');
        return res.redirect('/properties');
    }

    const isOwner = property.owner && property.owner.equals(req.user._id);
    if (!req.user.isAdmin && !isOwner) {
        req.flash('error', 'You do not have permission to manage that property.');
        return res.redirect(`/properties/${id}`);
    }

    next();
};

// Permit review deletion by the review author or an administrator.
module.exports.isReviewAuthor = async (req, res, next) => {
    const { id, reviewId } = req.params;
    const review = await Review.findById(reviewId);

    if (!review) {
        req.flash('error', 'Review not found.');
        return res.redirect(`/properties/${id}`);
    }

    const isAuthor = review.author && review.author.equals(req.user._id);
    if (!req.user.isAdmin && !isAuthor) {
        req.flash('error', 'You do not have permission to delete that review.');
        return res.redirect(`/properties/${id}`);
    }

    next();
};

// Keep the administration dashboard unavailable to normal accounts.
module.exports.isAdmin = (req, res, next) => {
    if (!req.isAuthenticated()) {
        req.flash('error', 'You must be signed in first.');
        return res.redirect('/login');
    }

    if (!req.user.isAdmin) {
        req.flash('error', 'Admin access required.');
        return res.redirect('/properties');
    }

    next();
};

// Only the assigned landlord or an administrator may change a viewing request.
module.exports.isRequestLandlord = async (req, res, next) => {
    const { requestId } = req.params;
    const viewingRequest = await ViewingRequest.findById(requestId);

    if (!viewingRequest) {
        req.flash('error', 'Viewing request not found.');
        return res.redirect('/profile');
    }

    const isLandlord = viewingRequest.landlord && viewingRequest.landlord.equals(req.user._id);
    if (!req.user.isAdmin && !isLandlord) {
        req.flash('error', 'You do not have permission to update that request.');
        return res.redirect('/profile');
    }

    next();
};

// Validate incoming form payloads before route handlers write them to MongoDB.
module.exports.validateProperty = async (req, res, next) => {
    const { error } = propertySchema.validate(req.body);
    if (error) {
        // Remove uploaded images when the related form data is invalid.
        await Promise.all((req.files || []).map(async file => {
            try {
                await cloudinary.uploader.destroy(file.filename);
            } catch (cleanupError) {
                console.error(`Unable to delete invalid upload "${file.filename}":`, cleanupError.message);
            }
        }));
        return next(new ExpressError(error.details[0].message, 400));
    }
    // Store only plain text in user-controlled listing fields.
    req.body.property = sanitizeObjectStrings(req.body.property);
    req.body.deleteImages = sanitizeObjectStrings(req.body.deleteImages);
    next();
};

// Validate review form data before saving comments and ratings.
module.exports.validateReview = (req, res, next) => {
    const { error } = reviewSchema.validate(req.body);
    if (error) {
        throw new ExpressError(error.details[0].message, 400);
    }
    // Reviews are displayed on property pages, so strip any submitted markup first.
    req.body.review = sanitizeObjectStrings(req.body.review);
    next();
};

// Validate viewing-request form data before creating or updating requests.
module.exports.validateViewingRequest = (req, res, next) => {
    const { error } = viewingRequestSchema.validate(req.body);
    if (error) {
        throw new ExpressError(error.details[0].message, 400);
    }
    // Viewing messages are later shown in dashboards, so keep them plain text.
    req.body.request = sanitizeObjectStrings(req.body.request);
    next();
};

// Rentify - A Rental Management System
// Developed by: [Takunda Muvandi]
// Date: [2026-02-04]
require('dotenv').config();

// Load the web framework, database connection, security middleware, and session tools.


const express = require ('express');
const mongoose = require('mongoose');
const ejsMate = require('ejs-mate'); 
const methodOverride = require('method-override');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const flash = require('connect-flash');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const rateLimit = require('express-rate-limit');

const passport = require('passport');
const LocalStrategy = require('passport-local');
const User = require('./models/user');
const { cloudinary } = require('./cloudinary');

// Load route wrappers, error helpers, paths, and the home controller.
const catchAsync = require('./utils/catchAsync');
const ExpressError = require('./utils/ExpressError');
const path = require('path');
const home = require('./controllers/home');

// Load feature routers mounted later in the app.
const userRoutes = require('./routes/users');
const propertiesRoutes = require('./routes/properties');
const reviewRoutes = require('./routes/reviews');
const requestRoutes = require('./routes/requests');
const adminRoutes = require('./routes/admin');
const { attachCsrfToken, csrfProtection } = require('./middleware');

// Use hosted configuration when available while keeping local development defaults.

const dbUrl = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rentify';
const sessionSecret = process.env.SESSION_SECRET || 'dev-secret-change-me';
const port = process.env.PORT || 3000;
let dbConnectionPromise;

const app = express();

// Trust Render's proxy so secure cookies and client IP rate limits work in production.
app.set('trust proxy', 1);

// Supply safe defaults before session and flash middleware populate template locals.
app.use((req, res, next) => {
    res.locals.currentUser = null;
    res.locals.success = [];
    res.locals.error = [];
    next();
});

// Middleware
// Configure EJS rendering and locate view templates.
app.engine('ejs', ejsMate);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'Views'));

// Build Cloudinary thumbnail URLs for templates while preserving local fallback images.
app.locals.cloudinaryThumbnail = (image, width = 640, height = 460) => {
    if (image && image.filename) {
        return cloudinary.url(image.filename, {
            secure: true,
            width,
            height,
            crop: 'fill',
            gravity: 'auto',
            quality: 'auto',
            fetch_format: 'auto'
        });
    }

    return image && image.url ? image.url : '/images/house.jpg';
};

// Allow only trusted external scripts used by the frontend.
const scriptSrcUrls = [
    'https://cdn.jsdelivr.net'
];

// Allow only trusted external styles used by Bootstrap.
const styleSrcUrls = [
    'https://cdn.jsdelivr.net'
];

// Allow the embedded map providers used on property pages.
const frameSrcUrls = [
    'https://www.google.com',
    'https://maps.google.com',
    'https://www.openstreetmap.org'
];

// Restrict browser-loaded resources while allowing the CDN and embedded map used by the UI.
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            connectSrc: ["'self'"],
            scriptSrc: ["'self'", ...scriptSrcUrls],
            styleSrc: ["'self'", "'unsafe-inline'", ...styleSrcUrls],
            imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
            frameSrc: ["'self'", ...frameSrcUrls],
            objectSrc: ["'none'"],
            upgradeInsecureRequests: []
        }
    }
}));

// Remove MongoDB operators from all user-controlled request locations.
const sanitizeInput = (req, res, next) => {
    if (req.body) {
        req.body = mongoSanitize.sanitize(req.body);
    }

    if (req.params) {
        Object.assign(req.params, mongoSanitize.sanitize({ ...req.params }));
    }

    req.sanitizedQuery = mongoSanitize.sanitize({ ...req.query });
    next();
};

// Parse forms, sanitize inputs, support method overrides, and serve static assets.
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeInput);
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

// Reuse the MongoDB connection across serverless invocations and local requests.
const connectToDatabase = () => {
    if (mongoose.connection.readyState === 1) {
        return Promise.resolve();
    }

    if (!dbConnectionPromise) {
        dbConnectionPromise = mongoose.connect(dbUrl, {
            serverSelectionTimeoutMS: 10000
        });
    }

    return dbConnectionPromise;
};

class LazyMongoStore extends session.Store {
    constructor(options) {
        super();
        this.options = options;
        this.store = null;
    }

    async getStore() {
        await connectToDatabase();

        if (!this.store) {
            this.store = MongoStore.create({
                ...this.options,
                client: mongoose.connection.getClient()
            });
        }

        return this.store;
    }

    callStore(method, args) {
        const callback = args[args.length - 1];

        this.getStore()
            .then(store => store[method](...args))
            .catch(error => callback(error));
    }

    get(sid, callback) {
        this.callStore('get', [sid, callback]);
    }

    set(sid, sessionData, callback) {
        this.callStore('set', [sid, sessionData, callback]);
    }

    touch(sid, sessionData, callback) {
        this.callStore('touch', [sid, sessionData, callback]);
    }

    destroy(sid, callback) {
        this.callStore('destroy', [sid, callback]);
    }
}

app.use(catchAsync(async (req, res, next) => {
    await connectToDatabase();
    next();
}));

// Slow repeated login and registration attempts.
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many attempts. Please try again later.'
});

// Apply a broader limit to routes that create or modify application data.
const writeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 80,
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many requests. Please slow down and try again later.'
});

// Store sessions in MongoDB so logins survive server restarts and scale across instances.
const sessionConfig = {
    name: 'rentify.sid',
    secret: sessionSecret,
    rolling: true,
    resave: false,
    saveUninitialized: false,
    store: new LazyMongoStore({
        touchAfter: 5 * 60,
        crypto: {
            secret: sessionSecret
        }
    }),
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 1000 * 60 * 30 // 30 minutes of inactivity
    }   
};

app.use(session(sessionConfig));
app.use(flash());
app.use(passport.initialize());
app.use(passport.session());
// Add CSRF tokens after sessions exist, then protect every non-multipart write request.
app.use(attachCsrfToken);
app.use(csrfProtection);

// Tell Passport how to authenticate users and remember them between requests.
passport.use(new LocalStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// Make flash messages and the logged-in user available in every EJS template.
app.use((req, res, next) => {
    res.locals.success = req.flash('success');
    res.locals.error = req.flash('error');
    res.locals.currentUser = req.user;
    next();
});

// Render the public landing page.
app.get('/', catchAsync(home.index));

// Mount authentication limits and feature routers.
app.use(['/login', '/register'], authLimiter);
app.use(['/properties', '/profile'], writeLimiter);
app.use('/' , userRoutes);
app.use('/properties', propertiesRoutes);
app.use('/properties/:id/reviews', reviewRoutes);
app.use('/properties/:id/requests', requestRoutes);
app.use('/requests', requestRoutes);
app.use('/admin', adminRoutes);

// Convert unmatched URLs into the application's standard error response.
app.all(/.*/, (req, res, next) => {
    next(new ExpressError('Page Not Found', 404));
});

// Render all application errors through the shared error template.
app.use((err, req, res, next) => {
    const { statusCode = 500 } = err;
    if(!err.message) err.message = 'Something went wrong!';
    res.status(statusCode).render('error', { err });
});


// Connect to MongoDB before accepting local traffic so startup failures are clear.
const startServer = async () => {
    try {
        await connectToDatabase();

        console.log('Connected to MongoDB');
        app.listen(port, () => {
            console.log(`Server is running on port ${port}`);
        });
    } catch (error) {
        console.error('Unable to connect to MongoDB:', error.message);
        process.exit(1);
    }
};

if (process.env.VERCEL) {
    module.exports = app;
} else {
    startServer();
}

 

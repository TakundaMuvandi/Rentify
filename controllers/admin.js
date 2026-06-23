// Load all models displayed by the administration dashboard.
const User = require('../models/user');
const Property = require('../models/property');
const Review = require('../models/review');
const ViewingRequest = require('../models/viewingRequest');

// Gather dashboard data in parallel for the protected admin overview.
module.exports.index = async (req, res) => {
    const [users, properties, reviews, viewingRequests] = await Promise.all([
        User.find({}).sort({ username: 1 }),
        Property.find({}).populate('owner').sort({ createdAt: -1 }),
        Review.find({}).populate('author'),
        ViewingRequest.find({})
            .populate('tenant')
            .populate('landlord')
            .populate('property')
            .sort({ createdAt: -1 })
    ]);

    res.render('admin/index', {
        users,
        properties,
        reviews,
        viewingRequests
    });
};

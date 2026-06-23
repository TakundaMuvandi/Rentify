// Load recent listings for the landing page.
const Property = require('../models/property');

// Render the home page with a small set of featured properties.
module.exports.index = async (req, res) => {
    const featuredProperties = await Property.find({}).sort({ createdAt: -1 }).limit(5);
    res.render('home', { featuredProperties });
};

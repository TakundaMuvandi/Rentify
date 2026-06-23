// Load review and property models so each review can be linked to a listing.
const Review = require('../models/review');
const Property = require('../models/property');

// Create a review and attach its id to the current property.
module.exports.createReview = async (req, res) => {
    const { id } = req.params;
    const property = await Property.findById(id).populate('reviews');
    const review = new Review(req.body.review);

    review.author = req.user._id;
    property.reviews.push(review._id);

    await review.save();
    await property.save();

    req.flash('success', 'Review added successfully!');
    res.redirect(`/properties/${id}`);
};

// Remove a review document and pull its reference from the property.
module.exports.deleteReview = async (req, res) => {
    const { id, reviewId } = req.params;

    await Property.findByIdAndUpdate(id, { $pull: { reviews: reviewId } });
    await Review.findByIdAndDelete(reviewId);

    req.flash('success', 'Review deleted successfully!');
    res.redirect(`/properties/${id}`);
};

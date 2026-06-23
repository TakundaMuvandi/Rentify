// Load database schema helpers.
const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Store a user's rating and comment for a property.
const ReviewSchema = new Schema({
    rating: Number,
    comment: String,
    // Link the review to the account that submitted it.
    author: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    }
});

// Export the review model for property pages and cleanup hooks.
module.exports = mongoose.model('Review', ReviewSchema);    

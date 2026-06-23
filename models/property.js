// Load database tools and dependent models for cleanup hooks.
const mongoose = require('mongoose');
const review = require('./review');
const ViewingRequest = require('./viewingRequest');
const Schema = mongoose.Schema;

// Store searchable listing details plus ownership and related reviews.
const PropertySchema = new Schema({
    title: String,
    price: Number,
    description: String,
    location: String,
    images: [{
        url: String,
        filename: String
    }],
    // Retained so older single-image listings continue to render until edited.
    image: String,
    imagePublicId: String,
    available: Boolean,
    propertyType: {
        type: String,
        enum: ['Apartment', 'House', 'Studio', 'Condo', 'Room'],
        default: 'Apartment'
    },
    status: {
        type: String,
        enum: ['Available', 'Reserved', 'Occupied'],
        default: 'Available'
    },
    createdAt: { type: Date, default: Date.now },
    // Link each listing back to the landlord account that created it.
    owner: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    },
    // Store references to user reviews so they can be populated on show pages.
    reviews: [{
        type: Schema.Types.ObjectId,
        ref: 'Review'
    }]

});

// Maintain the legacy `available` flag for records and templates that still read it.
PropertySchema.pre('save', function () {
    this.available = this.status === 'Available';
});

// Apply the same compatibility update when a property is edited without calling save().
PropertySchema.pre('findOneAndUpdate', function () {
    const update = this.getUpdate();
    if (update && update.status) {
        update.available = update.status === 'Available';
    }
    if (update && update.$set && update.$set.status) {
        update.$set.available = update.$set.status === 'Available';
    }
});

// Remove dependent reviews and viewing requests after their property is deleted.
PropertySchema.post('findOneAndDelete', async function (doc) {
    if (doc) {
        await review.deleteMany({
            _id: { $in: doc.reviews }
        });
        await ViewingRequest.deleteMany({
            property: doc._id
        });
    }
});

// Export the property model for controllers, middleware, and seed scripts.
module.exports = mongoose.model('Property', PropertySchema);

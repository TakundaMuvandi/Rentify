// Load database schema helpers.
const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Connect a tenant's preferred viewing date and message to a property and its landlord.
const ViewingRequestSchema = new Schema({
    property: {
        type: Schema.Types.ObjectId,
        ref: 'Property',
        required: true
    },
    tenant: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    landlord: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    requestedDate: {
        type: Date,
        required: true
    },
    message: {
        type: String,
        required: true
    },
    status: {
        // Landlords advance requests through this controlled workflow.
        type: String,
        enum: ['Pending', 'Approved', 'Rejected', 'Completed'],
        default: 'Pending'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Export the viewing request model for property and profile workflows.
module.exports = mongoose.model('ViewingRequest', ViewingRequestSchema);

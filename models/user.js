// Load database schema helpers and Passport account helpers.
const mongoose = require('mongoose');
const Schema = mongoose.Schema;
const passportLocalMongoose = require('passport-local-mongoose');

// Passport's plugin adds username and hashed-password fields to this account model.
const UserSchema = new Schema({
    email: {
        type: String,
        required: true,
        unique: true
    },
    isAdmin: {
        type: Boolean,
        default: false
    }
});

// Add authentication helpers such as register(), authenticate(), and serialization.
UserSchema.plugin(passportLocalMongoose.default); 

// Export the account model for authentication and dashboard queries.
module.exports = mongoose.model('User', UserSchema);

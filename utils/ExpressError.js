// Carry an HTTP status code alongside a normal JavaScript error message.
class ExpressError extends Error {
    // Store the message and status so the global error view can render them.
    constructor(message, statusCode) {
        super();
        this.message = message;
        this.statusCode = statusCode;
    }
}

// Export the custom error class for middleware and controllers.
module.exports = ExpressError;

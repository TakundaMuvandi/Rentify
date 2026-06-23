// Wrap async route handlers so thrown errors reach Express error middleware.
module.exports = func => {
    // Return a normal Express handler that forwards rejected promises.
    return (req, res, next) => {
        func(req, res, next).catch(next);
    }
}  

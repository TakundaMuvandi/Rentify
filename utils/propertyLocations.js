// Load seed city coordinates so listing text like "Austin, Texas" can become map markers.
const cities = require('../Seeds/cities');

// Normalize location text for reliable lookup.
const normalizeLocation = value => (value || '').trim().toLowerCase();

// Index city coordinates by the same "City, State" format used by seeded properties.
const cityCoordinates = new Map(
    cities.map(city => [
        normalizeLocation(`${city.city}, ${city.state}`),
        {
            latitude: city.latitude,
            longitude: city.longitude
        }
    ])
);

// Return coordinates for listings whose location matches the known city dataset.
const coordinatesForLocation = location => cityCoordinates.get(normalizeLocation(location));

module.exports = {
    coordinatesForLocation
};

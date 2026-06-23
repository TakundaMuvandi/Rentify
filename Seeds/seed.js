// Load seed data and the property model for local development records.
const mongoose = require('mongoose');
const cities = require('./cities');
const { places, descriptors } = require('./seedHelpers');
const Property = require('../models/property');

// Seed only the local development database.
const dbUrl = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rentify';
    
mongoose.connect(dbUrl, {
    useNewUrlParser: true,
    useUnifiedTopology: true
});

const db = mongoose.connection;

db.on("error", console.error.bind(console, "connection error:"));
db.once("open", () => {
    console.log("Database connected");
});

// Pick random values from seed lists.
const sample = array => array[Math.floor(Math.random() * array.length)];

// Keep generated listing types aligned with the Property model enum.
const propertyTypes = ['Apartment', 'House', 'Studio', 'Condo', 'Room'];


// Replace existing listings with randomized sample properties for development.
const seedDB = async () => {
    await Property.deleteMany({});
    // Build a collection of placeholder listings using city and title fixtures.
    for (let i = 0; i < 50; i++) {
        const random1000 = Math.floor(Math.random() * 1000);
        const price = Math.floor(Math.random() * 100) + 50;
        const prop = new Property({
            location: `${cities[random1000].city}, ${cities[random1000].state}`,
            title: `${sample(descriptors)} ${sample(places)}`,
            price: price,
            image: "/images/house.jpg",
            propertyType: sample(propertyTypes),
            status: "Available",
            description: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
        })
        await prop.save();
    }
}

// Run the seed process and close the database connection afterward.
seedDB().then(() => {
    mongoose.connection.close();
})

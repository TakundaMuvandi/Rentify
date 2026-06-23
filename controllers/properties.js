// Load the listing model, image storage API, and upload limits.
const Property = require('../models/property');
const { cloudinary } = require('../cloudinary');
const { MAX_PROPERTY_IMAGES } = require('../utils/propertyImages');
const { coordinatesForLocation } = require('../utils/propertyLocations');

// Keep controller filter options aligned with form choices and model enums.
const propertyTypes = ['Apartment', 'House', 'Studio', 'Condo', 'Room'];
const availabilityStatuses = ['Available', 'Reserved', 'Occupied'];

// Delete one hosted image and avoid blocking the request on cleanup failures.
const destroyCloudinaryImage = async publicId => {
    if (!publicId) {
        return;
    }

    try {
        await cloudinary.uploader.destroy(publicId);
    } catch (error) {
        console.error(`Unable to delete Cloudinary image "${publicId}":`, error.message);
    }
};

// Delete several hosted images in parallel after updates or failed saves.
const destroyCloudinaryImages = async publicIds => {
    await Promise.all(publicIds.filter(Boolean).map(destroyCloudinaryImage));
};

// Convert processed upload results into the shape stored on Property documents.
const uploadedImages = files => (files || []).map(file => ({
    url: file.path,
    filename: file.filename
}));

// Normalize both current multi-image listings and legacy single-image listings.
const storedImages = property => {
    if (property.images && property.images.length) {
        return property.images.map(image => ({
            url: image.url,
            filename: image.filename
        }));
    }

    return property.image ? [{
        url: property.image,
        filename: property.imagePublicId
    }] : [];
};

// Escape search text before placing it in a regular expression.
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Normalize optional URL filters so the form can safely redisplay them.
const compactFilters = query => ({
    q: query.q || '',
    location: query.location || '',
    minPrice: query.minPrice || '',
    maxPrice: query.maxPrice || '',
    propertyType: query.propertyType || '',
    status: query.status || ''
});

// Translate the public filter form into a MongoDB query.
const buildPropertyQuery = filters => {
    const mongoQuery = {};
    const andConditions = [];

    if (filters.q) {
        const searchRegex = new RegExp(escapeRegex(filters.q), 'i');
        andConditions.push({
            $or: [
                { title: searchRegex },
                { description: searchRegex },
                { location: searchRegex }
            ]
        });
    }

    if (filters.location) {
        mongoQuery.location = new RegExp(escapeRegex(filters.location), 'i');
    }

    if (filters.propertyType && propertyTypes.includes(filters.propertyType)) {
        mongoQuery.propertyType = filters.propertyType;
    }

    if (filters.status && availabilityStatuses.includes(filters.status)) {
        if (filters.status === 'Available') {
            // Include older listings created before the status field was introduced.
            andConditions.push({
                $or: [
                    { status: 'Available' },
                    { status: { $exists: false }, available: { $ne: false } }
                ]
            });
        } else {
            mongoQuery.status = filters.status;
        }
    }

    const price = {};
    const minPrice = Number(filters.minPrice);
    const maxPrice = Number(filters.maxPrice);

    if (filters.minPrice !== '' && !Number.isNaN(minPrice)) {
        price.$gte = minPrice;
    }

    if (filters.maxPrice !== '' && !Number.isNaN(maxPrice)) {
        price.$lte = maxPrice;
    }

    if (Object.keys(price).length) {
        mongoQuery.price = price;
    }

    if (andConditions.length) {
        mongoQuery.$and = andConditions;
    }

    return mongoQuery;
};

// Convert listings with known city/state locations into marker data for the index map.
const buildMapProperties = properties => properties
    .map(property => {
        const coordinates = coordinatesForLocation(property.location);

        if (!coordinates) {
            return null;
        }

        return {
            id: property._id,
            title: property.title,
            price: property.price,
            location: property.location,
            latitude: coordinates.latitude,
            longitude: coordinates.longitude
        };
    })
    .filter(Boolean);

module.exports.redirectHome = (req, res) => {
    res.redirect('/');
};

// Show the property index using sanitized search and filter inputs.
module.exports.index = async (req, res) => {
    const filters = compactFilters(req.sanitizedQuery || req.query);
    const properties = await Property.find(buildPropertyQuery(filters)).sort({ createdAt: -1 });
    const mapProperties = buildMapProperties(properties);

    res.render('properties/index', {
        properties,
        mapProperties,
        filters,
        propertyTypes,
        availabilityStatuses
    });
};

// Render the blank listing form.
module.exports.renderNewForm = (req, res) => {
    res.render('properties/new');
};

// Create a listing, attach ownership and uploaded images, and clean up failed uploads.
module.exports.createProperty = async (req, res) => {
    const property = new Property(req.body.property);
    const newImages = uploadedImages(req.files);

    property.images = newImages;
    property.owner = req.user._id;

    try {
        await property.save();
    } catch (error) {
        await destroyCloudinaryImages(newImages.map(image => image.filename));
        throw error;
    }

    req.flash('success', 'Property created successfully!');
    res.redirect(`/properties/${property._id}`);
};

// Display one listing with populated reviews and owner details.
module.exports.showProperty = async (req, res) => {
    const { id } = req.params;
    const property = await Property.findById(id)
        .populate({
            path: 'reviews',
            populate: {
                path: 'author'
            }
        })
        .populate('owner');

    if (!property) {
        req.flash('error', 'Property not found!');
        return res.redirect('/properties');
    }

    res.render('properties/show', {
        property,
        mapQuery: encodeURIComponent(property.location || property.title)
    });
};

// Render the edit page for an existing listing.
module.exports.renderEditForm = async (req, res) => {
    const property = await Property.findById(req.params.id).populate('reviews');
    res.render('properties/edit', { property });
};

// Update listing fields and reconcile kept, deleted, and newly uploaded images.
module.exports.updateProperty = async (req, res) => {
    const { id } = req.params;
    const property = await Property.findById(id);
    const newImages = uploadedImages(req.files);
    const requestedDeletions = new Set(
        [].concat(req.body.deleteImages || []).filter(Boolean)
    );
    const currentImages = storedImages(property);
    const imagesToDelete = currentImages.filter(image =>
        image.filename && requestedDeletions.has(image.filename)
    );
    const remainingImages = currentImages.filter(image =>
        !image.filename || !requestedDeletions.has(image.filename)
    );

    if (remainingImages.length + newImages.length > MAX_PROPERTY_IMAGES) {
        await destroyCloudinaryImages(newImages.map(image => image.filename));
        const error = new Error(`A property can have up to ${MAX_PROPERTY_IMAGES} images.`);
        error.statusCode = 400;
        throw error;
    }

    try {
        property.set(req.body.property);
        property.images = [...remainingImages, ...newImages];
        property.image = undefined;
        property.imagePublicId = undefined;
        await property.save();
    } catch (error) {
        await destroyCloudinaryImages(newImages.map(image => image.filename));
        throw error;
    }

    await destroyCloudinaryImages(imagesToDelete.map(image => image.filename));

    req.flash('success', 'Property updated successfully!');
    res.redirect(`/properties/${id}`);
};

// Add uploaded images to an existing listing without changing other fields.
module.exports.addPropertyImages = async (req, res) => {
    const { id } = req.params;
    const property = await Property.findById(id);
    const newImages = uploadedImages(req.files);
    const currentImages = storedImages(property);
    const redirectPath = req.query.returnTo === 'profile' ? '/profile' : `/properties/${id}`;

    if (!newImages.length) {
        req.flash('error', 'Choose at least one image to upload.');
        return res.redirect(redirectPath);
    }

    if (currentImages.length + newImages.length > MAX_PROPERTY_IMAGES) {
        await destroyCloudinaryImages(newImages.map(image => image.filename));
        req.flash('error', `A property can have up to ${MAX_PROPERTY_IMAGES} images.`);
        return res.redirect(redirectPath);
    }

    try {
        property.images = [...currentImages, ...newImages];
        property.image = undefined;
        property.imagePublicId = undefined;
        await property.save();
    } catch (error) {
        await destroyCloudinaryImages(newImages.map(image => image.filename));
        throw error;
    }

    req.flash('success', `${newImages.length} image${newImages.length === 1 ? '' : 's'} added successfully!`);
    res.redirect(redirectPath);
};

// Delete a listing and remove its hosted images.
module.exports.deleteProperty = async (req, res) => {
    const property = await Property.findByIdAndDelete(req.params.id);

    if (property) {
        const publicIds = storedImages(property).map(image => image.filename);
        await destroyCloudinaryImages(publicIds);
    }

    req.flash('success', 'Property deleted successfully!');
    res.redirect('/properties');
};

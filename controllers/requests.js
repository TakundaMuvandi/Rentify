// Load models needed to connect tenants, landlords, and listings.
const Property = require('../models/property');
const ViewingRequest = require('../models/viewingRequest');

// Create a viewing request after confirming the property can receive one.
module.exports.createRequest = async (req, res) => {
    const { id } = req.params;
    const property = await Property.findById(id);

    if (!property) {
        req.flash('error', 'Property not found.');
        return res.redirect('/properties');
    }

    if (!property.owner) {
        req.flash('error', 'This property does not have a landlord assigned yet.');
        return res.redirect(`/properties/${id}`);
    }

    if (property.owner.equals(req.user._id)) {
        req.flash('error', 'You cannot request a viewing for your own property.');
        return res.redirect(`/properties/${id}`);
    }

    await ViewingRequest.create({
        property: property._id,
        tenant: req.user._id,
        landlord: property.owner,
        requestedDate: req.body.request.requestedDate,
        message: req.body.request.message
    });

    req.flash('success', 'Viewing request sent to the landlord.');
    res.redirect(`/properties/${id}`);
};

// Let the landlord advance a viewing request through approved statuses.
module.exports.updateRequest = async (req, res) => {
    const allowedStatuses = ['Approved', 'Rejected', 'Completed'];
    const status = req.body.request && req.body.request.status;

    if (!allowedStatuses.includes(status)) {
        req.flash('error', 'Invalid request status.');
        return res.redirect('/profile');
    }

    await ViewingRequest.findByIdAndUpdate(req.params.requestId, { status });
    req.flash('success', `Viewing request marked ${status.toLowerCase()}.`);
    res.redirect(req.get('referer') || '/profile');
};

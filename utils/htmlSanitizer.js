const sanitizeHtml = require('sanitize-html');

// Treat submitted text as plain text only; no HTML tags or attributes are stored.
const plainTextOptions = {
    allowedTags: [],
    allowedAttributes: {},
    disallowedTagsMode: 'discard'
};

// Strip scriptable markup from a single string while leaving non-strings unchanged.
const sanitizePlainText = value => {
    if (typeof value !== 'string') {
        return value;
    }

    return sanitizeHtml(value, plainTextOptions);
};

// Recursively sanitize nested form objects such as property[title] or review[comment].
const sanitizeObjectStrings = value => {
    if (Array.isArray(value)) {
        return value.map(sanitizeObjectStrings);
    }

    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([key, entry]) => [key, sanitizeObjectStrings(entry)])
        );
    }

    return sanitizePlainText(value);
};

module.exports = {
    sanitizePlainText,
    sanitizeObjectStrings
};

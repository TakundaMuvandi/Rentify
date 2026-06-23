(function () {
  'use strict'

  // Stop quietly on pages that do not render the property map.
  const mapElement = document.getElementById('propertyClusterMap')
  const dataElement = document.getElementById('property-map-data')

  if (!mapElement || !dataElement || !window.L) {
    return
  }

  // Read server-provided marker data from the inert JSON script tag.
  let properties = []

  try {
    properties = JSON.parse(dataElement.textContent)
  } catch (error) {
    return
  }

  if (!properties.length) {
    return
  }

  // Escape popup text before inserting it into marker HTML.
  const escapeHtml = function (value) {
    return String(value || '').replace(/[&<>"']/g, function (character) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[character]
    })
  }

  // Create the base map and OpenStreetMap tile layer.
  const map = L.map(mapElement, {
    scrollWheelZoom: false
  })

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map)

  // Place every property marker into a cluster group.
  const markers = L.markerClusterGroup()
  const bounds = []

  properties.forEach(function (property) {
    const position = [property.latitude, property.longitude]
    const price = Number(property.price).toLocaleString()
    const popup = [
      '<strong>' + escapeHtml(property.title) + '</strong>',
      '<span>' + escapeHtml(property.location) + '</span>',
      '<span>$' + price + '/mo</span>',
      '<a href="/properties/' + property.id + '">View property</a>'
    ].join('')

    markers.addLayer(L.marker(position).bindPopup(popup))
    bounds.push(position)
  })

  map.addLayer(markers)
  map.fitBounds(bounds, {
    padding: [28, 28],
    maxZoom: 12
  })
})()

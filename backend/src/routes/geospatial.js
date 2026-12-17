const express = require('express');
const { Apiary, CropObservation, DroneFlight } = require('../models');
const router = express.Router();
const SOURCES = new Set(['SENTINEL-1', 'SENTINEL-2', 'DRONE']);

function validGeometry(geometry) {
  return geometry && ['Point', 'Polygon', 'MultiPolygon'].includes(geometry.type)
    && Array.isArray(geometry.coordinates);
}

router.get('/nearby', async (req, res) => {
  const longitude = Number(req.query.longitude);
  const latitude = Number(req.query.latitude);
  const radius = Math.min(Math.max(Number(req.query.radius_m) || 3000, 100), 50000);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)
    || longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
    return res.status(400).json({ error: 'longitude and latitude must be valid coordinates' });
  }
  const observations = await CropObservation.find({
    geometry: { $near: { $geometry: { type: 'Point', coordinates: [longitude, latitude] }, $maxDistance: radius } },
  }).limit(200).lean();
  res.json({ radius_m: radius, observations });
});

router.post('/observations', async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [req.body];
  if (!items.length || items.length > 100) return res.status(400).json({ error: 'Submit between 1 and 100 observations' });
  const results = [];
  for (const item of items) {
    if (!SOURCES.has(item.source) || item.source === 'DRONE') {
      results.push({ id: item._id || null, status: 'VALIDATION_ERROR', error: 'source must be SENTINEL-1 or SENTINEL-2' });
      continue;
    }
    if (!validGeometry(item.geometry) || !item.acquired_at || Number.isNaN(new Date(item.acquired_at).getTime())) {
      results.push({ id: item._id || null, status: 'VALIDATION_ERROR', error: 'A valid GeoJSON geometry and acquired_at timestamp are required' });
      continue;
    }
    const id = item._id || `obs_${item.source.toLowerCase().replace('-', '')}_${new Date(item.acquired_at).getTime()}_${Math.random().toString(36).slice(2, 8)}`;
    const saved = await CropObservation.findOneAndUpdate(
      { _id: id },
      { $set: {
        source: item.source, acquired_at: new Date(item.acquired_at), geometry: item.geometry,
        indices: item.indices || {}, crop_type: item.crop_type || '', risk: item.risk || '',
        source_ref: item.source_ref || '',
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
    results.push({ id: saved._id, status: 'SYNCED' });
  }
  res.json({ results });
});

router.post('/drone/flights', async (req, res) => {
  const {
    id, technician_id: technicianId, captured_at: capturedAt, altitude_m: altitude,
    gsd_cm: gsd, bounding_box: boundingBox, metadata,
  } = req.body || {};
  if (!validGeometry(boundingBox) || !['Polygon', 'MultiPolygon'].includes(boundingBox.type)) {
    return res.status(400).json({ error: 'bounding_box must be a GeoJSON Polygon or MultiPolygon' });
  }
  const apiaries = await Apiary.find({ boundary: { $geoIntersects: { $geometry: boundingBox } } }).select('_id').lean();
  const crops = await CropObservation.find({ geometry: { $geoIntersects: { $geometry: boundingBox } } }).select('_id').lean();
  const flight = await DroneFlight.findOneAndUpdate(
    { _id: id || `flight_${Date.now().toString(36)}` },
    { $set: {
      technician_id: technicianId || 'unknown', captured_at: capturedAt ? new Date(capturedAt) : new Date(),
      altitude_m: Number(altitude) || 0, gsd_cm: Number(gsd) || 0, bounding_box: boundingBox,
      intersecting_apiaries: apiaries.map(item => item._id),
      intersecting_crops: crops.map(item => item._id), metadata: metadata || {},
    } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  res.status(201).json({
    flight, intersecting_apiaries: apiaries.map(item => item._id),
    intersecting_crop_observations: crops.map(item => item._id),
  });
});

module.exports = router;

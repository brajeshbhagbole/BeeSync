const express = require('express');
const { Apiary, Hive, Inspection, HiveMovement, CropObservation, DroneFlight } = require('../models');
const router = express.Router();
const TEN_DAYS = 10 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

async function gatherEvidence(apiaryId) {
  const apiaryFilter = apiaryId ? { apiary_id: apiaryId } : {};
  const [apiaries, hives, inspections, movements, flights] = await Promise.all([
    apiaryId ? Apiary.find({ _id: apiaryId }).lean() : Apiary.find().lean(),
    Hive.find(apiaryFilter).lean(),
    Inspection.find(apiaryFilter).sort({ client_timestamp: -1 }).limit(100).lean(),
    HiveMovement.find(apiaryId ? { $or: [{ source_apiary_id: apiaryId }, { target_apiary_id: apiaryId }] } : {})
      .sort({ client_timestamp: -1 }).limit(100).lean(),
    DroneFlight.find().sort({ captured_at: -1 }).limit(100).lean(),
  ]);
  if (apiaryId && apiaries.length === 0) throw Object.assign(new Error('Apiary not found'), { status: 404 });

  const since = new Date(Date.now() - SEVEN_DAYS);
  const recentInspections = inspections.filter(item => new Date(item.client_timestamp) >= since);
  const recentMovements = movements.filter(item => new Date(item.client_timestamp) >= since);
  const recentHiveDeltas = hives.filter(item => item.updatedAt && new Date(item.updatedAt) >= since);
  const recentFlights = flights.filter(item => item.captured_at && new Date(item.captured_at) >= since);
  const cropEvidence = [];
  for (const apiary of apiaries) {
    if (!apiary.location?.coordinates) continue;
    const nearby = await CropObservation.find({
      source: { $in: ['SENTINEL-1', 'SENTINEL-2'] },
      geometry: {
        $near: {
          $geometry: apiary.location,
          $maxDistance: 3000,
        },
      },
    }).sort({ acquired_at: -1 }).limit(30).lean();
    cropEvidence.push(...nearby);
  }
  const latestSatellite = cropEvidence
    .map(item => new Date(item.acquired_at))
    .sort((a, b) => b - a)[0];
  const dataGaps = [];
  if (!latestSatellite) dataGaps.push({ code: 'SATELLITE_DATA_MISSING', message_en: 'No nearby Sentinel observation is available.', message_hi: 'Paas ka Sentinel observation uplabdh nahi hai.' });
  else if (Date.now() - latestSatellite.getTime() > TEN_DAYS) {
    dataGaps.push({ code: 'SATELLITE_DATA_STALE', message_en: 'The latest nearby Sentinel observation is more than 10 days old.', message_hi: 'Paas ka Sentinel observation 10 din se zyada purana hai.' });
  }

  const claims = [];
  for (const inspection of recentInspections) {
    claims.push({
      record_id: inspection._id,
      observed_at: inspection.client_timestamp,
      kind: 'inspection',
      text_en: `${inspection.hive_id}: ${Number(inspection.honey_harvest_kg || 0).toFixed(1)} kg honey recorded.`,
      text_hi: `${inspection.hive_id}: ${Number(inspection.honey_harvest_kg || 0).toFixed(1)} kg shahad record hua.`,
    });
  }
  for (const hive of recentHiveDeltas) {
    claims.push({
      record_id: hive._id, observed_at: hive.updatedAt, kind: 'hive_delta',
      text_en: `${hive._id} updated to version ${hive.version}: queen ${hive.queen_status}, brood ${hive.brood_score}/5, honey ${Number(hive.honey_kg || 0).toFixed(1)} kg.`,
      text_hi: `${hive._id} version ${hive.version} par update hua: queen ${hive.queen_status}, brood ${hive.brood_score}/5, honey ${Number(hive.honey_kg || 0).toFixed(1)} kg.`,
    });
  }
  for (const flight of recentFlights) {
    claims.push({
      record_id: flight._id, observed_at: flight.captured_at, kind: 'drone_flight',
      text_en: `Drone flight covered ${(flight.intersecting_apiaries || []).length} apiary area(s) and intersected ${(flight.intersecting_crops || []).length} crop observation(s).`,
      text_hi: `Drone flight ${(flight.intersecting_apiaries || []).length} apiary area aur ${(flight.intersecting_crops || []).length} crop observation se intersect hui.`,
    });
  }  for (const movement of recentMovements) {
    claims.push({
      record_id: movement._id,
      observed_at: movement.client_timestamp,
      kind: 'movement',
      text_en: `${movement.hive_ids.length} hive(s) moved from ${movement.source_apiary_id} to ${movement.target_apiary_id}.`,
      text_hi: `${movement.hive_ids.length} hive ${movement.source_apiary_id} se ${movement.target_apiary_id} le jaaye gaye.`,
    });
  }
  for (const observation of cropEvidence) {
    const date = new Date(observation.acquired_at).toISOString();
    claims.push({
      record_id: observation._id,
      observed_at: observation.acquired_at,
      kind: observation.source,
      text_en: `${observation.source} observation from ${date}; recorded indices: ${JSON.stringify(observation.indices || {})}.`,
      text_hi: `${date} ka ${observation.source} observation; record kiye gaye indices: ${JSON.stringify(observation.indices || {})}.`,
    });
  }
  const relevantHives = hives.map(hive => ({
    id: hive._id, apiary_id: hive.apiary_id, queen_status: hive.queen_status,
    brood_score: hive.brood_score, pest_flags: hive.pest_flags, honey_kg: hive.honey_kg,
    version: hive.version,
  }));
  return { apiaries, hives: relevantHives, recentInspections, recentMovements, recentHiveDeltas, recentFlights, flights, cropEvidence, claims, dataGaps };
}

function fallbackSummary(evidence) {
  const inspections = evidence.recentInspections.length;
  const movements = evidence.recentMovements.length;
  const satelliteCount = evidence.cropEvidence.length;
  const droneCount = evidence.recentFlights.length;
  return {
    summary_en: `Last 7 days: ${inspections} inspection(s), ${movements} movement(s), and ${satelliteCount} nearby Sentinel observation(s), plus ${droneCount} drone flight(s), are available. Review the cited records below.`,
    summary_hi: `Pichhle 7 din: ${inspections} inspection, ${movements} movement aur ${satelliteCount} paas ke Sentinel observation ke saath ${droneCount} drone flight uplabdh hain. Neeche diye gaye cited records dekhein.`,
  };
}

async function generateNarrative(evidence) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model || evidence.claims.length === 0) return { ...fallbackSummary(evidence), llm_used: false };
  try {
    const response = await fetch(process.env.OPENAI_API_URL || 'https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        instructions: 'Write a short bilingual field operations summary in English and Hindi from the supplied evidence only. Do not infer disease, spray, bloom, or yield conditions. Keep every claim tied to an exact evidence record ID and observation date. Return JSON only with summary_en, summary_hi, and cited_record_ids (array).',
        input: JSON.stringify({ claims: evidence.claims, data_gaps: evidence.dataGaps }),
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return { ...fallbackSummary(evidence), llm_used: false, llm_warning: 'LLM provider request failed' };
    const body = await response.json();
    const text = body.output_text || (body.output || []).flatMap(item => item.content || []).map(item => item.text || '').join('');
    const parsed = JSON.parse(text);
    const allowed = new Set(evidence.claims.map(item => item.record_id));
    const cited = Array.isArray(parsed.cited_record_ids) ? parsed.cited_record_ids : [];
    if (!parsed.summary_en || !parsed.summary_hi || cited.length === 0 || cited.some(id => !allowed.has(id))) {
      return { ...fallbackSummary(evidence), llm_used: false, llm_warning: 'LLM output failed evidence validation' };
    }
    return {
      summary_en: parsed.summary_en, summary_hi: parsed.summary_hi,
      cited_record_ids: [...new Set(cited)], llm_used: true,
    };
  } catch (_error) {
    return { ...fallbackSummary(evidence), llm_used: false, llm_warning: 'LLM provider unavailable' };
  }
}

router.post('/generate', async (req, res) => {
  const evidence = await gatherEvidence(req.body?.apiary_id);
  const narrative = await generateNarrative(evidence);
  res.json({
    generated_at: new Date().toISOString(),
    summary_en: narrative.summary_en,
    summary_hi: narrative.summary_hi,
    llm_used: narrative.llm_used,
    ...(narrative.llm_warning ? { llm_warning: narrative.llm_warning } : {}),
    claims: evidence.claims,
    data_gaps: evidence.dataGaps,
    hive_snapshot: evidence.hives,
    drone_flights: evidence.flights.map(item => ({ id: item._id, captured_at: item.captured_at, intersecting_apiaries: item.intersecting_apiaries, intersecting_crops: item.intersecting_crops })),
  });
});

module.exports = router;

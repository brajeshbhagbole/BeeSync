const { Apiary, Hive } = require('../models');

async function seedDemoData() {
  const apiaries = [
    { _id: 'apiary_north', name: 'Najafgarh Apiary', state: 'Delhi', district: 'South West Delhi', village: 'Najafgarh', location: { type: 'Point', coordinates: [76.98, 28.61] } },
    { _id: 'apiary_river', name: 'Yamuna Apiary', state: 'Delhi', district: 'East Delhi', village: 'Mayur Vihar', location: { type: 'Point', coordinates: [77.29, 28.61] } },
  ];
  for (const apiary of apiaries) {
    await Apiary.updateOne({ _id: apiary._id }, { $setOnInsert: { ...apiary, version: 1 } }, { upsert: true });
  }
  await Apiary.updateOne({ _id: 'apiary_north', name: 'North Meadow' }, { $set: { name: 'Najafgarh Apiary', state: 'Delhi', district: 'South West Delhi', village: 'Najafgarh', location: apiaries[0].location } });
  await Apiary.updateOne({ _id: 'apiary_river', name: 'River Orchard' }, { $set: { name: 'Yamuna Apiary', state: 'Delhi', district: 'East Delhi', village: 'Mayur Vihar', location: apiaries[1].location } });
  const hives = [
    { _id: 'hive_101', apiary_id: 'apiary_north', queen_status: 'ACTIVE', frame_count: 8, brood_score: 4, pest_flags: ['mites'], honey_kg: 12.4 },
    { _id: 'hive_102', apiary_id: 'apiary_north', queen_status: 'ACTIVE', frame_count: 10, brood_score: 3, pest_flags: [], honey_kg: 8.7 },
    { _id: 'hive_204', apiary_id: 'apiary_river', queen_status: 'NEEDS_REPLACEMENT', frame_count: 6, brood_score: 2, pest_flags: ['small_hive_beetle'], honey_kg: 5.2 },
  ];
  for (const hive of hives) {
    const versionFields = ['queen_status', 'frame_count', 'brood_score', 'pest_flags', 'honey_kg'];
    await Hive.updateOne(
      { _id: hive._id },
      { $setOnInsert: {
        ...hive, version: 1,
        field_versions: Object.fromEntries(versionFields.map(field => [field, 1])),
        applied_tx_ids: [],
      } },
      { upsert: true },
    );
  }
}

module.exports = { seedDemoData };

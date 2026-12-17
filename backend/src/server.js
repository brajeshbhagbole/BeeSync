require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { seedDemoData } = require('./services/bootstrap');
require('./models');

const port = Number(process.env.PORT || 4000);

async function start() {
  await connectDB(process.env.MONGO_URI);
  if (process.env.SEED_DEMO_DATA === 'true') await seedDemoData();
  return app.listen(port, () => console.log(`BeeSync API running on port ${port}`));
}

if (require.main === module) {
  start().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { start };

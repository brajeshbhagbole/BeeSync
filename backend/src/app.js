const express = require('express');
const cors = require('cors');
const syncRouter = require('./routes/sync');
const { router: mediaRouter, uploadDirectory } = require('./routes/media');
const adminRouter = require('./routes/admin');
const geospatialRouter = require('./routes/geospatial');
const briefsRouter = require('./routes/briefs');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadDirectory, { fallthrough: false, dotfiles: 'deny', index: false }));
app.get('/health', (_req, res) => res.json({ ok: true, service: 'beesync-api', time: new Date().toISOString() }));
app.use('/api/sync', syncRouter);
app.use('/api/media', mediaRouter);
app.use('/api/geospatial', geospatialRouter);
app.use('/api', geospatialRouter);
app.use('/api/briefs', briefsRouter);
app.use('/api', adminRouter);

app.use(errorHandler);

module.exports = app;

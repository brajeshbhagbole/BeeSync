const express = require('express');
const { createBatch, pullChanges } = require('../controllers/syncController');
const router = express.Router();

router.post('/batch', createBatch);
router.get('/pull', pullChanges);

module.exports = router;

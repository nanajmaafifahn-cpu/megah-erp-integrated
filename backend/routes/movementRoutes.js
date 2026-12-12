const express = require('express');
const { listMovements } = require('../controllers/movementController');
const { postBatchSpkIssue } = require('../controllers/transactionController');

const router = express.Router();
router.get('/', listMovements);
router.post('/batch-spk', postBatchSpkIssue);

module.exports = router;

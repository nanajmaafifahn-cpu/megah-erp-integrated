const express = require('express');
const { getReferences, postGoodsReceipt, postGoodsIssue } = require('../controllers/transactionController');

const router = express.Router();
router.get('/references', getReferences);
router.post('/goods-receipt', postGoodsReceipt);
router.post('/goods-issue', postGoodsIssue);

module.exports = router;

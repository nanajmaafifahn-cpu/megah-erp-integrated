const express = require('express');
const {
  getFgStock,
  getIntegrationLot,
  postSalesDeduct,
} = require('../controllers/integrationController');

const router = express.Router();

router.get('/fg-stock', getFgStock);
router.get('/lot/:serial_number', getIntegrationLot);
router.post('/sales-deduct', postSalesDeduct);

module.exports = router;

const express = require('express');
const { listLots, getLotBySerial, markLotSurveyed, getLotHistory } = require('../controllers/lotController');

const router = express.Router();
router.get('/', listLots);
router.patch('/:id/survey', markLotSurveyed);
router.get('/:serial/history', getLotHistory);
router.get('/:serial', getLotBySerial);

module.exports = router;

const express = require('express');
const { getSimilarityForecast } = require('../controllers/analyticsController');

const router = express.Router();
router.get('/similarity-forecast', getSimilarityForecast);

module.exports = router;

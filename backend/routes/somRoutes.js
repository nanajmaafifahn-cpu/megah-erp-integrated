const express = require('express');
const { getState, initState, saveState, resetState } = require('../controllers/somController');

const router = express.Router();

router.get('/state', getState);
router.put('/state', saveState);
router.post('/init', initState);
router.post('/reset', resetState);

module.exports = router;

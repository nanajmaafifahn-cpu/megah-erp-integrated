const express = require('express');
const { listMaterials, createMaterial, updateMaterial } = require('../controllers/materialController');

const router = express.Router();
router.get('/', listMaterials);
router.post('/', createMaterial);
router.put('/:id', updateMaterial);

module.exports = router;

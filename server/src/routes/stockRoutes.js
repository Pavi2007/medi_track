
const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const { getStockOverview } = require('../controllers/stockController');

// Get stock overview
router.get('/', authMiddleware, getStockOverview);

module.exports = router;

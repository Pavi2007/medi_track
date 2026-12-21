
const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');

const {
  addRefill,
  getRefillHistory,
  updateRefill,
  deleteRefill,
} = require('../controllers/refillController');

router.post('/', authMiddleware, addRefill);
router.get('/', authMiddleware, getRefillHistory);
router.put('/:id', authMiddleware, updateRefill);
router.delete('/:id', authMiddleware, deleteRefill);

module.exports = router;

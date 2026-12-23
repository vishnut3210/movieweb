const express = require('express');
const { z } = require('zod');
const {
  listShows,
  getShowById,
  getShowSeats,
  holdSeats,
  releaseShowSeats,
} = require('../controllers/showController');
const { protect, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const holdSchema = z.object({
  seatIds: z.array(z.string().min(2).max(6)).min(1, 'Select at least one seat'),
});

router.get('/', listShows);
router.get('/:id', getShowById);
router.get('/:id/seats', optionalAuth, getShowSeats);
router.post('/:id/hold', protect, validate(holdSchema), holdSeats);
router.post('/:id/release', protect, releaseShowSeats);

module.exports = router;

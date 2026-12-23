const express = require('express');
const { z } = require('zod');
const { updateReview, deleteReview } = require('../controllers/reviewController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const updateSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  comment: z.string().trim().min(4).max(800).optional(),
});

router.use(protect);
router.put('/:id', validate(updateSchema), updateReview);
router.delete('/:id', deleteReview);

module.exports = router;

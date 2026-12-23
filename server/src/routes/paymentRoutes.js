const express = require('express');
const { z } = require('zod');
const {
  createOrder,
  simulateDemoPayment,
  verifyPayment,
} = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createOrderSchema = z.object({
  bookingId: z.string().min(12),
});

const verifySchema = z.object({
  bookingId: z.string().min(12),
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(8),
});

router.use(protect);

router.post('/create-order', validate(createOrderSchema), createOrder);
router.post('/demo-pay', validate(createOrderSchema), simulateDemoPayment);
router.post('/verify', validate(verifySchema), verifyPayment);

module.exports = router;

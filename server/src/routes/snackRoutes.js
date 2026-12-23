const express = require('express');
const { z } = require('zod');
const {
  getMenu,
  createSnackOrder,
  demoPaySnackOrder,
  verifySnackOrder,
  listMySnackOrders,
} = require('../controllers/snackController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createOrderSchema = z.object({
  bookingId: z.string().min(12),
  items: z
    .array(
      z.object({
        snackId: z.string().min(12),
        size: z.string().min(1),
        quantity: z.coerce.number().int().min(1).max(15),
      })
    )
    .min(1, 'Cart cannot be empty.'),
});

const demoPaySchema = z.object({
  snackOrderId: z.string().min(12),
});

const verifySchema = z.object({
  snackOrderId: z.string().min(12),
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(8),
});

router.get('/menu', getMenu);
router.post('/orders', protect, validate(createOrderSchema), createSnackOrder);
router.post('/orders/demo-pay', protect, validate(demoPaySchema), demoPaySnackOrder);
router.post('/orders/verify', protect, validate(verifySchema), verifySnackOrder);
router.get('/orders/my', protect, listMySnackOrders);

module.exports = router;

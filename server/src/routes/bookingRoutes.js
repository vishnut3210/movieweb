const express = require('express');
const {
  listMyBookings,
  getBookingById,
  downloadTicketPDF,
  cancelBooking,
} = require('../controllers/bookingController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/my', listMyBookings);
router.get('/:id', getBookingById);
router.get('/:id/ticket.pdf', downloadTicketPDF);
router.post('/:id/cancel', cancelBooking);

module.exports = router;

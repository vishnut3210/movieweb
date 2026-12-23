const env = require('../config/env');

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Authoritative server-side fare calculation.
 * Never trust totals or seat prices sent from the browser.
 */
function calculatePricing(seats = []) {
  const seatSubtotal = round2(seats.reduce((sum, s) => sum + Number(s.price || 0), 0));
  const convenienceFee = round2(seats.length * env.convenienceFeePerSeat);
  const gstAmount = round2(convenienceFee * env.gstRate);
  const totalAmount = round2(seatSubtotal + convenienceFee + gstAmount);

  return {
    seatSubtotal,
    convenienceFee,
    gstAmount,
    totalAmount,
    amountInPaise: Math.round(totalAmount * 100),
    currency: 'INR',
  };
}

module.exports = { calculatePricing, round2 };

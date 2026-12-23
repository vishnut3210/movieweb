const Razorpay = require('razorpay');
const env = require('./env');

let razorpayClient = null;
if (env.hasRazorpay) {
  razorpayClient = new Razorpay({
    key_id: env.razorpayKeyId,
    key_secret: env.razorpayKeySecret,
  });
}

module.exports = {
  razorpayClient,
  isConfigured: env.hasRazorpay,
  demoMode: !env.hasRazorpay && env.demoPaymentMode,
  keyId: env.hasRazorpay ? env.razorpayKeyId : env.demoPaymentMode ? 'rzp_test_demo_imovies' : '',
};

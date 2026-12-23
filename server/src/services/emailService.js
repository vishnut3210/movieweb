const { transporter, isConfigured } = require('../config/mailer');
const env = require('../config/env');

async function sendBookingConfirmationEmail({ to, userName, booking, pdfBuffer }) {
  const movieTitle = booking.movieId?.title || 'your movie';
  const theatreName = booking.theatreId?.name || 'IMovies Cinema';
  const showDate = booking.showId?.startTime
    ? new Date(booking.showId.startTime).toLocaleString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
  const seats = (booking.seats || []).map((s) => s.seatId).join(', ');

  if (!isConfigured || !transporter) {
    console.log(
      `[email:preview] Booking confirmation for ${to} | Code: ${booking.bookingCode} | Movie: ${movieTitle} | Seats: ${seats} | PDF attached: ${Boolean(pdfBuffer)}`
    );
    return { sent: false, preview: true };
  }

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;background:#0B0508;color:#F8F4F6;padding:28px;border-radius:14px;border:1px solid #FFB347;">
      <h1 style="color:#FFB347;letter-spacing:3px;margin:0 0 8px;">IMOVIES</h1>
      <p style="color:#CBB8BF;margin:0 0 18px;">Your seat is confirmed, ${userName || 'Guest'}.</p>
      <div style="background:#16070D;padding:18px;border-radius:10px;border:1px solid #6E0018;">
        <h2 style="margin:0 0 8px;color:#FFFFFF;">${movieTitle}</h2>
        <p style="margin:4px 0;color:#CBB8BF;"><strong>Theatre:</strong> ${theatreName}</p>
        <p style="margin:4px 0;color:#CBB8BF;"><strong>Showtime:</strong> ${showDate}</p>
        <p style="margin:4px 0;color:#CBB8BF;"><strong>Seats:</strong> ${seats}</p>
        <p style="margin:4px 0;color:#FFB347;"><strong>Booking Code:</strong> ${booking.bookingCode}</p>
        <p style="margin:10px 0 0;color:#FFFFFF;"><strong>Total Paid:</strong> ₹${booking.pricing.totalAmount.toFixed(2)}</p>
      </div>
      <p style="color:#8F7780;font-size:12px;margin-top:18px;">Your PDF ticket with QR entry code is attached to this email.</p>
    </div>
  `;

  await transporter.sendMail({
    from: env.smtpFrom,
    to,
    subject: `Your IMovies Ticket — ${movieTitle} (${booking.bookingCode})`,
    html,
    attachments: pdfBuffer
      ? [
          {
            filename: `IMovies-${booking.bookingCode}.pdf`,
            content: pdfBuffer,
            contentType: 'application/pdf',
          },
        ]
      : [],
  });

  return { sent: true, preview: false };
}

module.exports = { sendBookingConfirmationEmail };

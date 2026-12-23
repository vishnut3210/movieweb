const PDFDocument = require('pdfkit');
const { generateQRBuffer } = require('./qrService');

function formatDateTime(dateInput) {
  const d = new Date(dateInput);
  return {
    date: d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    time: d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }),
  };
}

async function generateTicketPDFBuffer(booking) {
  const qrBuffer = await generateQRBuffer(booking.qrPayload || booking.bookingCode);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: [660, 320],
      margin: 0,
      info: {
        Title: `IMovies Ticket - ${booking.bookingCode}`,
        Author: 'IMovies Cinema',
      },
    });

    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const movieTitle = booking.movieId?.title || 'IMovies Feature';
    const theatreName = booking.theatreId?.name || 'IMovies Cinema';
    const theatreCity = booking.theatreId?.city || '';
    const screenName = booking.showId?.screenName || 'Audi 1';
    const format = booking.showId?.format || '2D';
    const { date, time } = formatDateTime(booking.showId?.startTime || Date.now());
    const seatLabels = (booking.seats || []).map((s) => s.seatId).join(', ');

    // Dark obsidian background
    doc.rect(0, 0, 660, 320).fill('#0B0508');
    // Subtle crimson gradient accent bar
    doc.rect(0, 0, 12, 320).fill('#FF2A1A');
    doc.rect(12, 0, 648, 320).fill('#13060C');

    // Outer gold foil frame
    doc.lineWidth(2).strokeColor('#FFB347').roundedRect(20, 18, 620, 284, 12).stroke();
    // Dashed stub perforation
    doc
      .lineWidth(1.2)
      .strokeColor('#8C5A2B')
      .dash(6, { space: 5 })
      .moveTo(458, 22)
      .lineTo(458, 298)
      .stroke()
      .undash();

    // Brand header
    doc.fillColor('#FFB347').font('Helvetica-Bold').fontSize(15).text('IMOVIES', 42, 36);
    doc
      .fillColor('#FF2A1A')
      .roundedRect(352, 33, 84, 22, 11)
      .fill()
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(format.toUpperCase(), 352, 40, { width: 84, align: 'center' });

    // Movie Title
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(24)
      .text(movieTitle.toUpperCase(), 42, 74, { width: 394, ellipsis: true });

    doc
      .fillColor('#CBB8BF')
      .font('Helvetica')
      .fontSize(10.5)
      .text(`${theatreName}${theatreCity ? ` • ${theatreCity}` : ''}`, 42, 108, {
        width: 394,
        ellipsis: true,
      });

    // Divider line
    doc.lineWidth(1).strokeColor('#6E0018').moveTo(42, 132).lineTo(436, 132).stroke();

    const drawField = (label, value, x, y, w = 180) => {
      doc.fillColor('#FFB347').font('Helvetica-Bold').fontSize(8).text(label, x, y);
      doc
        .fillColor('#F8F4F6')
        .font('Helvetica-Bold')
        .fontSize(12)
        .text(String(value), x, y + 12, { width: w, ellipsis: true });
    };

    drawField('DATE', date, 42, 148);
    drawField('SHOWTIME', time, 238, 148);
    drawField('AUDITORIUM', screenName, 42, 194);
    drawField('SEATS', seatLabels, 238, 194, 198);

    // Price summary footer
    doc.lineWidth(0.8).strokeColor('#3B1520').moveTo(42, 240).lineTo(436, 240).stroke();
    doc
      .fillColor('#9F8590')
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        `Subtotal: ₹${booking.pricing.seatSubtotal.toFixed(2)}   |   Conv. Fee: ₹${booking.pricing.convenienceFee.toFixed(2)}   |   GST: ₹${booking.pricing.gstAmount.toFixed(2)}`,
        42,
        252
      );
    doc
      .fillColor('#FFB347')
      .font('Helvetica-Bold')
      .fontSize(12.5)
      .text(`TOTAL PAID: ₹${booking.pricing.totalAmount.toFixed(2)}`, 42, 269);

    doc
      .fillColor('#8F7780')
      .font('Helvetica')
      .fontSize(8.5)
      .text(`BOOKING: ${booking.bookingCode}`, 285, 272, { width: 152, align: 'right' });

    // Right stub QR panel
    doc.roundedRect(486, 48, 134, 134, 10).fill('#FFF9F0');
    doc.image(qrBuffer, 493, 55, { width: 120, height: 120 });

    doc
      .fillColor('#FFB347')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text('SCAN AT ENTRY', 472, 196, { width: 162, align: 'center' });
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(booking.bookingCode, 472, 214, { width: 162, align: 'center' });
    doc
      .fillColor('#CBB8BF')
      .font('Helvetica')
      .fontSize(8)
      .text(
        `Status: ${booking.status.toUpperCase()}\nPlease arrive 15 min prior.`,
        472,
        238,
        { width: 162, align: 'center', lineGap: 3 }
      );

    doc.end();
  });
}

module.exports = { generateTicketPDFBuffer };

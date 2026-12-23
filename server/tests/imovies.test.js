const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const mongoose = require('mongoose');

// Ensure isolated test database & demo payment verification mode
process.env.NODE_ENV = 'test';
process.env.DEMO_PAYMENT_MODE = 'true';
process.env.JWT_SECRET = 'test_jwt_secret_imovies_suite_1234567890';
process.env.CANCELLATION_CUTOFF_MINUTES = '120';

const { createApp } = require('../src/app');
const { seedDatabase } = require('../src/seed/seedData');
const User = require('../src/models/User');
const Movie = require('../src/models/Movie');
const Theatre = require('../src/models/Theatre');
const Show = require('../src/models/Show');
const SeatLock = require('../src/models/SeatLock');
const Booking = require('../src/models/Booking');
const { generateTicketPDFBuffer } = require('../src/services/pdfService');
const { verifyBookingPayload } = require('../src/services/qrService');

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/imovies_test';

let server;
let baseUrl;
let userAToken;
let userBToken;
let adminToken;
let testShow;
let soonShow;

async function api(method, path, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, buffer: buf, headers: res.headers };
  }
  const json = await res.json();
  return { status: res.status, body: json };
}

describe('IMovies Backend Security, Atomic Booking & API Suite', () => {
  before(async () => {
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();
    await seedDatabase({ log: false });

    // Create two test users + login admin
    const regA = await apiStartAndLogin();
    userAToken = regA.userAToken;
    userBToken = regA.userBToken;
    adminToken = regA.adminToken;

    const movie = await Movie.findOne({ status: 'now_showing' });
    const theatre = await Theatre.findOne();
    const screen = theatre.screens[0];

    // Show far in future (cancellable)
    testShow = await Show.create({
      movieId: movie._id,
      theatreId: theatre._id,
      screenId: screen.screenId,
      screenName: screen.name,
      city: theatre.city,
      format: screen.format,
      language: movie.language,
      startTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
      endTime: new Date(Date.now() + 27 * 60 * 60 * 1000),
      seatPricing: screen.categories.map((c) => ({ category: c.name, price: c.price })),
      status: 'scheduled',
    });

    // Show inside 2-hour cutoff window (NOT cancellable)
    soonShow = await Show.create({
      movieId: movie._id,
      theatreId: theatre._id,
      screenId: screen.screenId,
      screenName: screen.name,
      city: theatre.city,
      format: screen.format,
      language: movie.language,
      startTime: new Date(Date.now() + 45 * 60 * 1000),
      endTime: new Date(Date.now() + 180 * 60 * 1000),
      seatPricing: screen.categories.map((c) => ({ category: c.name, price: c.price })),
      status: 'scheduled',
    });

    await SeatLock.syncIndexes();
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  async function apiStartAndLogin() {
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;

    const rA = await api('POST', '/auth/register', {
      body: { name: 'Alice Test', email: 'alice@test.dev', password: 'Password@1' },
    });
    const rB = await api('POST', '/auth/register', {
      body: { name: 'Bob Test', email: 'bob@test.dev', password: 'Password@1' },
    });
    const rAdm = await api('POST', '/auth/login', {
      body: { email: 'admin@imovies.dev', password: process.env.SEED_ADMIN_PASSWORD || 'Admin@1234' },
    });

    return {
      userAToken: rA.body.token,
      userBToken: rB.body.token,
      adminToken: rAdm.body.token,
    };
  }

  it('prevents two users from concurrently holding the exact same seat (atomic lock)', async () => {
    const [resA, resB] = await Promise.all([
      api('POST', `/shows/${testShow._id}/hold`, {
        token: userAToken,
        body: { seatIds: ['A1'] },
      }),
      api('POST', `/shows/${testShow._id}/hold`, {
        token: userBToken,
        body: { seatIds: ['A1'] },
      }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const loser = resA.status === 409 ? resA : resB;
    assert.equal(loser.body.code, 'SEAT_UNAVAILABLE');
  });

  it('rolls back partial locks if one seat in a multi-seat hold is already taken', async () => {
    // A1 is already held by the winner above; requesting A2 + A1 must NOT leak a lock on A2
    const attempt = await api('POST', `/shows/${testShow._id}/hold`, {
      token: userBToken,
      body: { seatIds: ['A2', 'A1'] },
    });
    assert.equal(attempt.status, 409);

    const leaked = await SeatLock.findOne({ showId: testShow._id, seatId: 'A2' });
    assert.equal(leaked, null);
  });

  it('reclaims expired held seats atomically for another user', async () => {
    // Hold B1 with userA, then artificially expire it in DB
    const holdA = await api('POST', `/shows/${testShow._id}/hold`, {
      token: userAToken,
      body: { seatIds: ['B1'] },
    });
    assert.equal(holdA.status, 201);

    await SeatLock.updateOne(
      { showId: testShow._id, seatId: 'B1' },
      { $set: { expiresAt: new Date(Date.now() - 5000) } }
    );

    const holdB = await api('POST', `/shows/${testShow._id}/hold`, {
      token: userBToken,
      body: { seatIds: ['B1'] },
    });
    assert.equal(holdB.status, 201);
  });

  it('rejects tampered Razorpay signatures and confirms valid signatures with QR + PDF', async () => {
    const hold = await api('POST', `/shows/${testShow._id}/hold`, {
      token: userAToken,
      body: { seatIds: ['C3', 'C4'] },
    });
    assert.equal(hold.status, 201);
    const bookingId = hold.body.bookingId;

    const order = await api('POST', '/payments/create-order', {
      token: userAToken,
      body: { bookingId },
    });
    assert.equal(order.status, 200);
    assert.equal(order.body.isDemo, true);

    // Tampered signature MUST fail
    const tampered = await api('POST', '/payments/verify', {
      token: userAToken,
      body: {
        bookingId,
        razorpay_order_id: order.body.orderId,
        razorpay_payment_id: 'pay_fake_999',
        razorpay_signature: crypto.randomBytes(32).toString('hex'),
      },
    });
    assert.equal(tampered.status, 400);
    assert.equal(tampered.body.code, 'INVALID_SIGNATURE');

    // Valid signature via server HMAC succeeds
    const validPay = await api('POST', '/payments/demo-pay', {
      token: userAToken,
      body: { bookingId },
    });
    const verified = await api('POST', '/payments/verify', {
      token: userAToken,
      body: { bookingId, ...validPay.body },
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.booking.status, 'confirmed');
    assert.ok(verified.body.booking.qrPayload.startsWith('IMV1:'));
    assert.ok(verifyBookingPayload(verified.body.booking.qrPayload).valid);

    // PDF ticket endpoint returns valid PDF binary
    const pdfRes = await api('GET', `/bookings/${bookingId}/ticket.pdf`, {
      token: userAToken,
    });
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.buffer.subarray(0, 4).toString('ascii'), '%PDF');

    // Admin ticket verify + check-in + double-check-in guard
    const qrPayload = verified.body.booking.qrPayload;
    const v1 = await api('POST', '/admin/tickets/verify', {
      token: adminToken,
      body: { code: qrPayload },
    });
    assert.equal(v1.status, 200);
    assert.equal(v1.body.validForEntry, true);

    const ci1 = await api('POST', '/admin/tickets/check-in', {
      token: adminToken,
      body: { code: qrPayload },
    });
    assert.equal(ci1.status, 200);

    const ci2 = await api('POST', '/admin/tickets/check-in', {
      token: adminToken,
      body: { code: qrPayload },
    });
    assert.equal(ci2.status, 409);
    assert.equal(ci2.body.code, 'ALREADY_CHECKED_IN');
  });

  it('enforces strict admin role RBAC on server APIs', async () => {
    const anon = await api('GET', '/admin/overview');
    assert.equal(anon.status, 401);

    const regular = await api('GET', '/admin/overview', { token: userAToken });
    assert.equal(regular.status, 403);
    assert.equal(regular.body.code, 'FORBIDDEN');

    const admin = await api('GET', '/admin/overview', { token: adminToken });
    assert.equal(admin.status, 200);
    assert.ok(admin.body.stats.confirmedBookings >= 1);
  });

  it('blocks cancellation after cutoff window and allows eligible cancellations', async () => {
    // 1. Eligible booking (24h before showtime)
    const h1 = await api('POST', `/shows/${testShow._id}/hold`, {
      token: userBToken,
      body: { seatIds: ['D5'] },
    });
    const o1 = await api('POST', '/payments/create-order', { token: userBToken, body: { bookingId: h1.body.bookingId } });
    const p1 = await api('POST', '/payments/demo-pay', { token: userBToken, body: { bookingId: h1.body.bookingId } });
    await api('POST', '/payments/verify', { token: userBToken, body: { bookingId: h1.body.bookingId, ...p1.body } });

    const cancelOk = await api('POST', `/bookings/${h1.body.bookingId}/cancel`, {
      token: userBToken,
      body: { reason: 'Change of plans' },
    });
    assert.equal(cancelOk.status, 200);
    assert.equal(cancelOk.body.booking.status, 'cancelled');

    // Seat D5 should be freed immediately
    const lockD5 = await SeatLock.findOne({ showId: testShow._id, seatId: 'D5' });
    assert.equal(lockD5, null);

    // 2. Too-late booking (45m before showtime < 120m cutoff)
    const h2 = await api('POST', `/shows/${soonShow._id}/hold`, {
      token: userBToken,
      body: { seatIds: ['E1'] },
    });
    await api('POST', '/payments/create-order', { token: userBToken, body: { bookingId: h2.body.bookingId } });
    const p2 = await api('POST', '/payments/demo-pay', { token: userBToken, body: { bookingId: h2.body.bookingId } });
    await api('POST', '/payments/verify', { token: userBToken, body: { bookingId: h2.body.bookingId, ...p2.body } });

    const cancelLate = await api('POST', `/bookings/${h2.body.bookingId}/cancel`, {
      token: userBToken,
      body: { reason: 'Late cancel' },
    });
    assert.equal(cancelLate.status, 400);
    assert.equal(cancelLate.body.code, 'PAST_CANCELLATION_CUTOFF');
  });

  it('prevents overlapping shows on the same screen via admin API', async () => {
    const movie = await Movie.findOne({ status: 'now_showing' });
    const res = await api('POST', '/admin/shows', {
      token: adminToken,
      body: {
        movieId: String(movie._id),
        theatreId: String(testShow.theatreId),
        screenId: testShow.screenId,
        startTime: new Date(testShow.startTime.getTime() + 30 * 60 * 1000).toISOString(),
      },
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'SHOW_CONFLICT');
  });

  it('rejects direct PDF generation check cleanly', async () => {
    const booking = await Booking.findOne({ status: 'confirmed' })
      .populate('movieId')
      .populate('theatreId')
      .populate('showId');
    assert.ok(booking);
    const pdf = await generateTicketPDFBuffer(booking);
    assert.ok(pdf.length > 500);
    assert.equal(pdf.subarray(0, 4).toString('ascii'), '%PDF');
  });

  it('supports bilingual English & Telugu title search, language filter, and AP/TS cities', async () => {
    // 12 real seeded Telugu movies (8 Now Showing + 4 Coming Soon)
    const tel = await api('GET', '/movies?language=Telugu');
    assert.equal(tel.status, 200);
    assert.equal(tel.body.count, 12);

    // Search by Telugu script title
    const byTelugu = await api('GET', `/movies?q=${encodeURIComponent('పెద్ది')}`);
    assert.equal(byTelugu.status, 200);
    assert.equal(byTelugu.body.movies[0].slug, 'peddi');

    // Search by English title
    const byEnglish = await api('GET', '/movies?q=Vrushakarma');
    assert.equal(byEnglish.status, 200);
    assert.equal(byEnglish.body.movies[0].slug, 'vrushakarma');
    assert.equal(byEnglish.body.movies[0].posterUrl, '/posters/vrushakarma.jpg');

    // All 5 requested cities seeded
    const citiesRes = await api('GET', '/theatres/cities');
    assert.equal(citiesRes.status, 200);
    for (const city of ['Hyderabad', 'Vijayawada', 'Visakhapatnam', 'Nellore', 'Tirupati']) {
      assert.ok(citiesRes.body.cities.includes(city), `Missing city ${city}`);
    }

    // Admin can add, edit, and remove a Telugu movie
    const created = await api('POST', '/admin/movies', {
      token: adminToken,
      body: {
        title: 'Krishna Delta',
        titleTelugu: 'కృష్ణా డెల్టా',
        description: 'A dramatic saga along the coastal delta.',
        genre: ['Drama'],
        language: 'Telugu',
        durationMinutes: 145,
        releaseDate: new Date().toISOString(),
        trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      },
    });
    assert.equal(created.status, 201);
    const id = created.body.movie._id;

    const edited = await api('PUT', `/admin/movies/${id}`, {
      token: adminToken,
      body: { titleTelugu: 'కృష్ణా తరంగం', rating: 8.9 },
    });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.movie.titleTelugu, 'కృష్ణా తరంగం');

    const removed = await api('DELETE', `/admin/movies/${id}?hard=true`, {
      token: adminToken,
    });
    assert.equal(removed.status, 200);
  });

  it('supports Food & Drinks separate Razorpay verification, atomic stock decrement, and pickup QR', async () => {
    const menu = await api('GET', '/snacks/menu');
    assert.equal(menu.status, 200);
    assert.ok(menu.body.count >= 6);

    const item = menu.body.items[0];
    const variant = item.variants[0];
    const beforeStock = variant.stock;

    // Grab an existing confirmed booking owned by userA
    const myB = await api('GET', '/bookings/my', { token: userAToken });
    const confirmedBooking = myB.body.bookings.find((b) => b.status === 'confirmed');
    assert.ok(confirmedBooking);

    const create = await api('POST', '/snacks/orders', {
      token: userAToken,
      body: {
        bookingId: confirmedBooking._id,
        items: [{ snackId: item._id, size: variant.size, quantity: 2 }],
      },
    });
    assert.equal(create.status, 201);
    const snackOrderId = create.body.snackOrder._id;

    const demoPay = await api('POST', '/snacks/orders/demo-pay', {
      token: userAToken,
      body: { snackOrderId },
    });
    const verified = await api('POST', '/snacks/orders/verify', {
      token: userAToken,
      body: { snackOrderId, ...demoPay.body },
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.snackOrder.status, 'confirmed');
    assert.ok(verified.body.snackOrder.qrPayload.startsWith('IMVS1:'));

    const menuAfter = await api('GET', '/snacks/menu');
    const updatedItem = menuAfter.body.items.find((i) => i._id === item._id);
    const updatedVariant = updatedItem.variants.find((v) => v.size === variant.size);
    assert.equal(updatedVariant.stock, beforeStock - 2);
  });

  it('never attaches real TMDB people to fictional movies', async () => {
    const fic = await api('GET', '/movies/solar-drift/credits');
    assert.equal(fic.status, 200);
    assert.equal(fic.body.source, 'local_fictional');
    assert.equal(fic.body.attribution, null);
  });

  it('enforces verified-booking-only Customer Reviews, single review per user, edit & admin delete', async () => {
    const dada = (await api('GET', '/movies?q=Dada')).body.movies[0];
    assert.ok(dada);

    // userB has NO confirmed booking for Dada -> blocked? (check using a movie userB didn't book)
    const unbookedMovie = (await api('GET', '/movies?q=Solar+Drift')).body.movies[0];
    const blocked = await api('POST', `/movies/${unbookedMovie._id}/reviews`, {
      token: userBToken,
      body: { rating: 5, comment: 'Trying without a ticket' },
    });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'BOOKING_REQUIRED');

    // userA HAS a confirmed booking for testShow's movie
    const bookedMovieId = testShow.movieId;
    const posted = await api('POST', `/movies/${bookedMovieId}/reviews`, {
      token: userAToken,
      body: { rating: 5, comment: 'Incredible theatre sound and visuals!' },
    });
    assert.equal(posted.status, 201);
    const reviewId = posted.body.review._id;

    // Duplicate review blocked
    const dup = await api('POST', `/movies/${bookedMovieId}/reviews`, {
      token: userAToken,
      body: { rating: 4, comment: 'Second review attempt' },
    });
    assert.equal(dup.status, 409);

    // Owner edit allowed
    const edited = await api('PUT', `/reviews/${reviewId}`, {
      token: userAToken,
      body: { rating: 4, comment: 'Updated honest review after rewatch!' },
    });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.review.rating, 4);

    // Admin moderation delete
    const modDel = await api('DELETE', `/admin/reviews/${reviewId}`, {
      token: adminToken,
    });
    assert.equal(modDel.status, 200);
  });

  it('finds nearest cinemas using MongoDB geospatial $geoNear query', async () => {
    await Theatre.syncIndexes();
    // Coordinates inside Vijayawada (near Benz Circle)
    const nearVja = await api('GET', '/theatres/nearby?lat=16.5062&lng=80.6480&maxDistanceKm=300');
    assert.equal(nearVja.status, 200);
    assert.equal(nearVja.body.nearestCity, 'Vijayawada');
    assert.ok(nearVja.body.theatres.length >= 2);
    assert.ok(nearVja.body.theatres[0].distanceKm <= nearVja.body.theatres[1].distanceKm);
  });
});

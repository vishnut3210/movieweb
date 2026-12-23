const SeatLock = require('../models/SeatLock');
const env = require('../config/env');
const { AppError } = require('../utils/errors');
const { generateHoldToken } = require('../utils/codeGenerator');

function getScreenFromTheatre(theatre, screenId) {
  const screen = theatre?.screens?.find((s) => s.screenId === screenId);
  if (!screen) {
    throw new AppError('Screen configuration not found for this show.', 404, 'SCREEN_NOT_FOUND');
  }
  return screen;
}

function buildSeatCatalog(show, theatre) {
  const screen = getScreenFromTheatre(theatre, show.screenId);
  const overrideMap = new Map(
    (show.seatPricing || []).map((entry) => [entry.category.toLowerCase(), entry.price])
  );

  const seatsById = new Map();
  const rows = [];

  for (const cat of screen.categories) {
    const price = overrideMap.has(cat.name.toLowerCase())
      ? overrideMap.get(cat.name.toLowerCase())
      : cat.price;

    for (const rowLabel of cat.rows) {
      const normalizedRow = String(rowLabel).toUpperCase().trim();
      const rowSeats = [];
      for (let col = 1; col <= screen.seatsPerRow; col++) {
        const seatId = `${normalizedRow}${col}`;
        const seatSpec = {
          seatId,
          row: normalizedRow,
          col,
          category: cat.name,
          price,
        };
        seatsById.set(seatId, seatSpec);
        rowSeats.push(seatSpec);
      }
      rows.push({
        row: normalizedRow,
        category: cat.name,
        price,
        seats: rowSeats,
      });
    }
  }

  return { screen, seatsById, rows };
}

async function buildShowSeatMap(show, theatre, viewerUserId = null) {
  const { screen, rows } = buildSeatCatalog(show, theatre);
  const now = new Date();
  const locks = await SeatLock.find({
    showId: show._id,
    $or: [{ status: 'booked' }, { status: 'held', expiresAt: { $gt: now } }],
  }).lean();

  const lockMap = new Map();
  for (const lock of locks) {
    lockMap.set(lock.seatId, lock);
  }

  let availableCount = 0;
  let totalCount = 0;

  const hydratedRows = rows.map((row) => ({
    row: row.row,
    category: row.category,
    price: row.price,
    seats: row.seats.map((seat) => {
      totalCount += 1;
      const lock = lockMap.get(seat.seatId);
      let state = 'available';
      let expiresAt = null;
      if (lock) {
        if (lock.status === 'booked') {
          state = 'booked';
        } else if (viewerUserId && String(lock.heldBy) === String(viewerUserId)) {
          state = 'held_by_me';
          expiresAt = lock.expiresAt;
        } else {
          state = 'held';
          expiresAt = lock.expiresAt;
        }
      } else {
        availableCount += 1;
      }

      return {
        ...seat,
        state,
        expiresAt,
      };
    }),
  }));

  return {
    screen: {
      screenId: screen.screenId,
      name: screen.name,
      format: screen.format,
      seatsPerRow: screen.seatsPerRow,
      aisleAfterCols: screen.aisleAfterCols || [],
      categories: screen.categories.map((cat) => {
        const override = (show.seatPricing || []).find(
          (p) => p.category.toLowerCase() === cat.name.toLowerCase()
        );
        return {
          name: cat.name,
          rows: cat.rows,
          price: override ? override.price : cat.price,
        };
      }),
    },
    rows: hydratedRows,
    stats: {
      total: totalCount,
      available: availableCount,
      unavailable: totalCount - availableCount,
    },
    serverTime: now.toISOString(),
  };
}

/**
 * Atomically claim a single seat lock.
 * Strategy works on both standalone MongoDB and Atlas replica sets without requiring transactions:
 * 1) Try atomic reclaim of an expired held lock (or refresh caller's own active held lock).
 * 2) Otherwise insert a new document — unique index { showId, seatId } prevents any race condition.
 */
async function claimSingleSeat({ showId, seat, userId, holdToken, now, expiresAt }) {
  // Attempt to reclaim expired hold OR renew this same user's active unbooked hold
  const reclaimed = await SeatLock.findOneAndUpdate(
    {
      showId,
      seatId: seat.seatId,
      status: 'held',
      bookingId: null,
      $or: [{ expiresAt: { $lte: now } }, { heldBy: userId }],
    },
    {
      $set: {
        category: seat.category,
        price: seat.price,
        heldBy: userId,
        holdToken,
        expiresAt,
      },
    },
    { new: true }
  );

  if (reclaimed) {
    return reclaimed;
  }

  // No reclaimable lock matched; try inserting a brand-new lock.
  try {
    return await SeatLock.create({
      showId,
      seatId: seat.seatId,
      category: seat.category,
      price: seat.price,
      status: 'held',
      heldBy: userId,
      holdToken,
      bookingId: null,
      expiresAt,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      // Another user inserted it concurrently or holds/booked it right now
      return null;
    }
    throw err;
  }
}

async function holdSeatsAtomically({ show, theatre, seatIds, userId, holdMinutes }) {
  const uniqueIds = [...new Set((seatIds || []).map((id) => String(id).toUpperCase().trim()))].filter(
    Boolean
  );

  if (uniqueIds.length === 0) {
    throw new AppError('Please select at least one seat.', 400, 'NO_SEATS_SELECTED');
  }
  if (uniqueIds.length > env.maxSeatsPerBooking) {
    throw new AppError(
      `You can reserve at most ${env.maxSeatsPerBooking} seats per booking.`,
      400,
      'TOO_MANY_SEATS'
    );
  }

  const { seatsById } = buildSeatCatalog(show, theatre);
  const requestedSeats = [];
  for (const id of uniqueIds) {
    const spec = seatsById.get(id);
    if (!spec) {
      throw new AppError(`Seat ${id} does not exist in this auditorium.`, 400, 'INVALID_SEAT');
    }
    requestedSeats.push(spec);
  }

  const minutes = holdMinutes ?? env.seatHoldMinutes;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + minutes * 60 * 1000);
  const holdToken = generateHoldToken();
  const claimedSeatIds = [];

  try {
    for (const seat of requestedSeats) {
      const lock = await claimSingleSeat({
        showId: show._id,
        seat,
        userId,
        holdToken,
        now,
        expiresAt,
      });
      if (!lock) {
        throw new AppError(
          `Seat ${seat.seatId} is currently held or already booked by another guest.`,
          409,
          'SEAT_UNAVAILABLE',
          { seatId: seat.seatId }
        );
      }
      claimedSeatIds.push(seat.seatId);
    }
  } catch (err) {
    // Immediate rollback of every seat locked in this request so no partial holds leak
    if (claimedSeatIds.length > 0) {
      await SeatLock.deleteMany({
        showId: show._id,
        seatId: { $in: claimedSeatIds },
        heldBy: userId,
        holdToken,
        status: 'held',
        bookingId: null,
      });
    }
    throw err;
  }

  return {
    holdToken,
    expiresAt,
    seats: requestedSeats.map((s) => ({
      seatId: s.seatId,
      category: s.category,
      price: s.price,
    })),
  };
}

async function releaseSeats({ showId, seatIds, userId, holdToken = null }) {
  const filter = {
    showId,
    heldBy: userId,
    status: 'held',
    bookingId: null,
  };
  if (Array.isArray(seatIds) && seatIds.length > 0) {
    filter.seatId = { $in: seatIds.map((s) => String(s).toUpperCase().trim()) };
  }
  if (holdToken) {
    filter.holdToken = holdToken;
  }
  const result = await SeatLock.deleteMany(filter);
  return result.deletedCount;
}

async function confirmHeldSeats({ showId, seatIds, userId, bookingId, holdToken }) {
  const now = new Date();
  const normalizedIds = seatIds.map((s) => String(s).toUpperCase().trim());
  const confirmed = [];

  try {
    for (const seatId of normalizedIds) {
      const updated = await SeatLock.findOneAndUpdate(
        {
          showId,
          seatId,
          heldBy: userId,
          holdToken,
          status: 'held',
          expiresAt: { $gt: now },
        },
        {
          $set: {
            status: 'booked',
            bookingId,
            expiresAt: null,
          },
        },
        { new: true }
      );

      if (!updated) {
        throw new AppError(
          `Your hold on seat ${seatId} expired before payment completed. Please select seats again.`,
          409,
          'HOLD_EXPIRED',
          { seatId }
        );
      }
      confirmed.push(seatId);
    }
  } catch (err) {
    // Revert any partially transitioned locks in this request back to held state
    if (confirmed.length > 0) {
      const restoreExpiry = new Date(Date.now() + 2 * 60 * 1000);
      await SeatLock.updateMany(
        {
          showId,
          seatId: { $in: confirmed },
          bookingId,
          status: 'booked',
        },
        {
          $set: {
            status: 'held',
            bookingId: null,
            expiresAt: restoreExpiry,
          },
        }
      );
    }
    throw err;
  }

  return confirmed;
}

async function releaseBookedSeats({ showId, seatIds, bookingId }) {
  const result = await SeatLock.deleteMany({
    showId,
    bookingId,
    seatId: { $in: seatIds.map((s) => String(s).toUpperCase().trim()) },
    status: 'booked',
  });
  return result.deletedCount;
}

module.exports = {
  buildSeatCatalog,
  buildShowSeatMap,
  holdSeatsAtomically,
  releaseSeats,
  confirmHeldSeats,
  releaseBookedSeats,
};

# IMovies — Cinematic 3D Movie Ticket Booking Platform

A full-stack MERN movie ticket booking website combining a continuous scroll-driven 3D cinema experience with a fast, responsive booking flow, atomic seat locking, server-verified Razorpay payments, QR + PDF tickets, and a role-protected Admin Studio.

## Features

### 3D Home Page (`/`)
One continuous `CatmullRomCurve3` camera flight scrubbed by **GSAP ScrollTrigger** synced with **Lenis**:
1. **Giant Glowing Film Reel** — procedurally extruded dual-flange metallic reel with sprocket cutouts, glowing hub, projector cones, and **"YOUR SEAT AWAITS"**.
2. **Floating Poster Tunnel** — helical corridor of procedural canvas movie posters framed by neon gold/crimson rims.
3. **3D Theatre Auditorium** — tiered risers, instanced deep-red plush seats, gold aisle LED strips, illuminated screen, and overhead volumetric projector beam.
4. **3D Ticket Reveal** — sculpted obsidian-and-gold notched movie ticket textured with a live scannable QR code alongside a **"Book Now"** CTA.

Includes obsidian fog (`#0B0508`), selective bloom (disabled automatically on mobile and reduced-motion setups), floating dust particles, `Orbitron` headings, `Inter` body text, chapter rail navigation, and graceful WebGL fallback.

### Booking Flow
- **Auth (`/login`, `/register`)** — bcrypt password hashing, JWT in httpOnly cookie + Bearer header.
- **Movie Catalog (`/movies`) & Details (`/movies/:id`)** — search by title/cast/director/genre, filter by genre/language/format/status, sort by rating/newest/A–Z.
- **Showtimes (`/movies/:id/shows`)** — city selector, 7-day rolling date strip, format filter, grouped theatre cards with live availability colors.
- **Interactive 2D/2.5D Seat Map (`/shows/:showId/seats`)** — tappable layout with Recliner/Gold/Silver categories, aisle gaps, automatic fare calculation (subtotal + convenience fee + GST), live refresh, and 2.5D perspective toggle on desktop.
- **Atomic Seat Hold & Checkout (`/checkout/:bookingId`)** — visible countdown timer, seat release option, Razorpay test mode (or explicit dev `DEMO_PAYMENT_MODE=true`), strict server-side HMAC-SHA256 verification.
- **Digital Pass (`/bookings/:bookingId/confirmation`) & History (`/bookings`)** — signed QR code pass, downloadable **PDFKit** ticket, email confirmation via **Nodemailer**, and self-service cancellation before the cutoff window (`120 min` default).

### Admin Studio (`/admin`)
Strictly protected on both client and server (`protect` + `requireAdmin`):
- **Overview** — revenue, confirmed bookings, seats sold, active shows, movies, theatres, recent bookings.
- **Movies CRUD** — add/archive movies, procedural motifs or optional Cloudinary poster upload.
- **Theatres & Screens CRUD** — configure cities, screens, categories, and seat rows.
- **Shows CRUD** — schedule shows with automatic overlap conflict detection (includes 20 min turnaround buffer).
- **Bookings** — search by booking code and inspect live status.
- **Ticket Verification & Check-In** — validate HMAC-signed QR payloads (`IMV1:...`) or booking codes and mark checked-in (blocks duplicates and cancelled tickets).

---

## Tech Stack

- **Frontend:** React 18, Vite 6, React Three Fiber (`@react-three/fiber@8`), `@react-three/drei@9`, `@react-three/postprocessing@2`, Three.js, GSAP (`ScrollTrigger`), Lenis, React Router 6, Axios, Lucide Icons, QRCode.
- **Backend:** Node.js, Express 4, MongoDB + Mongoose 8, JWT, `bcryptjs`, Razorpay, Cloudinary, Multer, Nodemailer, PDFKit, QRCode, Zod, Helmet, CORS, `express-rate-limit`.

---

## Local Setup

### Prerequisites
- Node.js 18+ (tested on v26.15.0)
- MongoDB (local MongoDB service or MongoDB Atlas URI)

### 1. Configure Environment Variables
Copy the example env files:

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Update `server/.env`:
- `MONGODB_URI` — local (`mongodb://127.0.0.1:27017/imovies`) or Atlas URI.
- `JWT_SECRET` — generate a long random secret (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
- `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` — add your Razorpay **Test Mode** keys (https://dashboard.razorpay.com). If omitted during local dev, set `DEMO_PAYMENT_MODE=true` (disabled automatically when `NODE_ENV=production`) to test the full flow through the exact same HMAC-SHA256 verification path.
- `CLOUDINARY_*` — optional; if unset, movies use built-in procedural cinema posters.
- `SMTP_*` — optional; if unset, confirmation emails print a structured preview log to the server console.

### 2. Install Dependencies

```powershell
cd server; npm install
cd ..\client; npm install
```

### 3. Seed Sample Data
Populates 10 movies (8 Now Showing + 2 Coming Soon), 6 theatres across 4 cities (Mumbai, Bengaluru, Delhi, Hyderabad), 7 days of showtimes, and dev user/admin accounts:

```powershell
cd server
npm run seed
```

**Seeded Dev Accounts:**
| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@imovies.dev` | `Admin@1234` |
| User | `user@imovies.dev` | `User@1234` |

### 4. Run Both Apps

Terminal 1 (Backend API — `http://localhost:5000`):
```powershell
cd server
npm run dev
```

Terminal 2 (Frontend — `http://localhost:5173`):
```powershell
cd client
npm run dev
```

---

## Automated Tests

Tests run against an isolated `imovies_test` database and automatically drop it on completion:

```powershell
cd server
npm test
```

Verified scenarios:
- Concurrent atomic seat holds (2 users racing for the same seat → 1 wins `201`, 1 gets `409 SEAT_UNAVAILABLE`)
- Multi-seat rollback when any seat fails (zero leaked partial locks)
- Atomic reclamation of expired held seats
- Tampered Razorpay HMAC signature rejection (`400 INVALID_SIGNATURE`) & valid signature confirmation + QR + binary PDF generation
- Admin RBAC enforcement (`401` anonymous, `403` user, `200` admin)
- Admin QR ticket verification & double check-in guard (`409 ALREADY_CHECKED_IN`)
- Cancellation cutoff enforcement (blocks inside cutoff, frees seats immediately when eligible)
- Overlapping showtime conflict detection on the same screen

---

## Key Security & Concurrency Rules

- **Atomic Seat Locking:** `SeatLock` enforces a unique compound index `{ showId: 1, seatId: 1 }`. Reclaiming expired holds uses conditional `findOneAndUpdate({ status: 'held', expiresAt: { $lte: now } })`, and all reads filter `expiresAt > now` directly in application code. Works on both standalone MongoDB and Atlas replica sets.
- **Authoritative Server Pricing:** Order totals (`seatSubtotal`, `convenienceFee`, `gstAmount`, `totalAmount`) are computed strictly on the server from database seat categories.
- **Constant-Time Payment Verification:** Uses `crypto.timingSafeEqual` over `HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, secret)`.
- **Server-Side RBAC:** `router.use(protect, requireAdmin)` protects every route under `/api/admin/*`.
- **Signed QR Passes:** QR codes carry `IMV1:<code>:<id>:<hmac>` so tampered codes are rejected at the gate.

---

## API Overview

| Group | Endpoints |
| --- | --- |
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Movies | `GET /api/movies`, `GET /api/movies/filters/meta`, `GET /api/movies/:id` |
| Theatres | `GET /api/theatres/cities`, `GET /api/theatres` |
| Shows | `GET /api/shows`, `GET /api/shows/:id`, `GET /api/shows/:id/seats`, `POST /api/shows/:id/hold`, `POST /api/shows/:id/release` |
| Payments | `POST /api/payments/create-order`, `POST /api/payments/demo-pay` *(dev flag only)*, `POST /api/payments/verify` |
| Bookings | `GET /api/bookings/my`, `GET /api/bookings/:id`, `GET /api/bookings/:id/ticket.pdf`, `POST /api/bookings/:id/cancel` |
| Admin | `GET /api/admin/overview`, CRUD `/api/admin/movies`, `/api/admin/theatres`, `/api/admin/shows`, `GET /api/admin/bookings`, `POST /api/admin/tickets/verify`, `POST /api/admin/tickets/check-in` |

---

## Troubleshooting

- **MongoDB connection error:** Ensure the local MongoDB service is running (`mongod`) or set a valid Atlas URI in `server/.env`. For quick local testing without MongoDB installed, you can set `USE_MEMORY_DB=true` in `server/.env` (development only).
- **Empty movie list:** Run `cd server; npm run seed`.
- **Razorpay script blocked offline:** Keep `DEMO_PAYMENT_MODE=true` in `server/.env` when testing offline or before adding Razorpay test keys.

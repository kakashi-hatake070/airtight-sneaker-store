# AIRTIGHT — 3D Sneaker E-Commerce Store

A full-stack e-commerce website built as a college project: a React + Vite frontend with a
real-time 3D shoe viewer, a Python FastAPI backend, a SQLite database, user accounts with
hashed passwords, a shopping bag, and a checkout that accepts UPI (with a scannable QR code),
cards, and cash on delivery.

AIRTIGHT is a fictional brand invented for this project. The layout and typography take their
cues from the two Nike redesign concepts used as references, but every product name, colourway,
description, and piece of artwork here is original, so the project is safe to publish, host,
and submit. No real payment is ever processed.

---

## 1. What you need installed

Python 3.10 or newer, and Node.js 18 or newer. Check both before you start:

```bash
python3 --version
node --version
```

Nothing else. The database is created automatically on first run — there is no MySQL or
MongoDB server to install and no `.env` file to fill in.

---

## 2. Running it (two terminals)

**Terminal 1 — the Python backend**

```bash
cd airtight-store/backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

On first start it creates `backend/airtight.db`, builds all seven tables, and seeds eight
products with per-size stock. You should see `Uvicorn running on http://127.0.0.1:8000`.
Visit `http://127.0.0.1:8000/api/health` and you should get `{"status":"ok","products":8,...}`.

**Terminal 2 — the React frontend**

```bash
cd airtight-store/frontend
npm install
npm run dev
```

Open the address Vite prints, normally `http://localhost:5173`. Vite proxies every `/api`
request through to Python on port 8000, so the two halves talk to each other with no CORS
configuration on your side.

If the site loads but says *"Cannot reach the server"*, terminal 1 has stopped — that message
exists specifically to tell you which half is down.

---

## 3. A five-minute walkthrough for your viva

Start on the home page and let the hero sit for a moment: the shoe is a live Three.js scene,
not an image, and it rotates on its own while the spheres drift behind it. The giant outlined
"The New 2026" behind the solid product name is the same ghost-type treatment as the reference
design, drawn with `-webkit-text-stroke` rather than an image.

Click into any shoe. Drag it and it spins with inertia; the `360°` control steps it in 45°
increments; the reset button returns it to the three-quarter view. Now click directly on the
side panel of the shoe — the customiser jumps to that part, because the model doubles as the
control surface via raycasting. Change the upper, the side panel and the midsole, pick a size
(the hatched sizes are genuinely out of stock in the database), and add it to your bag. You
will be asked to sign in first; create an account with any email and a password of at least
eight characters mixing letters and numbers.

In the bag, note that a custom pair is a separate line from the stock colourway of the same
shoe in the same size — that is what the `colorway_key` column exists for. Push the subtotal
past ₹9,999 and the delivery line flips to FREE.

At checkout, fill in the address and continue. Choosing UPI shows a QR code that encodes a real
`upi://pay?...` deep link containing the merchant VPA, the exact amount and the order number —
scan it with a real UPI app and it will genuinely open the payment sheet, though the VPA is
fictional so nothing can be paid. Pay with `anything@okhdfcbank` and it succeeds; pay with
`fail@upi` and the bank declines it, the order is marked `payment_failed`, and your bag is
deliberately left intact so you can try again. Do the same with the card form to show Luhn
validation rejecting a mistyped number. Finish with a successful payment and follow the link
into the order, where the receipt shows the GST breakdown, the payment reference, and the
brand and last four digits of the card — the full number and the CVV are never stored or
returned by the API.

---

## 4. Test payment data

| What to use | Result |
| --- | --- |
| `4111 1111 1111 1111` | Visa, succeeds |
| `5555 5555 5555 4444` | Mastercard, succeeds |
| `6521 1111 1111 1110` | RuPay, succeeds |
| `4000 0000 0000 0002` | Always declined by the issuer |
| Any other 16 digits | Rejected by the Luhn checksum |
| Any expiry in the past | Rejected before the gateway is called |
| Any UPI ID, e.g. `kunal@okaxis` | Succeeds |
| `fail@upi` | Declined by the payer's bank |
| Cash on delivery | Succeeds up to ₹20,000, refused above it |

Expiry must be a future `MM/YY`. CVV is three digits, or four for an Amex number.

---

## 5. How it is put together

```
airtight-store/
├── backend/
│   ├── app/
│   │   ├── db.py         SQLite schema, connections, and every query
│   │   ├── auth.py       password hashing and JSON Web Tokens
│   │   ├── payments.py   totals, GST, Luhn, UPI, the simulated gateway
│   │   ├── seed.py       the eight products and their per-size stock
│   │   └── main.py       the FastAPI routes
│   ├── tests/            74 tests, standard library only
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api.js        one fetch wrapper for the whole app
│   │   ├── store.jsx     user, bag and toasts in React context
│   │   ├── styles.css    the design system
│   │   ├── three/        the 3D engine: shoe.js, useShoeScene.js, viewers
│   │   ├── components/   nav, footer, product card, SVG shoe art, toasts
│   │   └── pages/        home, shop, product, cart, checkout, login, orders
│   └── vite.config.js
├── tools/verify_frontend.py
└── README.md
```

The backend keeps its logic out of the route handlers on purpose. `db.py`, `auth.py` and
`payments.py` are plain Python that knows nothing about HTTP, which is why the test suite can
exercise the entire shopping flow without a running server. `main.py` is a thin translation
layer: read the request, call those modules, raise `HTTPException` with a message a human can
read, return JSON.

Two decisions are worth explaining if you are asked.

**Every amount is an integer number of paise.** Money is never a float anywhere in this
project, because `0.1 + 0.2` does not equal `0.3` in binary floating point and a shop that
loses a paisa per order is a shop with a bug. Rupee strings such as `1,23,456.78` are produced
only at the last moment, for display, by `payments.rupees()`. GST is rounded with integer
arithmetic: `(subtotal * 18 + 50) // 100`.

**Checkout happens in two phases, like a real gateway.** `POST /api/checkout/intent` validates
the address, freezes the bag into a `pending` order and returns the order number plus the UPI
link; `POST /api/checkout/confirm` authorises the payment against that order number. Stock is
only decremented and the bag only cleared when a payment actually succeeds. Paying twice for
the same order is a no-op rather than a double charge.

---

## 6. The database

Seven tables, created by `db.py` with `PRAGMA foreign_keys = ON`:

| Table | What it holds |
| --- | --- |
| `users` | name, unique email, PBKDF2 password hash |
| `products` | slug, name, category, price and MRP in paise, rating, default colours |
| `product_variants` | one row per shoe per size, with stock |
| `cart_items` | one row per user, product, size and colourway |
| `orders` | order number, the four money columns, status, delivery address |
| `order_items` | a snapshot of the name, size, quantity and unit price at purchase |
| `payments` | one row per attempt: method, status, reference, card brand and last four |

`order_items` copies the product name and price rather than joining back to `products`. An
order is a historical record; if a shoe is later renamed or repriced, last month's invoice must
not silently change. This is also why `payments` records failures, not just successes — the
attempt history is part of the audit trail.

The unique constraint `(user_id, product_id, size, colorway_key)` on `cart_items` is what makes
adding the same shoe twice increase the quantity, while a shoe you have recoloured becomes its
own line. `colorway_key` is the colour JSON serialised with sorted keys, so two identical
builds always produce the same key regardless of the order the buyer picked the colours in.

---

## 7. The 3D part

The shoe is generated in the browser rather than loaded from a model file. `three/shoe.js`
defines the silhouette as a set of 2D outlines — outsole, midsole, upper, toecap, collar,
tongue, side panel, four laces, heel tab — and extrudes each one into a bevelled solid with
`THREE.ExtrudeGeometry`. Because the geometry is code, there is no `.glb` to download, the page
stays small, and every panel is a separate mesh that can be recoloured or picked individually.

`three/useShoeScene.js` is the hook that owns the WebGL scene: lighting, a painted contact
shadow, the drag-to-spin interaction with inertia, `ResizeObserver` so the camera reframes when
the window changes, raycasting to work out which part was clicked, and a full `dispose()` of
every geometry, material and the renderer itself when the component unmounts, so browsing
between products does not leak GPU memory. `Hero3D` uses it in auto-rotating ambient mode with
floating spheres; `ShoeViewer` uses it in interactive mode for the product page.

Three.js is driven imperatively through refs rather than through react-three-fiber. That is a
deliberate choice: one fewer dependency whose version has to line up with React's, and the
lifecycle stays visible in one file.

Anyone who has asked their operating system for less motion gets a still scene — the animation
loop and the CSS both check `prefers-reduced-motion`.

---

## 8. Security, and what is deliberately not production-ready

Passwords are hashed with PBKDF2-HMAC-SHA256, 120,000 iterations and a fresh 16-byte salt per
user, stored in the self-describing form `pbkdf2_sha256$iterations$salt$hash`. Verification uses
`hmac.compare_digest`, so a wrong password takes the same time to reject as a right one. The
password hash is stripped from every user object before it leaves the API.

Sessions are HS256 JSON Web Tokens signed with `AIRTIGHT_SECRET`, verified with a constant-time
comparison, and expired by an `exp` claim. If you deploy this anywhere real, set that variable —
the fallback value in `auth.py` is a development placeholder and the code says so.

Every cart and order query is scoped by `user_id`, so asking for someone else's order number
returns 404 rather than their address. All SQL uses parameter binding; there is no string
concatenation anywhere near a query.

Card numbers and CVVs are validated, used, and thrown away. They are not written to the
database and they are not present in the API response — there is a test that asserts exactly
that. What survives is the brand and the last four digits, which is the same thing a real
receipt shows.

The gateway itself is simulated. There is no merchant account, no API key, and no money
movement, which is the honest answer to "is this a real payment integration": the validation,
the two-phase flow and the failure handling are real, the settlement is not.

---

## 9. Testing and verification

```bash
cd backend
python3 -m unittest discover -s tests -v      # 74 tests
```

The suite covers password hashing and token tampering, duplicate accounts, catalogue search,
cart merging and colourway separation, GST and Indian-format currency, Luhn and expiry
validation, UPI IDs, every gateway outcome, the full order flow including a declined payment
leaving the bag untouched, stock decrement, order-number sequencing, and the fact that one
user cannot read another's order. `tests/test_api_flow.py` exercises the real route functions
with `fastapi` and `pydantic` stubbed out, so it runs even before `pip install`.

```bash
python3 tools/verify_frontend.py
```

This is a static check over the React source: bracket balance, imports that point at files
which exist, named imports the target actually exports, `api.*` helpers that are defined, and
every frontend request matched against the routes `main.py` really registers. It was written
because the machine this project was authored on had no npm access, so `vite build` could not
be run there. It reports 0 problems.

---

## 10. Shipping it as one process

For a demo on a single machine you can serve the built frontend from Python and forget about
the second terminal:

```bash
cd frontend && npm run build
cd ../backend && uvicorn app.main:app --port 8000
```

`main.py` mounts `frontend/dist` at `/` if that folder exists, so the whole site is then served
from `http://127.0.0.1:8000`.

To start over with a clean database, stop the server, delete `backend/airtight.db`, and start
it again. To reseed the products without losing accounts and orders, run
`python3 -m app.seed` from the `backend` folder.

---

## 11. Known limits

The frontend has never been rendered on a machine with `npm install` available, because the
authoring environment had no registry access. Every file has been statically verified and the
API contract is covered by tests, but the first `npm run dev` on your laptop is also the first
time the 3D shoe is drawn on screen, and its proportions may want a nudge. Everything that
shapes it lives in the coordinate arrays at the top of `frontend/src/three/shoe.js`, with
comments marking which outline is which.

Beyond that: the layout is tuned for laptop screens and holds together down to a phone, but it
was designed laptop-first; there is no admin interface, so products are edited in `seed.py`;
there is no email delivery, so the confirmation message is on-screen only; and stock is
decremented without a transaction lock, which is fine for one shopper and would need `SELECT
... FOR UPDATE` semantics under real concurrency.

---

## 12. Credits

Design direction adapted from two publicly shared Nike redesign concepts, rebuilt from scratch
with original branding, artwork and copy. Built with React, Vite, React Router, Three.js,
FastAPI, Pydantic and SQLite.

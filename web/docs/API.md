# Aabshar staff API (v1)

JSON API for a future mobile app (order desk, purchases, expenses, reports). It runs the same code as
the admin panel (`lib/ops/*`), so an order placed from the app and one placed in `/admin/desk` behave
the same way: same prices, stock, khata entries and checks.

Base URL: `https://aabshar-sanitary.vercel.app/api/v1`

## Signing in

```http
POST /auth/login
Content-Type: application/json

{ "email": "staff@example.com", "password": "…", "device": "Owner's phone" }
```

Response:

```json
{ "ok": true, "token": "…", "expiresAt": "2027-03-01T…Z", "user": { "id": 1, "name": "…", "email": "…", "role": "admin" } }
```

Send the token on every other call: `Authorization: Bearer <token>`. A token lasts 90 days.
`POST /auth/logout` ends it. Changing the password in admin signs out every token of that user.
Eight wrong passwords for one email in 15 minutes lock that email for 15 minutes (same as the admin login).

## Responses

Every response is JSON with `ok`. Failures are `{ "ok": false, "error": "…", "field"?: "lines.0.qty" }`
with status 400 (bad input), 401 (not signed in), 403 (admin only), 404 (not found) or 500.
Money is whole rupees. Dates are `YYYY-MM-DD` in Pakistan time.

## Endpoints

| Method | Path | What |
|---|---|---|
| GET | `/me` | Signed-in user |
| GET | `/products?q=&cat=` | All products with `price`, dealer `slabs` [1–4, 5–19, 20+ cartons], `carton`, `cost`, `stock`, `fins` |
| GET | `/categories` | Departments with their categories (English and Urdu) |
| GET | `/dealers` | Active dealer shops with `balance` (khata) and `available` credit |
| GET | `/orders?status=&kind=&q=&page=` | Orders, newest first, 25 a page |
| POST | `/orders` | Place an order (order desk), see below |
| GET | `/orders/{id}` | Order with items, timeline and dealer |
| POST | `/orders/{id}/status` | `{ "status": "packed" \| "shipped" \| "delivered" \| "cancelled", "note": "" }` |
| GET | `/purchases?from=&to=&supplierId=` | Purchases |
| POST | `/purchases` | Record stock bought, see below |
| GET | `/purchases/{id}` | Purchase with items |
| DELETE | `/purchases/{id}` | Admin: undo a purchase (stock back out, khata entries removed) |
| GET | `/suppliers` | Suppliers with `owed` (what we still owe) |
| POST | `/suppliers` | Add (`id: 0`) or edit: `{ id, name, phone, city, note, active }` |
| GET | `/suppliers/{id}` | Supplier with khata and purchases |
| POST | `/suppliers/{id}/payments` | `{ day, amount, method, note }` money paid to the supplier |
| GET | `/expenses?from=&to=&category=` | Expenses with `total` and `byCat` |
| POST | `/expenses` | `{ day, category, amount, method, note }` |
| DELETE | `/expenses/{id}` | Admin only |
| GET | `/reports/profit?from=&to=` | Admin: sales, cost of goods, gross profit, expenses, net profit |

Payment methods for orders: `cash`, `bank`, `jazz`, `easy`, `credit` (dealer khata only), `cod`.
Payment methods for purchases and expenses: `cash`, `bank`, `jazz`, `easy`, `cheque`.
Expense categories: Rent, Salaries & wages, Electricity & gas, Transport & fuel, Packing material,
Repairs & maintenance, Marketing, Bank & mobile charges, Tea & food, Taxes & fees, Other.

### Place an order

```json
{
  "customer": "dealer",
  "dealerId": 12,
  "name": "", "phone": "", "city": "", "addr": "",
  "lines": [
    { "id": "AB-1204", "fin": "chrome", "qty": 24 },
    { "id": "AP-4101", "fin": "", "qty": 10, "price": 450 }
  ],
  "discount": 0,
  "fee": 0,
  "pay": "credit",
  "paid": 0,
  "status": "confirmed",
  "allowShort": false,
  "note": ""
}
```

- `customer`: `"dealer"` (needs `dealerId`) or `"walkin"` (name, phone, city, address are optional).
- `qty` is in pieces. Leave `price` out to use the dealer slab for that quantity (dealer) or the home
  price (walk-in), times the finish. `fin` empty picks the product's first finish.
- `status`: `"delivered"` for a counter sale handed over now, `"confirmed"` to deliver later.
- Stock goes down. If an item is short the order is refused, unless `allowShort` is true (stock then stops at 0).
- Dealer orders: the total is debited to the dealer's khata and `paid` is credited, so the khata shows what is still owed.
- Each line stores the product's purchase price at that moment, so profit reports stay right after costs change.

### Record a purchase

```json
{
  "supplierId": 3,
  "supplierName": "",
  "day": "2026-12-01",
  "lines": [{ "id": "AB-1204", "qty": 120, "cost": 2100 }],
  "paid": 100000,
  "method": "bank",
  "updateCost": true,
  "note": "Bill 5531"
}
```

- `supplierId: 0` with `supplierName` for a one-off seller (no khata).
- Stock goes up. With `updateCost`, each product's purchase price becomes the average of the stock on
  hand and this buy.
- For a supplier on file, the total is debited to its khata and `paid` is credited.

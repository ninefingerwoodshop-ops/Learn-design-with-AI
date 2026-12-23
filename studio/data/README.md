# Orders data

`orders.js` creates 2,000 fake orders. They're the same every time, so designs can be compared fairly. It adds two globals: `ORDERS`, newest first, and `TODAY` (`'2026-12-01'`).

| Field | Example | Notes |
|---|---|---|
| `id` | `'ORD-12000'` | |
| `customer.name` | `'Marisol Vance'` | The person who ordered |
| `customer.company` | `'Harbor & Pine Supply'` | Can be very long |
| `customer.email` | `'marisol.vance@example.com'` | Can be `null` |
| `placedAt` | `'2026-11-18'` | |
| `dueAt` | `'2026-11-24'` | When it should ship by |
| `status` | `'pending'` | `pending`, `hold`, `shipped`, `delivered`, `cancelled` |
| `holdReason` | `'Credit limit'` | `null` unless the status is `hold` |
| `warehouse` | `'Tacoma'` | `Tacoma`, `Memphis`, `Newark` |
| `owner` | `'Dana'` | The coordinator. Can be `null` |
| `itemCount` | `42` | |
| `totalCents` | `318075` | In cents. Can be `0` |
| `currency` | `'USD'` | |

**Late** means `dueAt` is before `TODAY` and the status is `pending` or `hold`.

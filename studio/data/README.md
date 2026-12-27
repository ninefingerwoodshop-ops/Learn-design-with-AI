# Orders data

`orders.js` holds 2,000 fake orders. They're the same every time, so designs can be compared fairly. It adds two globals: `ORDERS`, newest first, and `TODAY` (`'2026-12-01'`).

Don't read the whole file into an AI chat, because it's large. This page and one or two orders are enough.

| Field | Example | Notes |
|---|---|---|
| `id` | `'ORD-179999'` | |
| `customer.id` | `26340` | The same customer has the same number in Sandlot |
| `customer.company` | `'Harbor Provisions'` | Can be very long |
| `customer.kind` | `'shop'` | `restaurant`, `shop`, `hotel` |
| `customer.name` | `'Priya Hall'` | The person to talk to |
| `customer.email` | `'priya-hall.119@example.com'` | Can be `null` |
| `customer.phone` | `'+1 401-555-0144'` | Often `null` |
| `placedAt` | `'2026-11-28'` | |
| `dueAt` | `'2026-12-01'` | The day it should leave the warehouse |
| `status` | `'pending'` | `pending`, `processing`, `hold`, `shipped`, `delivered`, `cancelled` |
| `holdReason` | `'credit_limit'` | `credit_limit`, `address_problem`, `out_of_stock`, `waiting_on_customer`. `null` unless the status is `hold` |
| `warehouse` | `'Tacoma'` | `Tacoma`, `Memphis`, `Newark` |
| `owner` | `'Emil Ward'` | One of eight coordinators. Can be `null` |
| `itemCount` | `42` | |
| `totalCents` | `318075` | In cents. Can be `0` for free samples |
| `currency` | `'USD'` | |

**Late** means `dueAt` is before `TODAY` and the status is `pending`, `processing` or `hold`.

## The whole company

These orders come from Sandlot, the `sandlot` folder beside this project in [Learn design with AI](https://github.com/ninefingerwoodshop-ops/Learn-design-with-AI). It has the rest of Northfield: 80,000 orders, plus customers, stock, shipments and support tickets, behind a real API. You don't need it for module 1. Some API names differ:

| Here | In Sandlot's API |
|---|---|
| `id` | `order_number` |
| `placedAt`, `dueAt` | `created_at`, `due_on` |
| `holdReason`, `itemCount` | `hold_reason`, `items_count` |
| `totalCents` | `total`, in dollars |
| `customer.name` | `full_name`, in `customers` |
| `warehouse` | `warehouse_id`, in `locations` |
| `owner` | `coordinator_id`, in `employees` |

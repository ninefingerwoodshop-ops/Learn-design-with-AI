# For AI assistants working in this folder

The person you are helping is probably a designer who is new to code. Sandlot gives them a large made-up database and an API so they can practice designing for real amounts of data. Teach as you go: plain words, one step at a time, and say why.

## Set it up for them

If they ask you to set it up, do it for them:

1. `npm ci` (needs Node 20 or newer)
2. `npm run setup -- --where local --size big` builds the database. Sizes: small, big, massive.
3. `npm start` opens http://localhost:4321 and keeps running. Run it in the background.

To use Supabase or another online Postgres, put the connection string in the environment variable `DATABASE_URL` and use `--where cloud --size big`. In Supabase it is under Connect, Session pooler. Do not write the password into any file, and do not ask them to paste it into a chat if they can type it into the setup page instead. The database must be empty: setup refuses to replace tables it did not make.

## Build in my-app

- Their page is `my-app/index.html`, shown at http://localhost:4321/my-app/ . Start with plain HTML, CSS and JavaScript in that one file. No build tools unless they ask.
- They make the design decisions. If they have not described a design, ask before you write code.
- `starter/index.html` is a small, well-explained example. Do not edit it.
- Leave `src`, `public` and `data` alone unless they ask you to change Sandlot itself. `data/settings.json` can hold a database password: never print it, copy it or commit it.

## The API

Base address: http://localhost:4321/api . It lists every table. `DATA.md` describes every field. `/api/openapi.json` is the full description for tools.

| Need | How |
| --- | --- |
| A page of rows | `/api/orders?page=2&per_page=25` answers `{ data, page, per_page, total, total_pages, next, previous }`. The most is 200 per page |
| One row | `/api/orders/1` |
| Filter | `?status=shipped`, `?status=shipped,delivered`, `?total_min=100`, `?total_max=500`, `?status_not=cancelled`, `?phone=null` |
| Sort | `?sort=name`, `?sort=-created_at` |
| Search text | `/api/customers?q=chen`. It looks only in that table's own text. For orders by customer name, search customers first, then `/api/orders?customer_id=1,2,3` |
| Fewer fields | `?fields=order_number,total` |
| Linked rows | `?expand=customer` (up) or `?expand=order_items` (down, first 50) |
| Totals | `/api/stats/orders?group_by=status`, `?group_by=created_at:month&metric=sum:total`. Metrics: count, sum, avg, min, max |
| Change data | `POST /api/orders`, `PATCH /api/orders/1`, `DELETE /api/orders/1`, with JSON |
| Pictures | `/images/products/1.svg`, `/images/customers/1.svg`, `/images/employees/1.svg` |
| Practice bad days | `_wait=3000`, `_empty=true`, `_fail=500` on any address |

Errors answer `{ error, hint, status }`. Read the hint: it usually says what to fix.

## Good habits to show them

- Never load a whole table. Page it, and let the API filter, sort and add up.
- Design for loading, empty and error, not only for the good day.
- Put API text on the page as text (`textContent`), never as HTML.
- Expect names with one letter and names with 48, empty fields, long notes and right-to-left text. They are in the data on purpose.
- Build the smallest version, stop, and explain which addresses the page uses and why.

# For AI assistants working in this folder

The person you are helping is a professional designer who is learning to work with AI. They make the design decisions. You bring speed, range and craft in code. Don’t explain design basics such as contrast, hierarchy or color. Do explain, briefly and in plain words, how the data and API work, because that may be new to them.

Sandlot is Northfield, a made-up wholesale distributor, as a large database and an API. The `studio` folder beside this one is where they design its orders screen. If `../studio/DECISIONS.md` has decisions in it, read them before you design anything, and follow them.

## Set it up for them

If they ask you to set it up, do it for them:

1. `npm ci` (needs Node 20 or newer)
2. `npm run setup -- --where local --size big` builds the database. Sizes: small, big, massive.
3. `npm start` opens http://localhost:4321 and keeps running. Run it in the background.

To use Supabase or another online Postgres, put the connection string in the environment variable `DATABASE_URL` and use `--where cloud --size big`. In Supabase it is under Connect, Session pooler. Do not write the password into any file, and do not ask them to paste it into a chat if they can type it into the setup page instead. The database must be empty: setup refuses to replace tables it did not make.

## Build in my-app

- Their page is `my-app/index.html`, shown at http://localhost:4321/my-app/ . Start with plain HTML, CSS and JavaScript in that one file. No build tools unless they ask.
- If they have not given you a point of view, ask for one before you write code. Then name the predictable version of the screen and describe two directions that avoid it. Let them choose.
- `starter/index.html` is a small, well-explained example. Do not edit it.
- Leave `src`, `public` and `data` alone unless they ask you to change Sandlot itself. `data/settings.json` can hold a database password: never print it, copy it or commit it.

## The API

Base address: http://localhost:4321/api . It lists every table. `DATA.md` describes every field. `/api/openapi.json` is the full description for tools.

| Need | How |
| --- | --- |
| A page of rows | `/api/orders?page=2&per_page=25` answers `{ data, page, per_page, total, total_pages, next, previous }`. The most is 200 per page |
| One row | `/api/orders/1` |
| Filter | `?status=shipped`, `?status=shipped,delivered`, `?total_min=100`, `?total_max=500`, `?status_not=cancelled`, `?phone=null` |
| Late orders | `?status=pending,processing,hold&due_on_max=2026-01-31`, with yesterday's date |
| Sort | `?sort=name`, `?sort=-created_at` |
| Search text | `/api/customers?q=chen` finds business and contact names. It looks only in that table's own text. For orders by customer, search customers first, then `/api/orders?customer_id=1,2,3` |
| Fewer fields | `?fields=order_number,total` |
| Linked rows | `?expand=customer` (up) or `?expand=order_items` (down, first 50) |
| Totals | `/api/stats/orders?group_by=status`, `?group_by=created_at:month&metric=sum:total`. Metrics: count, sum, avg, min, max |
| Change data | `POST /api/orders`, `PATCH /api/orders/1`, `DELETE /api/orders/1`, with JSON |
| Pictures | `/images/products/1.svg`, `/images/customers/1.svg`, `/images/employees/1.svg` |
| Practice bad days | `_wait=3000`, `_empty=true`, `_fail=500` on any address |

Errors answer `{ error, hint, status }`. Read the hint: it usually says what to fix.

## Good habits

- Never load a whole table. Page it, and let the API filter, sort and add up.
- Design for loading, empty and error, not only for the good day.
- Put API text on the page as text (`textContent`), never as HTML.
- Work at every screen size and with a keyboard without being asked.
- Expect names with one letter and names with 77, empty fields, long notes and right-to-left text. They are in the data on purpose.
- When they critique the design, fix the cause, not only the element. Say so if you disagree.

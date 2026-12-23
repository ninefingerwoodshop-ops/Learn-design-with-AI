# The data

Northfield: A made-up wholesale distributor that supplies restaurants, shops and hotels from three warehouses.

This file is made from `src/schema.js` by `npm run docs`.

## Customers

The businesses that buy, and who to talk to there.

### customers

One row per business that buys from Northfield.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| company | text | Business name. Some are very long |
| kind | text | Type of business: restaurant, shop, hotel |
| full_name | text | The person to talk to |
| email | text | Their email (all fake, at example.com). Sometimes empty |
| phone | text | Phone number. Often empty |
| tier | text | Account level, from total spent: standard, silver, gold, platinum |
| status | text | Whether the account is in use: active, inactive, blocked |
| city | text | City |
| country | text | Country |
| language | text | Preferred language code, such as en or pt |
| marketing_opt_in | true or false | Agreed to get marketing emails |
| orders_count | whole number | How many orders they have placed |
| lifetime_value | US dollars | Total spent, in US dollars, before refunds. Leaves out cancelled orders |
| last_order_at | date and time | When they last ordered. Empty if never |
| notes | text | Notes from staff. Usually empty, sometimes very long |
| created_at | date and time | When the account was made |

### customer_addresses

Delivery addresses. Some customers have several.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| customer_id | id from customers | Whose address this is |
| label | text | The customer's name for it: Main, Kitchen entrance, Loading dock, Storage, Other |
| line1 | text | Street address |
| line2 | text | Unit, floor or building. Often empty |
| city | text | City |
| region | text | State, province or region |
| postcode | text | Postal code. Empty in places that do not use them |
| country | text | Country |
| is_default | true or false | Used unless the customer picks another |

### reviews

Star ratings and written product reviews.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| product_id | id from products | The product reviewed |
| customer_id | id from customers | Who wrote it |
| rating | whole number | 1 to 5 stars |
| title | text | Headline. Empty for star-only reviews |
| body | text | The review. Empty for star-only reviews |
| status | text | Where it is in moderation: published, pending, rejected |
| helpful_votes | whole number | How many people found it helpful |
| created_at | date and time | When it was posted |

## Catalog

What Northfield sells, and who makes it.

### categories

Product groups. A category can sit inside another one.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| parent_id | id from categories | The category above it. Empty at the top level |
| name | text | Category name |
| slug | text | Name as used in web addresses |
| position | whole number | Display order |

### suppliers

Companies that make the products.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| name | text | Company name |
| contact_name | text | Who to call |
| email | text | Contact email |
| city | text | City |
| country | text | Country |
| lead_time_days | whole number | Days from ordering to arrival |
| rating | number | Internal score out of 5. Empty if not scored yet |
| status | text | Whether we buy from them: active, on_hold, ended |

### products

Things for sale. Sizes and colors live in product_variants.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| category_id | id from categories | Which category it is in |
| supplier_id | id from suppliers | Who makes it |
| name | text | Product name |
| description | text | Selling copy. Sometimes empty |
| price | US dollars | Normal price in US dollars |
| compare_at_price | US dollars | Old price to cross out. Empty unless on sale |
| status | text | Whether shoppers can see it: active, draft, archived |
| color_hex | text | Main color, handy as a placeholder |
| image_path | text | Placeholder picture, served by the local API |
| rating_avg | number | Average stars. Empty if no reviews |
| reviews_count | whole number | Number of reviews |
| units_sold | whole number | Units sold, all time |
| created_at | date and time | When it was added |

### product_variants

Each size and color of a product, with its own stock code.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| product_id | id from products | The product it belongs to |
| sku | text | Stock code |
| color | text | Color name |
| size | text | Size. Empty when there is only one |
| price | US dollars | Price in US dollars |
| weight_grams | whole number | Weight |
| barcode | text | Barcode number |

## Sales

Every order, what was in it, and how it was paid for.

### orders

One row per order. An order is late when due_on has passed and it is still pending, processing or on hold.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| order_number | text | The number customers see |
| customer_id | id from customers | Who bought it |
| warehouse_id | id from locations | The warehouse filling it. Empty if collected at a branch |
| location_id | id from locations | Branch where it was collected. Empty for deliveries |
| coordinator_id | id from employees | The operations coordinator looking after it. Empty if nobody yet |
| promo_code_id | id from promo_codes | Discount code used. Usually empty |
| channel | text | How it was placed: web, app, branch, phone |
| status | text | Where the order is now: pending, processing, hold, shipped, delivered, cancelled, returned |
| hold_reason | text | Why it is on hold. Empty unless the status is hold: credit_limit, address_problem, out_of_stock, waiting_on_customer |
| due_on | date | The day it should leave the warehouse |
| items_count | whole number | Number of units |
| subtotal | US dollars | Items before discount, delivery and tax |
| discount | US dollars | Amount taken off |
| shipping_fee | US dollars | Delivery charge |
| tax | US dollars | Tax |
| total | US dollars | What the customer pays, in US dollars |
| customer_note | text | Message from the customer. Usually empty |
| created_at | date and time | When it was placed |

### order_items

The lines inside each order.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| order_id | id from orders | The order it is part of |
| product_id | id from products | The product |
| variant_id | id from product_variants | The exact size and color |
| quantity | whole number | How many |
| unit_price | US dollars | Price of one when it was bought |
| line_total | US dollars | Quantity times price |

### payments

Payments by card, transfer, account, check and cash, including failed ones.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| order_id | id from orders | The order being paid for |
| method | text | How they paid: card, bank_transfer, on_account, check, cash |
| status | text | Whether it went through: paid, failed, pending, refunded |
| amount | US dollars | Amount in US dollars |
| reference | text | Payment reference |
| card_last4 | text | Last four card digits. Empty if not a card |
| created_at | date and time | When it was tried |

### refunds

Money given back.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| order_id | id from orders | The order refunded |
| amount | US dollars | Amount in US dollars |
| reason | text | Why: damaged, wrong_item, changed_mind, late_delivery, cancelled |
| status | text | Where the refund is: requested, approved, paid, declined |
| created_at | date and time | When it was asked for |

## Shipping

Parcels and every scan along the way.

### shipments

One row per parcel.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| order_id | id from orders | The order inside |
| from_location_id | id from locations | The warehouse it left from |
| carrier | text | Delivery company (made up): SwiftPost, Bluebird Freight, ParcelHop, Overland |
| tracking_number | text | Tracking number |
| status | text | Where the parcel is: label_created, in_transit, out_for_delivery, delivered, delayed |
| shipped_at | date and time | When it left. Empty if not yet |
| promised_at | date and time | When Northfield said it would arrive |
| delivered_at | date and time | When it arrived. Empty if not yet |

### shipment_events

Every scan of every parcel. Good for timelines.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| shipment_id | id from shipments | The parcel scanned |
| event | text | What happened: label_created, picked_up, in_transit, delayed, out_for_delivery, delivered |
| city | text | Where |
| created_at | date and time | When |

## Inventory

What is on which shelf, and what is on its way.

### inventory_levels

How many of each variant each warehouse holds.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| variant_id | id from product_variants | The item |
| location_id | id from locations | The warehouse |
| on_hand | whole number | Units on the shelf |
| reserved | whole number | Units promised to orders |
| reorder_point | whole number | Order more when stock falls to this |
| updated_at | date and time | Last counted |

### purchase_orders

Stock ordered from suppliers.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| po_number | text | Purchase order number |
| supplier_id | id from suppliers | Who it was ordered from |
| location_id | id from locations | Warehouse it is going to |
| status | text | Where it is: draft, sent, partly_received, received, cancelled |
| total | US dollars | Cost in US dollars |
| ordered_at | date and time | When it was ordered |
| expected_on | date | Expected arrival day |

### purchase_order_items

The lines inside each purchase order.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| purchase_order_id | id from purchase_orders | The purchase order |
| variant_id | id from product_variants | The item |
| quantity | whole number | Units ordered |
| received | whole number | Units that have arrived |
| unit_cost | US dollars | Cost of one |

## Support

Customer problems and the conversations about them.

### tickets

Customer support requests.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| customer_id | id from customers | Who asked |
| order_id | id from orders | The order it is about. Sometimes empty |
| assignee_id | id from employees | Who is handling it. Empty if nobody yet |
| subject | text | Short summary |
| topic | text | What it is about: delivery, damaged, returns, billing, product_question, account |
| priority | text | How urgent: low, normal, high, urgent |
| status | text | Where it is: new, open, waiting_on_customer, solved |
| channel | text | How they got in touch: email, chat, phone, social |
| satisfaction | whole number | 1 to 5 score afterwards. Usually empty |
| created_at | date and time | When it was opened |
| solved_at | date and time | When it was solved. Empty if open |

### ticket_messages

The conversation inside each ticket.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| ticket_id | id from tickets | The ticket |
| author_type | text | Who wrote it: customer, agent, internal_note |
| employee_id | id from employees | The staff member. Empty if the customer wrote it |
| body | text | The message |
| created_at | date and time | When it was sent |

## People

Staff, teams, locations and time off.

### locations

Offices, branches and warehouses.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| name | text | Location name |
| kind | text | What it is: office, branch, warehouse |
| city | text | City |
| country | text | Country |
| timezone | text | Time zone |
| opened_on | date | Opening day |
| status | text | Whether it is open: open, renovating, closed |

### departments

Teams in the company.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| name | text | Team name |
| code | text | Short code |
| color_hex | text | Team color |

### employees

Everyone who works there, and who they report to.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| department_id | id from departments | Their team |
| location_id | id from locations | Where they work |
| manager_id | id from employees | Their manager. Empty for the CEO |
| full_name | text | First and last name |
| email | text | Work email |
| job_title | text | Job title |
| employment_type | text | Contract type: full_time, part_time, contractor |
| status | text | Whether they are working now: active, on_leave, left |
| salary | US dollars | Yearly pay in US dollars |
| hired_on | date | First day |
| left_on | date | Last day. Empty if still here |

### time_off

Holiday, sick days and other leave.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| employee_id | id from employees | Who is off |
| kind | text | Type of leave: vacation, sick, parental, unpaid |
| starts_on | date | First day off |
| ends_on | date | Last day off |
| days | whole number | Length in days |
| status | text | Approval: requested, approved, declined |

## Marketing

Campaigns, daily results and discount codes.

### campaigns

Ads and emails, with a budget and dates.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| name | text | Campaign name |
| channel | text | Where it runs: email, search, social, display, influencer |
| status | text | Where it is: scheduled, running, paused, finished |
| budget | US dollars | Planned spend in US dollars |
| starts_on | date | First day |
| ends_on | date | Last day |
| owner_id | id from employees | Who runs it |

### campaign_days

Results for each campaign on each day. Good for charts.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| campaign_id | id from campaigns | The campaign |
| day | date | The day |
| impressions | whole number | Times it was seen |
| clicks | whole number | Times it was clicked |
| conversions | whole number | Orders it led to |
| spend | US dollars | Spend that day |
| revenue | US dollars | Sales that day |

### promo_codes

Discount codes.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| campaign_id | id from campaigns | The campaign it came from. Sometimes empty |
| code | text | What shoppers type |
| percent_off | whole number | Discount percent |
| times_used | whole number | How many orders used it |
| expires_on | date | Last day it works. Empty if it never ends |

## Finance

Supplier bills, spending and budgets.

### supplier_invoices

Bills from suppliers.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| invoice_number | text | Invoice number |
| supplier_id | id from suppliers | Who sent it |
| purchase_order_id | id from purchase_orders | What it is for |
| amount | US dollars | Amount in US dollars |
| status | text | Whether it is paid: unpaid, paid, overdue, disputed |
| issued_on | date | Invoice date |
| due_on | date | Pay by |
| paid_on | date | When it was paid. Empty if not yet |

### expenses

Staff spending and claims.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| employee_id | id from employees | Who spent it |
| category | text | What kind: travel, meals, software, equipment, training, other |
| merchant | text | Where (made up) |
| amount | US dollars | Amount in US dollars |
| status | text | Approval: submitted, approved, reimbursed, rejected |
| note | text | Reason. Often empty |
| spent_on | date | When |

### budgets

Planned and actual spend for each team, each month.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| department_id | id from departments | The team |
| month | date | First day of the month |
| planned | US dollars | Planned spend |
| actual | US dollars | Real spend so far |

## Website activity

What visitors do on the ordering website, click by click.

### web_events

Page views, searches, add-to-carts and purchases.

| Field | Type | What it is |
| --- | --- | --- |
| id | whole number | The unique number for this row |
| session_id | text | Groups the events of one visit |
| customer_id | id from customers | Who it was. Empty if not signed in |
| event | text | What they did: page_view, search, product_view, add_to_cart, checkout, purchase |
| product_id | id from products | The product looked at. Empty for other pages |
| path | text | Page address |
| search_term | text | What they typed. Empty unless a search |
| device | text | Kind of device: phone, desktop, tablet |
| source | text | Where they came from: direct, search, social, email, referral |
| created_at | date and time | When |

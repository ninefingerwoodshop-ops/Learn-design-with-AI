// The practice company, described once. The setup, the API, the dashboard and
// the AI prompts all read this file, so a change here shows up everywhere.
//
// Column: [name, type, plain-language description, options]
//   type 'ref:customers' = a whole number that points at a row in customers
//   options: req (never empty), search (used by ?q=), values (allowed values)

const req = { req: true };
const s = { search: true };
const rs = { req: true, search: true };
const one = (...values) => ({ req: true, values });

export const COMPANY = {
  name: 'Northfield',
  blurb: 'A made-up wholesale distributor that supplies restaurants, shops and hotels from three warehouses.',
};

export const SECTIONS = [
  { id: 'customers', name: 'Customers', blurb: 'The businesses that buy, and who to talk to there.' },
  { id: 'catalog', name: 'Catalog', blurb: 'What Northfield sells, and who makes it.' },
  { id: 'sales', name: 'Sales', blurb: 'Every order, what was in it, and how it was paid for.' },
  { id: 'shipping', name: 'Shipping', blurb: 'Parcels and every scan along the way.' },
  { id: 'inventory', name: 'Inventory', blurb: 'What is on which shelf, and what is on its way.' },
  { id: 'support', name: 'Support', blurb: 'Customer problems and the conversations about them.' },
  { id: 'people', name: 'People', blurb: 'Staff, teams, locations and time off.' },
  { id: 'marketing', name: 'Marketing', blurb: 'Campaigns, daily results and discount codes.' },
  { id: 'finance', name: 'Finance', blurb: 'Supplier bills, spending and budgets.' },
  { id: 'activity', name: 'Website activity', blurb: 'What visitors do on the ordering website, click by click.' },
];

const T = (name, section, desc, label, columns, extra = {}) => ({
  name, section, desc, label,
  columns: [['id', 'int', 'The unique number for this row', { req: true }], ...columns]
    .map(([n, t, d, o = {}]) => ({ name: n, type: t.startsWith('ref:') ? 'int' : t, ref: t.startsWith('ref:') ? t.slice(4) : null, desc: d, ...o })),
  sort: 'id', ...extra,
});

export const TABLES = [
  // ---------------------------------------------------------------- customers
  T('customers', 'customers', 'One row per business that buys from Northfield.', 'company', [
    ['company', 'text', 'Business name. Some are very long', rs],
    ['kind', 'text', 'Type of business', one('restaurant', 'shop', 'hotel')],
    ['full_name', 'text', 'The person to talk to', rs],
    ['email', 'text', 'Their email (all fake, at example.com). Sometimes empty', s],
    ['phone', 'text', 'Phone number. Often empty', s],
    ['tier', 'text', 'Account level, from total spent', one('standard', 'silver', 'gold', 'platinum')],
    ['status', 'text', 'Whether the account is in use', one('active', 'inactive', 'blocked')],
    ['city', 'text', 'City', rs],
    ['country', 'text', 'Country', req],
    ['language', 'text', 'Preferred language code, such as en or pt', req],
    ['marketing_opt_in', 'bool', 'Agreed to get marketing emails', req],
    ['orders_count', 'int', 'How many orders they have placed', req],
    ['lifetime_value', 'money', 'Total spent, in US dollars, before refunds. Leaves out cancelled orders', req],
    ['last_order_at', 'time', 'When they last ordered. Empty if never'],
    ['notes', 'text', 'Notes from staff. Usually empty, sometimes very long', s],
    ['created_at', 'time', 'When the account was made', req],
  ]),
  T('customer_addresses', 'customers', 'Delivery addresses. Some customers have several.', 'line1', [
    ['customer_id', 'ref:customers', 'Whose address this is', req],
    ['label', 'text', 'The customer\'s name for it', one('Main', 'Kitchen entrance', 'Loading dock', 'Storage', 'Other')],
    ['line1', 'text', 'Street address', rs],
    ['line2', 'text', 'Unit, floor or building. Often empty'],
    ['city', 'text', 'City', rs],
    ['region', 'text', 'State, province or region'],
    ['postcode', 'text', 'Postal code. Empty in places that do not use them', s],
    ['country', 'text', 'Country', req],
    ['is_default', 'bool', 'Used unless the customer picks another', req],
  ]),
  T('reviews', 'customers', 'Star ratings and written product reviews.', 'title', [
    ['product_id', 'ref:products', 'The product reviewed', req],
    ['customer_id', 'ref:customers', 'Who wrote it', req],
    ['rating', 'int', '1 to 5 stars', req],
    ['title', 'text', 'Headline. Empty for star-only reviews', s],
    ['body', 'text', 'The review. Empty for star-only reviews', s],
    ['status', 'text', 'Where it is in moderation', one('published', 'pending', 'rejected')],
    ['helpful_votes', 'int', 'How many people found it helpful', req],
    ['created_at', 'time', 'When it was posted', req],
  ]),
  // ------------------------------------------------------------------ catalog
  T('categories', 'catalog', 'Product groups. A category can sit inside another one.', 'name', [
    ['parent_id', 'ref:categories', 'The category above it. Empty at the top level'],
    ['name', 'text', 'Category name', rs],
    ['slug', 'text', 'Name as used in web addresses', req],
    ['position', 'int', 'Display order', req],
  ]),
  T('suppliers', 'catalog', 'Companies that make the products.', 'name', [
    ['name', 'text', 'Company name', rs],
    ['contact_name', 'text', 'Who to call', rs],
    ['email', 'text', 'Contact email', rs],
    ['city', 'text', 'City', req],
    ['country', 'text', 'Country', req],
    ['lead_time_days', 'int', 'Days from ordering to arrival', req],
    ['rating', 'number', 'Internal score out of 5. Empty if not scored yet'],
    ['status', 'text', 'Whether we buy from them', one('active', 'on_hold', 'ended')],
  ]),
  T('products', 'catalog', 'Things for sale. Sizes and colors live in product_variants.', 'name', [
    ['category_id', 'ref:categories', 'Which category it is in', req],
    ['supplier_id', 'ref:suppliers', 'Who makes it', req],
    ['name', 'text', 'Product name', rs],
    ['description', 'text', 'Selling copy. Sometimes empty', s],
    ['price', 'money', 'Normal price in US dollars', req],
    ['compare_at_price', 'money', 'Old price to cross out. Empty unless on sale'],
    ['status', 'text', 'Whether shoppers can see it', one('active', 'draft', 'archived')],
    ['color_hex', 'text', 'Main color, handy as a placeholder', req],
    ['image_path', 'text', 'Placeholder picture, served by the local API', req],
    ['rating_avg', 'number', 'Average stars. Empty if no reviews'],
    ['reviews_count', 'int', 'Number of reviews', req],
    ['units_sold', 'int', 'Units sold, all time', req],
    ['created_at', 'time', 'When it was added', req],
  ]),
  T('product_variants', 'catalog', 'Each size and color of a product, with its own stock code.', 'sku', [
    ['product_id', 'ref:products', 'The product it belongs to', req],
    ['sku', 'text', 'Stock code', rs],
    ['color', 'text', 'Color name', req],
    ['size', 'text', 'Size. Empty when there is only one'],
    ['price', 'money', 'Price in US dollars', req],
    ['weight_grams', 'int', 'Weight', req],
    ['barcode', 'text', 'Barcode number', rs],
  ]),
  // -------------------------------------------------------------------- sales
  T('orders', 'sales', 'One row per order. An order is late when due_on has passed and it is still pending, processing or on hold.', 'order_number', [
    ['order_number', 'text', 'The number customers see', rs],
    ['customer_id', 'ref:customers', 'Who bought it', req],
    ['warehouse_id', 'ref:locations', 'The warehouse filling it. Empty if collected at a branch'],
    ['location_id', 'ref:locations', 'Branch where it was collected. Empty for deliveries'],
    ['coordinator_id', 'ref:employees', 'The operations coordinator looking after it. Empty if nobody yet'],
    ['promo_code_id', 'ref:promo_codes', 'Discount code used. Usually empty'],
    ['channel', 'text', 'How it was placed', one('web', 'app', 'branch', 'phone')],
    ['status', 'text', 'Where the order is now', one('pending', 'processing', 'hold', 'shipped', 'delivered', 'cancelled', 'returned')],
    ['hold_reason', 'text', 'Why it is on hold. Empty unless the status is hold', { values: ['credit_limit', 'address_problem', 'out_of_stock', 'waiting_on_customer'] }],
    ['due_on', 'date', 'The day it should leave the warehouse', req],
    ['items_count', 'int', 'Number of units', req],
    ['subtotal', 'money', 'Items before discount, delivery and tax', req],
    ['discount', 'money', 'Amount taken off', req],
    ['shipping_fee', 'money', 'Delivery charge', req],
    ['tax', 'money', 'Tax', req],
    ['total', 'money', 'What the customer pays, in US dollars', req],
    ['customer_note', 'text', 'Message from the customer. Usually empty', s],
    ['created_at', 'time', 'When it was placed', req],
  ]),
  T('order_items', 'sales', 'The lines inside each order.', 'id', [
    ['order_id', 'ref:orders', 'The order it is part of', req],
    ['product_id', 'ref:products', 'The product', req],
    ['variant_id', 'ref:product_variants', 'The exact size and color', req],
    ['quantity', 'int', 'How many', req],
    ['unit_price', 'money', 'Price of one when it was bought', req],
    ['line_total', 'money', 'Quantity times price', req],
  ]),
  T('payments', 'sales', 'Payments by card, transfer, account, check and cash, including failed ones.', 'reference', [
    ['order_id', 'ref:orders', 'The order being paid for', req],
    ['method', 'text', 'How they paid', one('card', 'bank_transfer', 'on_account', 'check', 'cash')],
    ['status', 'text', 'Whether it went through', one('paid', 'failed', 'pending', 'refunded')],
    ['amount', 'money', 'Amount in US dollars', req],
    ['reference', 'text', 'Payment reference', rs],
    ['card_last4', 'text', 'Last four card digits. Empty if not a card'],
    ['created_at', 'time', 'When it was tried', req],
  ]),
  T('refunds', 'sales', 'Money given back.', 'reason', [
    ['order_id', 'ref:orders', 'The order refunded', req],
    ['amount', 'money', 'Amount in US dollars', req],
    ['reason', 'text', 'Why', one('damaged', 'wrong_item', 'changed_mind', 'late_delivery', 'cancelled')],
    ['status', 'text', 'Where the refund is', one('requested', 'approved', 'paid', 'declined')],
    ['created_at', 'time', 'When it was asked for', req],
  ]),
  // ----------------------------------------------------------------- shipping
  T('shipments', 'shipping', 'One row per parcel.', 'tracking_number', [
    ['order_id', 'ref:orders', 'The order inside', req],
    ['from_location_id', 'ref:locations', 'The warehouse it left from', req],
    ['carrier', 'text', 'Delivery company (made up)', one('SwiftPost', 'Bluebird Freight', 'ParcelHop', 'Overland')],
    ['tracking_number', 'text', 'Tracking number', rs],
    ['status', 'text', 'Where the parcel is', one('label_created', 'in_transit', 'out_for_delivery', 'delivered', 'delayed')],
    ['shipped_at', 'time', 'When it left. Empty if not yet'],
    ['promised_at', 'time', 'When Northfield said it would arrive', req],
    ['delivered_at', 'time', 'When it arrived. Empty if not yet'],
  ]),
  T('shipment_events', 'shipping', 'Every scan of every parcel. Good for timelines.', 'event', [
    ['shipment_id', 'ref:shipments', 'The parcel scanned', req],
    ['event', 'text', 'What happened', one('label_created', 'picked_up', 'in_transit', 'delayed', 'out_for_delivery', 'delivered')],
    ['city', 'text', 'Where', req],
    ['created_at', 'time', 'When', req],
  ]),
  // ---------------------------------------------------------------- inventory
  T('inventory_levels', 'inventory', 'How many of each variant each warehouse holds.', 'id', [
    ['variant_id', 'ref:product_variants', 'The item', req],
    ['location_id', 'ref:locations', 'The warehouse', req],
    ['on_hand', 'int', 'Units on the shelf', req],
    ['reserved', 'int', 'Units promised to orders', req],
    ['reorder_point', 'int', 'Order more when stock falls to this', req],
    ['updated_at', 'time', 'Last counted', req],
  ]),
  T('purchase_orders', 'inventory', 'Stock ordered from suppliers.', 'po_number', [
    ['po_number', 'text', 'Purchase order number', rs],
    ['supplier_id', 'ref:suppliers', 'Who it was ordered from', req],
    ['location_id', 'ref:locations', 'Warehouse it is going to', req],
    ['status', 'text', 'Where it is', one('draft', 'sent', 'partly_received', 'received', 'cancelled')],
    ['total', 'money', 'Cost in US dollars', req],
    ['ordered_at', 'time', 'When it was ordered', req],
    ['expected_on', 'date', 'Expected arrival day', req],
  ]),
  T('purchase_order_items', 'inventory', 'The lines inside each purchase order.', 'id', [
    ['purchase_order_id', 'ref:purchase_orders', 'The purchase order', req],
    ['variant_id', 'ref:product_variants', 'The item', req],
    ['quantity', 'int', 'Units ordered', req],
    ['received', 'int', 'Units that have arrived', req],
    ['unit_cost', 'money', 'Cost of one', req],
  ]),
  // ------------------------------------------------------------------ support
  T('tickets', 'support', 'Customer support requests.', 'subject', [
    ['customer_id', 'ref:customers', 'Who asked', req],
    ['order_id', 'ref:orders', 'The order it is about. Sometimes empty'],
    ['assignee_id', 'ref:employees', 'Who is handling it. Empty if nobody yet'],
    ['subject', 'text', 'Short summary', rs],
    ['topic', 'text', 'What it is about', one('delivery', 'damaged', 'returns', 'billing', 'product_question', 'account')],
    ['priority', 'text', 'How urgent', one('low', 'normal', 'high', 'urgent')],
    ['status', 'text', 'Where it is', one('new', 'open', 'waiting_on_customer', 'solved')],
    ['channel', 'text', 'How they got in touch', one('email', 'chat', 'phone', 'social')],
    ['satisfaction', 'int', '1 to 5 score afterwards. Usually empty'],
    ['created_at', 'time', 'When it was opened', req],
    ['solved_at', 'time', 'When it was solved. Empty if open'],
  ]),
  T('ticket_messages', 'support', 'The conversation inside each ticket.', 'body', [
    ['ticket_id', 'ref:tickets', 'The ticket', req],
    ['author_type', 'text', 'Who wrote it', one('customer', 'agent', 'internal_note')],
    ['employee_id', 'ref:employees', 'The staff member. Empty if the customer wrote it'],
    ['body', 'text', 'The message', rs],
    ['created_at', 'time', 'When it was sent', req],
  ]),
  // ------------------------------------------------------------------- people
  T('locations', 'people', 'Offices, branches and warehouses.', 'name', [
    ['name', 'text', 'Location name', rs],
    ['kind', 'text', 'What it is', one('office', 'branch', 'warehouse')],
    ['city', 'text', 'City', rs],
    ['country', 'text', 'Country', req],
    ['timezone', 'text', 'Time zone', req],
    ['opened_on', 'date', 'Opening day', req],
    ['status', 'text', 'Whether it is open', one('open', 'renovating', 'closed')],
  ]),
  T('departments', 'people', 'Teams in the company.', 'name', [
    ['name', 'text', 'Team name', rs],
    ['code', 'text', 'Short code', req],
    ['color_hex', 'text', 'Team color', req],
  ]),
  T('employees', 'people', 'Everyone who works there, and who they report to.', 'full_name', [
    ['department_id', 'ref:departments', 'Their team', req],
    ['location_id', 'ref:locations', 'Where they work', req],
    ['manager_id', 'ref:employees', 'Their manager. Empty for the CEO'],
    ['full_name', 'text', 'First and last name', rs],
    ['email', 'text', 'Work email', rs],
    ['job_title', 'text', 'Job title', rs],
    ['employment_type', 'text', 'Contract type', one('full_time', 'part_time', 'contractor')],
    ['status', 'text', 'Whether they are working now', one('active', 'on_leave', 'left')],
    ['salary', 'money', 'Yearly pay in US dollars', req],
    ['hired_on', 'date', 'First day', req],
    ['left_on', 'date', 'Last day. Empty if still here'],
  ]),
  T('time_off', 'people', 'Holiday, sick days and other leave.', 'kind', [
    ['employee_id', 'ref:employees', 'Who is off', req],
    ['kind', 'text', 'Type of leave', one('vacation', 'sick', 'parental', 'unpaid')],
    ['starts_on', 'date', 'First day off', req],
    ['ends_on', 'date', 'Last day off', req],
    ['days', 'int', 'Length in days', req],
    ['status', 'text', 'Approval', one('requested', 'approved', 'declined')],
  ]),
  // ---------------------------------------------------------------- marketing
  T('campaigns', 'marketing', 'Ads and emails, with a budget and dates.', 'name', [
    ['name', 'text', 'Campaign name', rs],
    ['channel', 'text', 'Where it runs', one('email', 'search', 'social', 'display', 'influencer')],
    ['status', 'text', 'Where it is', one('scheduled', 'running', 'paused', 'finished')],
    ['budget', 'money', 'Planned spend in US dollars', req],
    ['starts_on', 'date', 'First day', req],
    ['ends_on', 'date', 'Last day', req],
    ['owner_id', 'ref:employees', 'Who runs it', req],
  ]),
  T('campaign_days', 'marketing', 'Results for each campaign on each day. Good for charts.', 'day', [
    ['campaign_id', 'ref:campaigns', 'The campaign', req],
    ['day', 'date', 'The day', req],
    ['impressions', 'int', 'Times it was seen', req],
    ['clicks', 'int', 'Times it was clicked', req],
    ['conversions', 'int', 'Orders it led to', req],
    ['spend', 'money', 'Spend that day', req],
    ['revenue', 'money', 'Sales that day', req],
  ]),
  T('promo_codes', 'marketing', 'Discount codes.', 'code', [
    ['campaign_id', 'ref:campaigns', 'The campaign it came from. Sometimes empty'],
    ['code', 'text', 'What shoppers type', rs],
    ['percent_off', 'int', 'Discount percent', req],
    ['times_used', 'int', 'How many orders used it', req],
    ['expires_on', 'date', 'Last day it works. Empty if it never ends'],
  ]),
  // ------------------------------------------------------------------ finance
  T('supplier_invoices', 'finance', 'Bills from suppliers.', 'invoice_number', [
    ['invoice_number', 'text', 'Invoice number', rs],
    ['supplier_id', 'ref:suppliers', 'Who sent it', req],
    ['purchase_order_id', 'ref:purchase_orders', 'What it is for', req],
    ['amount', 'money', 'Amount in US dollars', req],
    ['status', 'text', 'Whether it is paid', one('unpaid', 'paid', 'overdue', 'disputed')],
    ['issued_on', 'date', 'Invoice date', req],
    ['due_on', 'date', 'Pay by', req],
    ['paid_on', 'date', 'When it was paid. Empty if not yet'],
  ]),
  T('expenses', 'finance', 'Staff spending and claims.', 'merchant', [
    ['employee_id', 'ref:employees', 'Who spent it', req],
    ['category', 'text', 'What kind', one('travel', 'meals', 'software', 'equipment', 'training', 'other')],
    ['merchant', 'text', 'Where (made up)', rs],
    ['amount', 'money', 'Amount in US dollars', req],
    ['status', 'text', 'Approval', one('submitted', 'approved', 'reimbursed', 'rejected')],
    ['note', 'text', 'Reason. Often empty', s],
    ['spent_on', 'date', 'When', req],
  ]),
  T('budgets', 'finance', 'Planned and actual spend for each team, each month.', 'month', [
    ['department_id', 'ref:departments', 'The team', req],
    ['month', 'date', 'First day of the month', req],
    ['planned', 'money', 'Planned spend', req],
    ['actual', 'money', 'Real spend so far', req],
  ]),
  // ----------------------------------------------------------------- activity
  T('web_events', 'activity', 'Page views, searches, add-to-carts and purchases.', 'event', [
    ['session_id', 'text', 'Groups the events of one visit', req],
    ['customer_id', 'ref:customers', 'Who it was. Empty if not signed in'],
    ['event', 'text', 'What they did', one('page_view', 'search', 'product_view', 'add_to_cart', 'checkout', 'purchase')],
    ['product_id', 'ref:products', 'The product looked at. Empty for other pages'],
    ['path', 'text', 'Page address', rs],
    ['search_term', 'text', 'What they typed. Empty unless a search'],
    ['device', 'text', 'Kind of device', one('phone', 'desktop', 'tablet')],
    ['source', 'text', 'Where they came from', one('direct', 'search', 'social', 'email', 'referral')],
    ['created_at', 'time', 'When', req],
  ]),
];

export const TABLE = Object.fromEntries(TABLES.map((t) => [t.name, t]));

export const SQL_TYPE = { int: 'integer', text: 'text', bool: 'boolean', money: 'numeric(12,2)', number: 'numeric(6,2)', time: 'timestamptz', date: 'date' };

// Every link that points at a table: customers -> orders, tickets, reviews...
export function childrenOf(name) {
  const out = [];
  for (const t of TABLES) for (const c of t.columns) if (c.ref === name) out.push({ table: t.name, column: c.name });
  return out;
}
// orders.customer_id -> "customer"
export const relationName = (column) => column.replace(/_id$/, '');

export const createTableSQL = (t) => `create table ${t.name} (\n` + t.columns.map((c) => {
  if (c.name === 'id') return '  id integer generated by default as identity';
  let line = `  ${c.name} ${SQL_TYPE[c.type]}${c.req ? ' not null' : ''}`;
  if (c.values) line += ` check (${c.name} in (${c.values.map((v) => `'${v}'`).join(', ')}))`;
  return line;
}).join(',\n') + '\n)';

export function indexSQL(t) {
  const names = new Set(t.columns.filter((c) => c.ref).map((c) => c.name));
  for (const n of ['created_at', 'day']) if (t.columns.some((c) => c.name === n)) names.add(n);
  if (['orders', 'customers', 'tickets', 'shipments', 'products'].includes(t.name)) names.add('status');
  return [...names].map((n) => `create index ${t.name}_${n}_idx on ${t.name} (${n})`);
}
export const foreignKeySQL = (t) => {
  const refs = t.columns.filter((c) => c.ref);
  return refs.length ? `alter table ${t.name} ` + refs.map((c) => `add constraint ${t.name}_${c.name}_fkey foreign key (${c.name}) references ${c.ref} (id) on delete ${c.req ? 'cascade' : 'set null'}`).join(', ') : null;
};

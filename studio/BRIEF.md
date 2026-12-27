# Brief: Northfield Orders

Northfield is a made-up wholesale distributor. It sells to restaurants, shops and hotels, and ships from three warehouses.

## Who it's for

Operations coordinators. Eight of them share about 270 new orders a day, with this screen open all day beside email and a phone. They're fast, they know the business, and they're interrupted constantly.

## The job

**Before the 3 p.m. truck leaves, find the orders that are in trouble and do something about them.**

An order is in trouble when it's late, on hold, or due today and not shipped yet. Everything else is background until someone calls about it.

## The screen

Design the orders screen. It needs to let a coordinator:

- see what needs attention now, and why
- find any order in a few seconds when a customer calls
- open an order's details without losing their place
- act on several orders at once

## What's true about the data

- There are 2,000 orders. Most are fine.
- Orders are dated by day, not by the hour. There is no clock in the data, so you can't count down to 3 p.m. The truck is the daily deadline: what matters is whether an order is late, on hold, or due today and not shipped.
- Some company names are very long. Some contacts have no email.
- Totals run from $0 for free samples to more than $60,000.
- Some orders have no owner.

`data/README.md` lists every field. Design with this data, not placeholder text.

## What's open

Everything visual, and the structure too. Nobody has said this must be a table, have a sidebar or look like business software.

## What would make it fail

- It looks like every other admin dashboard.
- It's beautiful with eight orders and useless with 2,000.
- Everything is urgent, so nothing is.

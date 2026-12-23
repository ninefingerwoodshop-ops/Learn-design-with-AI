# Sandlot

A huge practice database and an API for designers learning to work with AI. One click sets it up.

It builds Northfield, a made-up wholesale distributor that supplies restaurants, shops and hotels. It’s the same company you design for in [Studio](../studio/START-HERE.md), with 29 linked tables in 10 sections: customers, catalog, sales, shipping, inventory, support, people, marketing, finance and website activity. At its normal size that is about a million rows.

## Start

**Mac:** double-click `Start Sandlot.command`
**Windows:** double-click `Start Sandlot.bat`

Your browser opens. Press **Build my database**. Keep the small text window open while you work.

If you downloaded the folder from the web, your computer may stop the file the first time.

- On a Mac: open System Settings, choose Privacy & Security, scroll down and press **Open Anyway**.
- On Windows: press **More info**, then **Run anyway**.

**With an AI tool:** open this folder in Claude Code, Cursor or a similar tool and say “Set up Sandlot for me.” The instructions it needs are in `AGENTS.md`.

## Where the data lives

| Choice | Good for |
| --- | --- |
| This computer | The quickest start. No account, and it works offline after setup |
| Supabase | Keeping the data off your computer. Free projects hold 500 MB, and Big uses about 180 MB |
| Neon, or any other Postgres | The same, with another company. Neon’s free projects hold 1 GB |

| Size | Rows | Space on this computer |
| --- | --- | --- |
| Small | 120,000 | 75 MB |
| Big | 1 million | 330 MB |
| Massive | 4 million | 1.2 GB, this computer only |

## What is inside

- **Explore the data.** Every table, with the API address behind each view.
- **Lessons.** Seven short ones on giving AI the right data and catching what it gets wrong: where data comes from, asking questions, showing AI the shape, scale, bad days, messy data and briefing.
- **Try the API.** Build a question from menus and see the answer and the code.
- **Design briefs.** Eleven problems. Each writes a full prompt for an AI tool, with the right tables and fields.
- **My app.** Make the API slow, empty or broken, and watch what your page asks for.

Your own page goes in `my-app`. There is a small finished example in `starter`.

## For developers

```
npm ci
npm start
npm test
```

Set `TEST_DATABASE_URL` to an empty Postgres to include the online database test. It replaces Sandlot’s tables there.

The company is described once, in `src/schema.js`. `src/generate.js` makes the rows. Customers are always the same, and dates are counted back from today. `npm run studio` updates the 2,000 orders that Studio uses, so both tools share the same customers. The local database is [PGlite](https://pglite.dev), which is Postgres running inside Node.

Sandlot only answers to this computer. Other websites cannot read or change the data. An online database’s password is kept in `data/settings.json`, which git ignores.

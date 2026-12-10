# Expense Tracker

A small expense tracker built with React. Add what you spend, filter it by
month and category, and see where the money went in a donut chart. Everything
is saved in the browser, so there is no server and no login.

Live demo: https://akshatgade28.github.io/expense-tracker/ (once GitHub Pages is enabled)

## What it does

- Add an expense: description, amount in ₹, category and date
- Checks the input (empty description, amount that is not a positive number,
  date in the future) and shows a message next to the field
- List of expenses, newest first, each with a delete button
- Filter by month and by category
- Totals: amount spent, number of entries, biggest expense
- Category breakdown as a donut chart drawn in plain SVG
- Saved in `localStorage`, so it is still there after a reload
- "Load sample data", "Clear all" and "Export CSV" buttons

## Run it

The page uses ES modules, so open it through a local server rather than by
double-clicking the file:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000/ in a browser. It needs an internet
connection the first time, to load React from esm.sh.

With the sample data loaded (in December 2026) the page showed a total of
₹5,240 over 16 entries, and this category breakdown:

```
Shopping       ₹1,448  28%
Food           ₹1,315  25%
Bills            ₹898  17%
Education        ₹679  13%
Travel           ₹455   9%
Entertainment    ₹250   5%
Health           ₹160   3%
Other             ₹35   1%
```

Filtering to Food in the newest month and pressing "Export CSV" downloaded
`expenses-2026-12.csv` with this inside:

```
Date,Description,Category,Amount (INR)
2026-12-09,"Chai and vada pav","Food",45.00
2026-12-02,"Canteen lunch","Food",120.00
```

## How it works

- The expenses are one array in React state. A `useEffect` writes it to
  `localStorage` every time it changes, and the first render reads it back.
- The filtered list, the totals and the chart are all calculated from that
  array with `filter` and `reduce`, so they can never disagree.
- The donut is one SVG `<circle>` per category. Each uses `stroke-dasharray`
  to draw only its share of the circle and `stroke-dashoffset` to start where
  the previous one ended.
- CSV export builds the text in JavaScript, wraps it in a `Blob` and clicks a
  temporary download link. It exports whatever the filters are showing.

## The data

Your expenses never leave your browser. The sample data is made up: 16
everyday student expenses spread over the current month and the two before it.

## Try next

- Edit an expense instead of deleting and adding it again
- A monthly budget with a warning when it is crossed
- A bar chart of spending per month
- Import from a CSV file

## Learning

Built while learning JavaScript and React — AI student at
Shah & Anchor Kutchhi Engineering College (SAKEC), Mumbai.

import React, { useState, useEffect, useMemo, useRef } from "https://esm.sh/react@18.3.1";
import { createRoot } from "https://esm.sh/react-dom@18.3.1/client";
import htm from "https://esm.sh/htm@3.1.1";
const html = htm.bind(React.createElement);

const STORE_KEY = "expense-tracker-v1";
const MAX_AMOUNT = 10000000;

// Fixed category list. Each one has its own colour in the chart.
const CATEGORIES = [
  { name: "Food", color: "#3fb950" },
  { name: "Travel", color: "#58a6ff" },
  { name: "Bills", color: "#d29922" },
  { name: "Shopping", color: "#db61a2" },
  { name: "Education", color: "#a371f7" },
  { name: "Entertainment", color: "#f0883e" },
  { name: "Health", color: "#39c5cf" },
  { name: "Other", color: "#8b949e" },
];
const colorOf = (name) => (CATEGORIES.find((c) => c.name === name) || CATEGORIES[CATEGORIES.length - 1]).color;

/* ---------- helpers ---------- */

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
const money = (n) => rupees.format(n);

const pad = (n) => String(n).padStart(2, "0");
// Local date as YYYY-MM-DD (toISOString would give the UTC date, which can be yesterday in India).
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoDate(new Date());

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const dateLabel = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// Only keep rows that have the right shape, in case localStorage was edited by hand.
function isExpense(e) {
  return e && typeof e.id === "string" && typeof e.desc === "string" &&
    typeof e.amount === "number" && e.amount > 0 &&
    typeof e.category === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.date);
}
function loadExpenses() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
    return Array.isArray(list) ? list.filter(isExpense) : [];
  } catch (e) {
    return [];
  }
}

// Sample rows are spread over this month and the two before it,
// so the month filter has something to show whenever you load them.
function sampleData() {
  const rows = [
    [0, 2, "Canteen lunch", 120, "Food"],
    [0, 3, "Local train pass", 315, "Travel"],
    [0, 5, "Mobile recharge", 299, "Bills"],
    [0, 6, "Notebook and pens", 180, "Education"],
    [0, 8, "Movie ticket", 250, "Entertainment"],
    [0, 9, "Chai and vada pav", 45, "Food"],
    [1, 4, "Python reference book", 499, "Education"],
    [1, 7, "Auto rickshaw", 80, "Travel"],
    [1, 12, "Pizza with friends", 420, "Food"],
    [1, 15, "Headphones", 899, "Shopping"],
    [1, 21, "Medicines", 160, "Health"],
    [1, 26, "Internet bill", 599, "Bills"],
    [2, 3, "T-shirt", 549, "Shopping"],
    [2, 10, "Groceries", 730, "Food"],
    [2, 18, "Bus tickets", 60, "Travel"],
    [2, 24, "Printouts", 35, "Other"],
  ];
  const now = new Date();
  return rows.map(([monthsAgo, day, desc, amount, category], i) => {
    // For the current month, never go past today.
    const d = monthsAgo === 0 ? Math.min(day, now.getDate()) : day;
    const date = new Date(now.getFullYear(), now.getMonth() - monthsAgo, d);
    return { id: `sample-${i}-${newId()}`, desc, amount, category, date: isoDate(date) };
  });
}

function toCSV(list) {
  // Wrap every text cell in quotes and double any quote inside it.
  const cell = (s) => `"${String(s).replace(/"/g, '""')}"`;
  const lines = list.map((e) => [e.date, cell(e.desc), cell(e.category), e.amount.toFixed(2)].join(","));
  return ["Date,Description,Category,Amount (INR)", ...lines].join("\r\n") + "\r\n";
}
function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- form ---------- */

function validate(f) {
  const errors = {};
  const desc = f.desc.trim();
  if (!desc) errors.desc = "Write what the money was spent on.";
  else if (desc.length > 60) errors.desc = "Keep it under 60 characters.";

  const amount = Number(f.amount);
  if (f.amount.trim() === "") errors.amount = "Enter an amount.";
  else if (!/^-?\d+(\.\d{1,2})?$/.test(f.amount.trim())) errors.amount = "Use numbers only, with up to 2 decimals.";
  else if (amount <= 0) errors.amount = "Amount must be more than 0.";
  else if (amount > MAX_AMOUNT) errors.amount = `Amount must be at most ${money(MAX_AMOUNT)}.`;

  if (!CATEGORIES.some((c) => c.name === f.category)) errors.category = "Pick a category.";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || Number.isNaN(new Date(f.date).getTime())) errors.date = "Pick a valid date.";
  else if (f.date > today()) errors.date = "The date cannot be in the future.";

  return errors;
}

function ExpenseForm({ onAdd }) {
  const blank = () => ({ desc: "", amount: "", category: CATEGORIES[0].name, date: today() });
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const firstField = useRef(null);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined })); // clear the message once they start fixing it
  };

  function submit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    onAdd({ id: newId(), desc: form.desc.trim(), amount: Number(form.amount), category: form.category, date: form.date });
    setForm((f) => ({ ...blank(), category: f.category, date: f.date })); // keep category/date for quick entry
    firstField.current && firstField.current.focus();
  }

  const field = (key, label, input) => html`
    <label class=${`field ${errors[key] ? "bad" : ""}`}>
      <span>${label}</span>
      ${input}
      ${errors[key] && html`<small class="err" role="alert">${errors[key]}</small>`}
    </label>`;

  return html`
    <form class="card form" onSubmit=${submit} noValidate>
      <h2>Add an expense</h2>
      ${field("desc", "Description", html`
        <input ref=${firstField} name="desc" type="text" maxLength="80" placeholder="e.g. Canteen lunch"
               value=${form.desc} onInput=${set("desc")} />`)}
      <div class="row">
        ${field("amount", "Amount (₹)", html`
          <input name="amount" type="text" inputMode="decimal" placeholder="0" value=${form.amount} onInput=${set("amount")} />`)}
        ${field("category", "Category", html`
          <select name="category" value=${form.category} onChange=${set("category")}>
            ${CATEGORIES.map((c) => html`<option key=${c.name} value=${c.name}>${c.name}</option>`)}
          </select>`)}
      </div>
      <div class="row">
        ${field("date", "Date", html`
          <input name="date" type="date" max=${today()} value=${form.date} onInput=${set("date")} />`)}
        <button class="btn primary" type="submit">Add expense</button>
      </div>
    </form>`;
}

/* ---------- chart ---------- */

// Donut chart: each slice is the same circle, drawn with a dash as long as its
// share of the circumference and shifted round by the slices before it.
function Donut({ slices, total }) {
  const R = 70, C = 2 * Math.PI * R;
  let used = 0;
  return html`
    <svg class="donut" viewBox="0 0 200 200" role="img"
         aria-label=${`Spending by category: ${slices.map((s) => `${s.name} ${Math.round(s.share * 100)}%`).join(", ")}`}>
      <circle cx="100" cy="100" r=${R} fill="none" stroke="var(--border)" stroke-width="26" />
      <g transform="rotate(-90 100 100)">
        ${slices.map((s) => {
          const len = s.share * C;
          const offset = -used;
          used += len;
          // A tiny gap between slices, unless there is only one.
          const gap = slices.length > 1 ? Math.min(2, len / 2) : 0;
          return html`<circle key=${s.name} cx="100" cy="100" r=${R} fill="none" stroke=${s.color} stroke-width="26"
                              stroke-dasharray=${`${len - gap} ${C - len + gap}`} stroke-dashoffset=${offset} />`;
        })}
      </g>
      <text x="100" y="94" text-anchor="middle" class="donut-label">Total</text>
      <text x="100" y="118" text-anchor="middle" class="donut-total">${money(Math.round(total))}</text>
    </svg>`;
}

function Breakdown({ list }) {
  const { slices, total } = useMemo(() => {
    const sums = {};
    list.forEach((e) => { sums[e.category] = (sums[e.category] || 0) + e.amount; });
    const total = Object.values(sums).reduce((a, b) => a + b, 0);
    const slices = Object.entries(sums)
      .map(([name, amount]) => ({ name, amount, share: amount / total, color: colorOf(name) }))
      .sort((a, b) => b.amount - a.amount);
    return { slices, total };
  }, [list]);

  return html`
    <section class="card">
      <h2>By category</h2>
      ${slices.length === 0
        ? html`<p class="empty">Nothing to chart yet.</p>`
        : html`
          <div class="breakdown">
            <${Donut} slices=${slices} total=${total} />
            <ul class="legend">
              ${slices.map((s) => html`
                <li key=${s.name}>
                  <span class="swatch" style=${{ background: s.color }}></span>
                  <span class="legend-name">${s.name}</span>
                  <span class="legend-amt">${money(s.amount)}</span>
                  <span class="legend-pct">${(s.share * 100).toFixed(0)}%</span>
                </li>`)}
            </ul>
          </div>`}
    </section>`;
}

/* ---------- app ---------- */

function App() {
  const [expenses, setExpenses] = useState(loadExpenses);
  const [month, setMonth] = useState("all");
  const [category, setCategory] = useState("all");
  const [saveError, setSaveError] = useState(false);

  // Save on every change.
  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(expenses));
      setSaveError(false);
    } catch (e) {
      setSaveError(true);
    }
  }, [expenses]);

  // Months that actually appear in the data, newest first.
  const months = useMemo(
    () => [...new Set(expenses.map((e) => e.date.slice(0, 7)))].sort().reverse(),
    [expenses]
  );
  // If the selected month disappears (its last row was deleted), go back to "all".
  useEffect(() => { if (month !== "all" && !months.includes(month)) setMonth("all"); }, [months, month]);

  const visible = useMemo(
    () => expenses
      .filter((e) => (month === "all" || e.date.startsWith(month)) && (category === "all" || e.category === category))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [expenses, month, category]
  );

  const total = visible.reduce((sum, e) => sum + e.amount, 0);
  const biggest = visible.reduce((max, e) => (max && max.amount >= e.amount ? max : e), null);
  const filtered = month !== "all" || category !== "all";

  const add = (e) => setExpenses((list) => [e, ...list]);
  const remove = (id) => setExpenses((list) => list.filter((e) => e.id !== id));

  function loadSample() {
    if (expenses.length && !window.confirm("Replace your current expenses with the sample data?")) return;
    setExpenses(sampleData());
    setMonth("all"); setCategory("all");
  }
  function clearAll() {
    if (window.confirm(`Delete all ${expenses.length} expenses? This cannot be undone.`)) setExpenses([]);
  }
  function exportCSV() {
    download(`expenses-${month === "all" ? "all" : month}.csv`, toCSV(visible));
  }

  return html`
    <div class="wrap">
      <header class="top">
        <div>
          <h1>Expense Tracker</h1>
          <p class="muted">Saved only in this browser.</p>
        </div>
        <div class="actions">
          <button class="btn" type="button" onClick=${loadSample}>Load sample data</button>
          <button class="btn" type="button" onClick=${exportCSV} disabled=${visible.length === 0}>Export CSV</button>
          <button class="btn danger" type="button" onClick=${clearAll} disabled=${expenses.length === 0}>Clear all</button>
        </div>
      </header>

      ${saveError && html`<p class="banner" role="alert">Could not save to this browser's storage. Changes will be lost when you close the page.</p>`}

      <section class="totals" aria-label="Totals">
        <div class="card stat">
          <span>${filtered ? "Total (filtered)" : "Total spent"}</span>
          <strong id="total">${money(total)}</strong>
        </div>
        <div class="card stat">
          <span>Entries</span>
          <strong id="count">${visible.length}</strong>
        </div>
        <div class="card stat">
          <span>Biggest expense</span>
          <strong>
            ${biggest ? money(biggest.amount) : "–"}
            ${biggest && html`<small class="muted">${biggest.desc}</small>`}
          </strong>
        </div>
      </section>

      <div class="layout">
        <div class="side">
          <${ExpenseForm} onAdd=${add} />
          <${Breakdown} list=${visible} />
        </div>

        <section class="card list">
          <div class="list-head">
            <h2>Expenses</h2>
            <div class="filters">
              <label>
                <span class="sr">Month</span>
                <select name="month" value=${month} onChange=${(e) => setMonth(e.target.value)}>
                  <option value="all">All months</option>
                  ${months.map((m) => html`<option key=${m} value=${m}>${monthLabel(m)}</option>`)}
                </select>
              </label>
              <label>
                <span class="sr">Category</span>
                <select name="filter-category" value=${category} onChange=${(e) => setCategory(e.target.value)}>
                  <option value="all">All categories</option>
                  ${CATEGORIES.map((c) => html`<option key=${c.name} value=${c.name}>${c.name}</option>`)}
                </select>
              </label>
            </div>
          </div>

          ${visible.length === 0
            ? html`
              <div class="empty">
                ${expenses.length === 0
                  ? html`<p>No expenses yet.</p><p class="muted">Add one with the form, or press "Load sample data" to see how it looks.</p>`
                  : html`<p>No expenses match these filters.</p>
                         <button class="btn" type="button" onClick=${() => { setMonth("all"); setCategory("all"); }}>Show everything</button>`}
              </div>`
            : html`
              <ul class="rows">
                ${visible.map((e) => html`
                  <li class="item" key=${e.id}>
                    <span class="dot" style=${{ background: colorOf(e.category) }} aria-hidden="true"></span>
                    <div class="item-main">
                      <p class="item-desc">${e.desc}</p>
                      <p class="muted small">${dateLabel(e.date)} · ${e.category}</p>
                    </div>
                    <strong class="item-amt">${money(e.amount)}</strong>
                    <button class="del" type="button" onClick=${() => remove(e.id)} aria-label=${`Delete ${e.desc}`} title="Delete">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                           stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3" />
                      </svg>
                    </button>
                  </li>`)}
              </ul>`}
        </section>
      </div>

      <footer class="footer">Built with React and plain SVG. No chart library, no server.</footer>
    </div>`;
}

createRoot(document.getElementById("root")).render(html`<${App} />`);

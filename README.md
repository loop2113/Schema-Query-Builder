# DataPilot SQL Studio

**Beginner-friendly, guided data exploration with schema recognition and intelligent SQL generation.**

A single-file, browser-based SQL workspace. Describe what you want in plain English, or use the visual builders, and DataPilot generates SQL from the structure of **your own imported database**.

Created by Austin & team.

- **No install, no server.** Open `datapilot_sql_studio.html` in a modern browser.
- **Local only.** Everything runs in your browser; no data is uploaded anywhere.
- **Dialects:** PostgreSQL (default), MySQL, SQL Server, SQLite, Oracle, IBM Db2.
- **Themes:** dark (default) and light, switched with the button in the top bar. Your choice is remembered.

> DataPilot generates and inspects SQL. It does **not** connect to or run queries against a database.

---

## Quick start

1. Open `datapilot_sql_studio.html`.
2. Pick a database dialect (top right of the page header).
3. Go to **Import Manager** and load a `.sql`, `.json` or `.csv` file, or keep the built-in sample schema.
4. Open **SQL Workspace → Natural language**, type an instruction, and press **Interpret**.
5. Check what DataPilot understood, correct anything, then press **Looks right — generate SQL**.
6. Copy the SQL, or send it to the SQL editor, Validator or Export Manager.

---

## Pages

| Page | What it does |
|---|---|
| **Guided Explorer** | Beginner flow: pick a table, see its columns, types, sample values and relationships, then choose a suggested or custom question. It opens in the review step before any SQL is generated. |
| **SQL Workspace** | Four tabs: Natural language, Visual builder, SQL editor, Procedure draft. |
| **Query Builder** | Multiple JOINs, nested CASE expressions and configurable WHERE conditions in one builder. |
| **SQL Handbook** | Searchable reference of SQL functions with syntax, purpose and per-dialect support. |
| **About** | Credits and a feature summary. |
| **Database Explorer** | Browse tables, columns, types, keys, relationships and preview imported rows. |
| **Schema Manager** | Create schemas, add or remove tables and columns manually. |
| **Import Manager** | Import `.sql`, `.json` or `.csv` files and detect the schema. |
| **Export Manager** | Download the current SQL, the schema registry, or the whole project as JSON. |
| **Workflow Designer** | Chain query steps and combine them into a CTE draft. |
| **Query History** | Restore previously generated SQL. |
| **SQL Validator** | Basic structural checks (parentheses, CASE/END, destructive statements). |
| **AST Explorer** | Inspect the shared query model. |
| **Connections** | Save connection-profile placeholders for a future backend. |

---

## Guided Explorer

For people who are new to SQL or to a database:

1. **Pick a table** from the imported schema.
2. **See what is inside it**: every column with a type badge (text, number, date), key markers, example values (when rows were imported) and connected tables.
3. **Ask a question** by clicking a suggestion generated from the schema (count, group, average, top N, last-month dates) or by building one with dropdowns: show rows, filter, count, count per group, average/sum/min/max, top N, date range.

You see the question in plain English with a one-line explanation. **Review & generate SQL** opens the Natural language review step, where recognised tables and columns can be corrected before the SQL is produced.

---

## Natural language SQL

The interpreter reads the **active schema** (table names, column names and types, primary/foreign keys) and does not rely on hard-coded table or column names.

### How it works

1. Finds the main table from your wording (handles plurals, abbreviations such as `emp`, and typos).
2. Resolves column words using names, synonyms (for example *earning → salary*, *hired → hire_date*), prefixes and typo tolerance.
3. Uses column types to disambiguate, for example `department is HR` picks the text column `department_name` on the related table rather than the numeric `department_id`, and adds the JOIN.
4. Shows a **review step** with chips for recognised tables and columns, a plain-English sentence per condition, and editable table / column / operator / value controls.
5. Generates SQL only when you confirm.

### Example instructions

```
find employees names starts with I
show employees earning above 50000
find employees hired last month
show employees whose department is HR
find employees with no manager
employees salary between 40k and 60k
count employees per department
average salary per department
employees hired in 2021
orders last 30 days
```

### Supported phrasing

- **Comparisons:** greater/less than, above/below, at least/at most, equals, is not, between … and …
- **Text:** starts with, ends with, contains (case-insensitive)
- **NULL checks:** `with no X`, `without X`, `X is empty / missing`
- **Numbers:** `50000`, `50k`, `1.5m`, `50,000`
- **Dates:** today, yesterday, last/this/next week/month/year, last N days/weeks/months/years, in/since/before/after a year
- **Date ranges and months:** `between march to may 2026`, `from march to may 2026`, `in march 2026`, `since january 2026`, `before march 2026`, `between 2026-03-01 and 2026-05-31`, `between 2025 and 2026`. A month with no year uses the current year; the end month is included in full.
- **Day-level dates:** `march 8`, `march 8 2025`, `last day of may 2025`, `first day of june`, used in ranges such as `between march 8 to last day of may 2025`.
- **If / then / else labels (CASE):** `if march then march sales then april then april sales else may`, `if salary above 5000 then high else low`. A bare month name tests the month of the date column; any condition you can write as a filter also works. Rules can be edited in the review step.
- **Aggregates and shaping:** count, average, sum, min, max, per / group by, sort by, top N, limit

### Type-ahead suggestions

In the instruction box:

- Type `'` to list tables and columns.
- Type `:` for schema-aware suggestions (after a table name, e.g. `employees:`, it lists that table's columns).
- Suggestions filter as you type. Use **↑ / ↓** to move, **Enter** or **Tab** to accept, **Esc** to close.

---

## Query Builder

1. **Tables and JOINs** – choose a base table (alias `t`) and add any number of JOINs (INNER, LEFT, RIGHT, FULL OUTER, CROSS). Join keys are suggested from detected relationships.
2. **Columns** – tick the columns to return (none = `*`).
3. **Conditions** – WHERE rules combined with AND, using a wide operator list (comparison, ranges, lists, text matching, NULL/boolean, dialect-specific).
4. **CASE expressions** – add WHEN rules with a THEN and ELSE. Use **nest CASE** on any THEN/ELSE to place another CASE inside it.

The SQL preview updates live. Use **Copy SQL**, **Save to history** or **Open in SQL editor**.

---

## Importing a schema

| Format | What is detected |
|---|---|
| `.sql` | `CREATE TABLE` columns and types, primary keys, inline and table-level foreign keys, `INSERT … (columns) VALUES …` rows |
| `.json` | A `tables` array (names, columns, types) and optional `relations` |
| `.csv` | One table; headers become columns (all typed as text) |

JSON schema shape:

```json
{
  "name": "my_schema",
  "tables": [
    { "name": "customers", "columns": [{ "name": "customer_id", "type": "INTEGER", "primaryKey": true }] }
  ],
  "relations": [["orders", "customer_id", "customers", "customer_id"]]
}
```

Each relation is `[table, column, referenced_table, referenced_column]`.

---

## Dialect notes

Date helpers (current period, last month, etc.) are generated per dialect. The selected dialect also controls identifier quoting and the row-limit syntax.

Known limit syntax issues are listed under **Known limitations** below.

---

## Testing

```
node tests/qa.js
```

Runs 87 automated checks (natural language, schema independence, CASE/JOIN generation, dialects, security, import, performance) and writes `tests/qa-results.json`. See `QA_REPORT.md` for the audit and the open defect list.

---

## Known limitations

These come from a code audit and are planned improvements:

- **Row limits:** Oracle currently receives `LIMIT`, and SQL Server receives `OFFSET … FETCH` without `ORDER BY`; both can be invalid.
- **Injection safety:** `IN (…)` and `BETWEEN` values in the CASE/condition builders are passed through as typed. Review generated SQL before running it anywhere.
- **Operators without spaces:** write `salary > 50k`, not `salary>50k`.
- **Ranking phrases:** `top 10 highest salary` sets the limit but not the sort order.
- **Aggregates across tables:** `average salary per department` can choose the wrong main table.
- **Import:** `INSERT … VALUES` without a column list, `ALTER TABLE … ADD FOREIGN KEY` and composite keys are not read.
- **Imported rows are shared across schemas:** importing a second file replaces the first file's row data.
- **Format SQL** collapses whitespace, so `--` comments can swallow following lines.
- **Project export** does not include imported row data.
- **Large files:** rows are held in memory as objects; very large imports may be slow.

---

## Data and privacy

- All processing happens locally in the browser.
- Schemas and rows live in memory for the session and are cleared on refresh. Export a project to keep your work.
- Only two items are stored in `localStorage`: your theme choice and saved connection-profile placeholders (name, engine, API URL). **Do not enter passwords or secrets.**

---

## Browser support

Current Chrome, Edge, Firefox and Safari. Serve over HTTPS or open from localhost / a local file; the app uses `crypto.randomUUID()`, which needs a secure context.

---

## Roadmap

- Fix the limitations above (dialect-correct row limits, safe value handling, tokenizer-based formatter).
- Run queries on imported data in the browser (SQLite via WebAssembly).
- Entity-relationship diagram from detected relationships.
- Operators without spaces, richer ranking phrases and implicit filters in natural language.
- Per-schema row storage, streaming import for large files, Content-Security-Policy.

---

## Project structure

```
datapilot_sql_studio.html   The entire app: HTML, CSS and JavaScript in one file
README.md                    This document
```

## Credits

Created by Austin & team.

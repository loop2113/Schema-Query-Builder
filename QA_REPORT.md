# DataPilot SQL Studio: QA Report

**Scope tested:** `datapilot_sql_studio.html` (single-file, browser-side app, about 110 KB).
**Method:** the app's JavaScript was loaded into Node with a stubbed browser, and 87 automated checks were run (`node tests/qa.js`). Results: **81 pass, 6 fail** after fixes (first run: 35 of 81 passed).
**Environment:** Node, headless. There is no browser, no database engine and no network. Performance figures are Node timings, not browser timings.

## 1. Executive summary

| Item | Result |
|---|---|
| Automated checks | 87 run, 81 pass, 6 fail (all 6 are missing features) |
| Defects found and fixed | 12 groups (1 critical, 6 high, 5 medium) |
| Defects open | 13 (listed in section 4) |
| Not tested | Browser UI, mobile layout, execution against real databases, result equivalence, round-trip import/export, procedures |
| **Overall assessment** | **NOT READY** against the full master prompt (execution, parser/AST, multi-format import/export are absent). **CONDITIONALLY READY** as a local SQL *generator* for preview use: generation is schema-driven, and the injection and dialect defects found are fixed. |

Important: the app has **no SQL parser, no AST, no execution engine and no backend**. Requirements that depend on those are MISSING, not failing.

## 2. Feature compliance matrix

| Feature | Status | Evidence | Issues |
|---|---|---|---|
| Natural language | PARTIAL | 34 NL checks pass (basic, compound, variants, negation, ambiguity, follow-ups, month ranges, CASE labels) | Chained dependent steps (classification + HAVING / CTE) not supported |
| SQL parser | MISSING | Only `CREATE TABLE` and `INSERT` are parsed | No SELECT, CTE, window, procedure parsing; no line/column errors |
| AST engine | MISSING | New builders produce a plan object; the AST page reads an older query model that they do not update | Natural language → AST → SQL not unified; no undo/redo |
| CASE builder | PARTIAL | Multi-WHEN, nested, IS NULL, text quoting pass | CASE only as a SELECT column (not WHERE / ORDER BY / `SUM(CASE…)`) |
| JOIN builder | PARTIAL | Multi-JOIN, CROSS, self join pass; FULL JOIN blocked for MySQL | No SEMI/ANTI joins, no composite-key ON |
| Workflow engine | NOT TESTED | | |
| Stored procedures | PARTIAL | Static draft template only | Not generated per dialect |
| Schema manager | PARTIAL | 3 unrelated schemas (staff/units, products/orders, inventory/transactions) register, switch and stay independent; no hardcoded names in the interpreter | Rename/duplicate/compare not automated |
| Import | PARTIAL | SQL import: 7 of 8 scenarios pass | XML and Excel MISSING; CSV/JSON not automated |
| Export | PARTIAL | SQL text and JSON only | CSV/XML/Excel/data-only exports MISSING; row data not exported |
| SQL dialects | PARTIAL | Row-limit, date and quoting output checked for 6 dialects | **No dialect was executed against an engine**; patterns verified by inspection only |
| Security | PARTIAL | 10 of 10 checks pass | No auth/backend to audit; CSP added |
| Performance | PARTIAL | See section 6 | Browser/large-data tests not run |
| UI | BLOCKED | No browser available | Every control still needs manual or Playwright testing |

## 3. Defects fixed (with regression tests in `tests/qa.js`)

| ID | Sev | Defect | Fix |
|---|---|---|---|
| DEF-001 | Critical | `IN (...)` / `BETWEEN` values passed through raw; `1); DROP TABLE t; --` produced executable-looking SQL | Values are split, quoted and escaped; malformed input throws |
| DEF-002 | High | Identifier quoting didn't escape embedded quotes | `quote()` escapes per dialect |
| DEF-003 | High | Oracle/Db2 got `LIMIT`; SQL Server got `OFFSET…FETCH` with no `ORDER BY` (invalid) | Dialect-correct `limitClause()` in both builders |
| DEF-004 | High | `sort employees by salary desc` ordered by `employee_id` (table before "by" was skipped) | Table detection fixed |
| DEF-005 | High | `average salary per department` chose `departments` and emitted `AVG(undefined.salary)` | Group terms excluded from table choice; every referenced table gets an alias |
| DEF-006 | High | LIKE wildcards (`%`, `_`) in user values not escaped | `ESCAPE '!'` added when needed |
| DEF-007 | High | `FULL OUTER JOIN` emitted for MySQL | Hidden in the dropdown and rejected with a message |
| DEF-008 | Medium | Validator counted parentheses and keywords inside strings/comments | Strings and comments stripped first |
| DEF-009 | Medium | Corrupted `localStorage` crashed the Connections page | Guarded loader |
| DEF-010 | Medium | No Content-Security-Policy | Added (`connect-src 'none'`; must be relaxed when a backend is introduced) |
| DEF-011 | Medium | Import: `INSERT … VALUES` without columns, `ALTER TABLE … FOREIGN KEY`, composite/table-level PKs, backtick or schema-qualified names, `;` inside strings | All handled |
| DEF-012 | Medium | NL gaps: `sal>50k`, direction phrasing, highest/lowest, group without aggregate, several aggregates, sort by aggregate, "only X and Y" columns, DISTINCT, negation (`exclude … below 1000`), "do not include NULL", `Tyler in name`, `employees in HR`, status words, vague-term clarification, follow-up merging | Implemented; ambiguous terms now produce "Needs clarification" notes instead of silently returning a plain SELECT |

## 4. Defects and gaps still open

| ID | Sev | Item | Note |
|---|---|---|---|
| DEF-013 | High | Chained dependent instructions (completed orders → revenue per customer → classify → filter Premium) return only the first steps | Needs a multi-step planner with CTEs |
| DEF-014 | High | No SQL parser / AST | Largest architectural gap |
| DEF-015 | High | Imported rows are stored in one global slot, so importing a second file replaces the first file's rows | Code inspection; not covered by a test yet |
| DEF-016 | Medium | CASE not usable in WHERE / ORDER BY / aggregates | |
| DEF-017 | Medium | No SEMI/ANTI joins, no multi-column ON | |
| DEF-018 | Medium | XML and Excel import missing; CSV import splits on commas (breaks quoted fields); CSV columns are all text | Code inspection |
| DEF-019 | Medium | Exports limited to SQL/JSON; project export omits row data | |
| DEF-020 | Medium | Generated `t.column` references are not identifier-quoted, so reserved-word column names can break | |
| DEF-021 | Medium | **Format SQL** collapses whitespace, so a `--` comment can swallow the rest of the query | Code inspection |
| DEF-022 | Medium | `crypto.randomUUID()` needs a secure context; app would fail to load on plain `http://` hosts | Code inspection |
| DEF-023 | Low | Interpreter cannot yet resolve `in <value>` to a column when several columns could match; it guesses and says so | |
| DEF-025 | Medium | Grouping by a related table picks the id column (`department_id`) instead of the readable name column | Only descriptive text columns get a bonus when a value is present |
| DEF-024 | Blocked | Execution, result equivalence, transactions, procedures against real engines | No engine in this environment |

## 5. SQL accuracy samples (generated, not executed)

| Instruction | Generated SQL (PostgreSQL) |
|---|---|
| `Find all employees with salary greater than 50000, group them by department, calculate average salary, count employees, and sort by average salary descending` | `SELECT j1.department_id, AVG(t.salary) AS avg_salary, COUNT(*) AS record_count FROM "employees" t JOIN "departments" j1 ON t.department_id = j1.department_id WHERE t.salary > 50000 GROUP BY j1.department_id ORDER BY avg_salary DESC` (correct and valid, but it groups by the id; the readable `department_name` would be friendlier, see DEF-025) |
| `orders between march 8 to last day of may 2025 if march then march sales then april then april sales else may` | `SELECT t.*, CASE WHEN EXTRACT(MONTH FROM t.order_date) = 3 THEN 'march sales' WHEN … = 4 THEN 'april sales' ELSE 'may' END AS case_result FROM "orders" t WHERE t.order_date >= '2025-03-08' AND t.order_date < '2025-06-01'` |
| `exclude orders below 1000` | ``SELECT * FROM "orders" t WHERE t.total_amount >= 1000` (column assumed; the review step says so) |
| `top 5 employees` on SQL Server / Oracle | `ORDER BY (SELECT NULL) OFFSET 0 ROWS FETCH NEXT 5 ROWS ONLY` / `FETCH FIRST 5 ROWS ONLY` |

## 6. Performance (Node, headless; not browser measurements)

| Test | Result |
|---|---|
| Interpret + plan on 500 tables × 20 columns | about 30 ms per query |
| Type-ahead over 10,000 columns | about 7 ms per keystroke |
| Import of 10,000 INSERT rows | about 30 ms |
| Validate a 5,000-line SQL text | about 1 ms |

Not measured: browser memory and UI responsiveness, 100,000 to 1,000,000 rows, 1,000-line procedures, query execution time.

## 7. Security

- **Fixed:** value injection (IN/BETWEEN), identifier quote escaping, LIKE wildcards, corrupted storage, missing CSP.
- **Verified safe:** HTML output escaping; a stacked statement typed into a natural-language instruction is never emitted.
- **Not applicable / not testable:** authentication, authorization, credential storage (the app stores only connection profile names and URLs), file-upload abuse beyond size, execution timeouts. Do not store secrets in connection profiles.
- **Open:** DEF-020, DEF-021.

## 8. Phases not performed

Phase 13 (UI click-through and mobile sizes), Phase 10 (execution per dialect), Phase 14 (full end-to-end including execution and export round-trip), and the 1M-row stress test could not be run here. Phases 4–9, 11 and 12 were covered as far as the app's features exist.

## 9. Final assessment

**NOT READY** for the platform described in the master prompt. **CONDITIONALLY READY** as a local, schema-driven SQL generator, provided that generated SQL is reviewed before use and the open items above are understood.

Recommended next steps, in order: DEF-015 (per-schema row storage), DEF-021 (formatter), DEF-014 (parser/AST), DEF-013 (multi-step planner), then a Playwright UI suite.

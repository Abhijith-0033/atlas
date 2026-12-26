# 0006: Dashboard analytics with a small SVG chart kit

Status: accepted

- All metrics are pure functions in `features/dashboard/analytics.ts` over non-deleted records, with tests. Each card and chart carries its own definition and a table view of the same numbers.
- Insights are rule-based and appear only when records support them. Nothing is estimated or generated.
- Charts use `shared/patterns/BarChart` (dependency-free SVG, token colors, per-bar titles) instead of Recharts to keep the mobile bundle small. Revisit if we need zoom, tooltips on touch, or many chart types; swapping is contained to `BarChart`.
- Task completion trends are not shown because tasks do not yet store a completion time. Adding `completedAt` is planned with the reports phase.
- CSV export neutralises spreadsheet formulas.

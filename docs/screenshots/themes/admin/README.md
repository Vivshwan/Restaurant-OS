# Admin theme verification

Playwright captured 102 screenshots across 26 pages and states in Microsoft Edge using an isolated restaurant fixture. Names describe the page or state, saved theme choice, and viewport width. Receipts and printable QR sheets use the paper palette in both captures. The long stock list uses a viewport capture at 390 px. The Low or out filter has its own capture.

Browser checks covered login and logout redirects, pre-hydration theme application, keyboard dismissal, live System updates, cross-tab persistence, and stable toggle sizing. Charts changed color while keeping their rendered SVG. The fixture also exercised the comments checkbox, inventory status filter, photo preview, confirmation dialog, and table creation toast. Saved-credential autofill and the operating system's own picker UI remain manual checks.

## Manual test list

1. Open a fresh session in Light and Dark operating system settings. Sign in and confirm the admin starts in Dark. Set each theme from the admin top bar and from the 390 px navigation drawer. Test Enter, arrow keys, Escape, and focus return.
2. Keep a customer tab and an admin tab open together. Switch themes, reload, sign out, and sign back in. Set System and change the OS appearance while both tabs are open. Check first paint, browser chrome, and whether the top bar stays in place.
3. On Dashboard, Reports, and Feedback, inspect the chart axes, hover targets, tooltips, and keyboard focus. Switch appearance with a chart open. Check that the strokes and bars change color and the chart remains in place. Use the custom date range and the comments checkbox.
4. Inspect Placed, Preparing, Served, Completed, Paid, and Unpaid orders. Open order details and a cancellation confirmation. Dismiss each by keyboard and confirm the prior control regains focus. Check row hover, sticky headings, and horizontal scroll in Order history.
5. Open all six Inventory tabs. Compare Low and Out labels with OK, choose a recipe, and inspect the reorder list. In Menu, switch tabs, flip an availability switch on a test dish, and select an image file. Check the file picker, image preview, disabled controls, and any toast.
6. Check saved-credential autofill and text selection in the browser. Enable reduced motion and inspect a loading state. Open a table QR, check its white quiet zone, and compare Print Preview for the QR sheet and a receipt under both preferences.
7. Review AI Insights with a cached result and an empty period. Exercise regeneration in a configured test environment if the AI integration is part of the release check.

## Changed files

Paths are relative to the repository root. Each screenshot follows the page, theme, and width naming pattern above.

| Files | Change |
| --- | --- |
| `package.json`, `scripts/check-colors.mjs`, `scripts/check-contrast.ts` | Gate production builds on the color audit and check both admin palettes and their chart, status, selection, and focus pairs. |
| `docs/DESIGN.md`, `docs/screenshots/themes/admin/` | Document the current tokens, contrast, review checklist, verification, and captures. |
| `src/app/globals.css`, `src/components/shared/theme-script.tsx`, `src/components/shared/theme-toggle.tsx`, `src/components/shared/home-navigation-drawer.tsx` | Share theme colors across routes, update browser chrome, style native and print elements, and reuse keyboard dismissal in both drawers. |
| `src/components/admin/admin-shell.tsx`, `src/components/admin/navigation.tsx`, `src/components/admin/live-indicator.tsx`, `src/components/admin/section-card.tsx` | Theme the shell, active navigation, and section icons. Add the shared picker to the top bar and drawer and fit the sync indicator on mobile. |
| `src/components/admin/chart-style.ts`, `src/components/admin/dashboard-sales-chart.tsx`, `src/components/admin/sales-charts.tsx`, `src/components/admin/feedback-charts.tsx`, `src/components/admin/kpi-tile.tsx`, `src/components/admin/sales-report.tsx` | Use theme tokens for chart strokes, bars, area fills, axes, cursors, tooltips, sparklines, and report bars. |
| `src/components/admin/admin-table.tsx`, `src/components/admin/live-order-board.tsx`, `src/components/admin/order-detail-drawer.tsx`, `src/components/admin/order-receipt-actions.tsx`, `src/components/admin/confirm-archive.tsx`, `src/components/admin/confirm-delete.tsx` | Theme sticky rows, order columns, receipts and detail links, and give dense action buttons larger targets. |
| `src/components/admin/table-manager.tsx`, `src/app/(admin)/admin/tables/print/print.module.css` | Theme table actions and use paper tokens for the printable QR tiles. |
| `src/components/admin/menu-manager.tsx`, `src/components/admin/menu-editor.tsx`, `src/components/admin/menu-choices-editor.tsx` | Theme photo upload and menu controls, maintain switch contrast, and adjust the dialog trigger sizes. |
| `src/components/admin/inventory/ledger.tsx`, `src/components/admin/inventory/recipes.tsx`, `src/components/admin/inventory/reorder.tsx`, `src/components/admin/inventory/reorder-print.css`, `src/components/admin/inventory/shared.tsx`, `src/components/admin/inventory/stock.tsx`, `src/components/admin/inventory/transactions.tsx` | Use semantic selections, focus rings, link and quantity colors, and monochrome reorder print styles. |
| `src/app/(admin)/admin/dashboard/page.tsx`, `src/app/(admin)/admin/orders/history/page.tsx`, `src/app/(admin)/admin/reports/page.tsx`, `src/app/(admin)/admin/insights/page.tsx`, `src/components/admin/insights-panel.tsx`, `src/app/(admin)/admin/feedback/page.tsx` | Theme page accents, stars, the date range and period controls, and insight cards. |
| `src/components/ui/badge.tsx`, `src/components/ui/tabs.tsx`, `src/components/ui/input.tsx`, `src/components/ui/switch.tsx`, `src/components/ui/sonner.tsx` | Use semantic information chips and selection colors, readable file and switch controls, and the active theme for toasts. |

The color guard permits the palette definition, the browser chrome startup values, the Razorpay brand accent, the PDF renderer's black ink, and the supplied logo artwork. The QR encoder supplies a black image with a white quiet zone.

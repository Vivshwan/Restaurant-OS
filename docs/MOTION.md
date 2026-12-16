# Stage 1 motion

Set `motion.enabled` in `src/config/theme.ts` to turn motion off at the application level. Customer interactions use `useMotionSafe` for JavaScript effects. The provider respects the system preference, and CSS respects both the system preference and the application setting. All essential content and action labels render in their final state in reduced-motion mode.

## Review rules

- Use motion to clarify a state change, acknowledge an action, or guide attention on first view. Keep the headline, hero image, and prices readable at first paint.
- Use transforms and opacity. Use Motion layout projection to move neighboring items and reserve space for changing numbers. Use color transitions only on specific borders, focus rings, and the home header. The confirmation and payment check marks use a normalized SVG path.
- Tokens are 100, 160, 240, 400, and 700 ms. Keep interactions within 120–320 ms, with 180 ms for customer route fades. The hero may take up to 700 ms. Use the entrance ease-out, exit ease-in, or gentle spring from `src/lib/motion.ts`. Typical movement is 8 or 16 px. Stagger at 60 ms and cap the effect at eight items.
- Use stable entity IDs for lists. Use `initial={false}` for existing content and presence groups. Tie menu entrances to a filter action and order progress to a status change. Avoid using poll timestamps, object identity, or array indices as animation keys.
- Keep reduced motion immediate. New movement, layout projection, decorative particles, timer loops, and shake are disabled. Keep focus restoration and keyboard access intact. Scale inner visuals where needed to preserve a 44 px target.
- Check loading and error states, repeat taps, keyboard focus, both themes, reduced motion before load, the global switch, and repeated polls. Check layout shifts and the route’s initial JavaScript after changes.

## Audit

The project used a CSS `landing-reveal` fade, a shared `skeleton-shimmer` pseudo-element, Tailwind spin and pulse utilities, Radix primitives for dialogs and sheets, and component-level CSS transitions. Recharts and Sonner also ship their own animation behavior. Neither `tailwindcss-animate` nor `tw-animate-css` was installed or configured. The home hero and auth card previously shared an opacity-zero entrance.

Motion for React uses the `motion` package, `motion/react`, and `motion/react-m`. The home provider uses strict `LazyMotion` with `domAnimation`. The menu loads `domMax` asynchronously for shared layout and list projection. The customization sheet uses pointer capture for dragging. The fly-to-cart thumbnail and 24-particle confetti burst load on demand. [LazyMotion documentation](https://motion.dev/docs/react-lazy-motion)

## Screen inventory and manual checks

| Screen | Motion and checks |
| --- | --- |
| Home | Watch the hero copy settle, the photo frame and glow finish, and the primary button sweep once. Scroll to the feature and dish cards. Check hover on a mouse, press feedback, the sticky header, and drawer Escape and focus return. |
| Login and signup | Check card entrance, password reveal, focus rings, invalid credentials, a failed request, and a successful redirect. Error copy is announced politely. |
| Welcome and verification | Check the welcome action glow, sending and resending, the phone-to-code slide, code entry and paste, invalid-code shake, resend ring, and verification success. |
| Menu | Navigate categories by keyboard and touch. Search and use Veg only, including a search with no results. Add an item and check the quantity morph, count, total, cart bar, and fly-to-cart effect. Confirm larger lists animate at most the first 12 visible dishes. |
| Customization | Check press, checkmarks, required-choice feedback, and live total. Drag down from the title. Check Escape, close, and the dialog’s focus return. |
| Cart and review | Adjust quantities, edit and remove lines, review totals, and check the order progress indicator and pending button state. Remove the final item and confirm the cart bar exits. |
| Confirmation and order status | Check the seal, drawn check, thank-you entrance, and one confetti burst per order per tab. Run at least two polls with an unchanged status. Then change to Preparing and Served and check the progress line and Preparing toast. |
| Payment and feedback | Use test payment credentials. Confirm the paid state, success banner and drawn check, sequential star fill, and thank-you fade. |
| Navigation, loading, and errors | Use Back and Forward on customer routes and check scroll restoration. Check skeleton shimmer and content positioning under a slow network. Check that empty and error illustrations move with the associated text already visible. |

The underlying prices, status descriptions, form labels, and calls to action stay readable. Routine content, controls without a meaningful state change, and existing dishes on refresh have no entrance animation. Pending indicators use text plus a single spin so they remain apparent without an additional loop. The live order pulse is limited to Preparing.

| Stage 1 screen | Final motion timings and purpose |
| --- | --- |
| Home | Hero copy settles over 280 ms, its image frame and glow enter over 420 ms, and the primary action sweeps once over 320 ms. Lower sections reveal over 160 ms with 60 ms staggering, capped at eight items. |
| Login, signup and verification | The form settles in 240 ms. Verification steps slide over 240 ms and invalid input shakes for 280 ms. The welcome glow repeats every 2.4 seconds until the action is taken. |
| Customer menu, customization and cart | Press and quantity responses take 160 ms. Dish repositioning, the cart bar and the customization sheet settle in 240 ms. The add-to-cart thumbnail travels for 450 ms. Totals tween in their reserved space over 240 ms. |
| Order confirmation and status | The confirmation seal and title settle in 240 ms, the drawn check takes 280 ms, and the one-time celebration lasts 1.2 seconds. Status progress advances over 240 ms. |
| Payment, feedback and customer navigation | Payment feedback enters over 240 ms. Rating stars fill over 160 ms with 40 ms staggering. Page entrances fade in 180 ms. Skeletons shimmer while content loads. |

## Verification setup

The production comparison uses three cache-disabled Playwright Chromium runs per route, a 390 × 844 mobile viewport, 2× device scale, and 4× CDP CPU throttling. The home and authenticated menu use matching isolated PostgreSQL fixtures. JavaScript size counts unique Next.js scripts observed at startup, including async layout features fetched during the observation window. Encoded bytes come from the browser's resource timing entries. TBT is the sum of long-task time above 50 ms after first contentful paint during that window.

### Production measurements

Times are medians in milliseconds. JavaScript sizes are bytes. Encoded size is the resource payload as delivered by the local server, excluding HTTP headers.

| Route | Decoded JS before → after | Encoded JS before → after | FCP before → after | LCP before → after | CLS before → after | TBT before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 629,644 → 734,562 (+104,918) | 193,765 → 233,540 (+39,775) | 272 → 256 | 704 → 256 | 0 → 0 | 0 → 0 |
| Menu | 769,173 → 938,710 (+169,537) | 235,825 → 296,783 (+60,958) | 540 → 552 | 540 → 552 | 0 → 0 | 3 → 18 |

The menu’s measured median LCP rose 12 ms. The baseline ranged from 256 to 592 ms and the final build from 248 to 588 ms, so this sample does not establish whether menu LCP changed. CLS was zero in all six runs on each route. No Lighthouse score was collected. Playwright supplied the timing measurements.

The browser suite accepts `E2E_TABLE_PATH` for a seeded menu and `E2E_POLL_ORDER_PATH` for an unpaid order in Preparing. With mock OTP at entry, use test numbers controlled by the fixture. `E2E_MOTION_REDUCED_PHONE` and `E2E_MOTION_SECOND_PHONE` can be distinct from `E2E_OTP_PHONE` so the tests can run without colliding with the resend cooldown. `E2E_CUSTOMIZABLE_DISH` enables the drag check. The order smoke test locates the created card by its order reference because the board appends the masked phone to the guest name.

## Changed files

- `docs/MOTION.md`
- `package-lock.json`
- `package.json`
- `src/app/(customer)/layout.tsx`
- `src/app/(customer)/r/[restaurantId]/table/[tableId]/order/[orderId]/feedback/page.tsx`
- `src/app/(customer)/r/[restaurantId]/table/[tableId]/order/[orderId]/page.tsx`
- `src/app/(customer)/r/[restaurantId]/table/[tableId]/order/[orderId]/template.tsx`
- `src/app/(customer)/r/[restaurantId]/table/[tableId]/template.tsx`
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/app/motion.css`
- `src/app/page.tsx`
- `src/components/customer/bill-totals.tsx`
- `src/components/customer/cart-checkout.tsx`
- `src/components/customer/checkout-steps.tsx`
- `src/components/customer/customer-menu.tsx`
- `src/components/customer/dish-card.tsx`
- `src/components/customer/feedback-form.tsx`
- `src/components/customer/fly-to-cart.ts`
- `src/components/customer/item-customizer.tsx`
- `src/components/customer/order-celebration.tsx`
- `src/components/customer/order-confetti.ts`
- `src/components/customer/order-progress.tsx`
- `src/components/customer/payment-checkout.tsx`
- `src/components/customer/phone-verification.tsx`
- `src/components/customer/quantity-stepper.tsx`
- `src/components/shared/animated-number.tsx`
- `src/components/shared/auth-form.tsx`
- `src/components/shared/drawn-check.tsx`
- `src/components/shared/empty-state.tsx`
- `src/components/shared/error-state.tsx`
- `src/components/shared/home-entrance.tsx`
- `src/components/shared/home-header.tsx`
- `src/components/shared/home-hero-image.tsx`
- `src/components/shared/home-navigation-drawer.tsx`
- `src/components/shared/home-shell.tsx`
- `src/components/shared/loader.tsx`
- `src/components/shared/motion-layout.ts`
- `src/components/shared/motion-provider.tsx`
- `src/components/shared/motion-reveal.tsx`
- `src/components/shared/motion.tsx`
- `src/components/shared/page-transition.tsx`
- `src/components/shared/use-motion-safe.ts`
- `src/components/ui/sheet.tsx`
- `src/config/theme.ts`
- `src/lib/motion.ts`
- `tests/e2e/motion.spec.ts`
- `tests/e2e/order.smoke.spec.ts`

## Stage 2 admin rules

- Use 120 ms for feedback and focus-adjacent effects, 180 ms for entrances and layout projection, and 220 ms for charts and KPI values. Ordinary entrances travel at most 6 px. The sidebar and order columns cover the actual distance between their layouts.
- Keep initial row motion to the first ten rows per list, 40 ms apart. Preserve the table, card and control keys across refreshes. Animate additions, removals and state changes using stable IDs and status values. Poll timestamps and response identity have no presentation effect on their own.
- Use transform and opacity for effects. A switch cross-fades the active track above the inactive track, the dashboard map cross-fades status layers, and stock bars scale around the left edge. Flagged dish disclosures use the grid-rows exception to give details a smooth open and close.
- Keep the only recurring effects on the live signal and skeletons. A new order gets a 1.5-second gold fade. The report and feedback plot transitions may take 300 ms after an explicit date or period action.
- Keep motion decorative. Use `useMotionSafe` for JavaScript layout and number animation. CSS honors reduced motion and the application switch. Focus rings, route scroll restoration, dialog focus return, input hit areas, order alerts and final values remain available immediately.

## Final admin animation inventory

| Screen | What moves, duration and purpose |
| --- | --- |
| Shell | The active item projects between sidebar links in 180 ms. The grid changes once, then the backdrop and divider transition with transforms over 180 ms. Text takes its final width immediately. The mobile drawer enters 6 px with a fade over 180 ms. A changed Orders count bumps for 120 ms. Page content fades for 120 ms on path changes and keeps its wrapper mounted. |
| Dashboard | KPI values tween from zero and between distinct values over 220 ms. The sparkline and sales area reveal over 220 ms on the initial view. Status layers on the table map cross-fade over 120 ms. The live icon pulses every 3 seconds and its relative time uses reserved width. The attention card enters for 180 ms when an attention item appears. |
| Orders board | New Placed cards enter in 180 ms and retain their top-of-column position across polls. The gold layer fades over 1.5 seconds. Cards project between status columns and neighboring positions in 180 ms, with a 180 ms settling highlight or removal fade. Elapsed time cross-fades to the warning color after 15 minutes. Status buttons enter the saving label in 120 ms while the existing request is pending. |
| Tables | The first ten cards enter over 180 ms with 40 ms staggering. Added and removed tables use a short entrance or exit and neighboring position projection. |
| Menu management | Dish, category and archived rows use a 180 ms entrance with the first ten staggered 40 ms. Removal fades while the remaining rows close the gap. Reinsertion uses the short entrance. Availability track and thumb respond in 120 ms. |
| Inventory | Stock, recipes, transactions, ledger and reorder rows use the capped 180 ms entrance. Stock archive, restore and delete use row presence when the list stays mounted. The stock bar fill responds in 180 ms, with the reorder level halfway along its visual track. Low and out badges pulse once per ingredient and status in 220 ms. |
| Order history and feedback | The first review and history rows use the capped entrance. Feedback stars fill once with a 120 ms fade and a 40 ms stagger. Date changes can reveal the feedback series over 300 ms. Pagination and review filters leave already-seen rows still. |
| Sales reports | KPI values use a 220 ms count-up. Area and bar series reveal over 220 ms on first view and 300 ms for an explicit date or period change. Chart axes, tooltips and labels stay readable while data loads. |
| AI insights | Skeletons shimmer while generating. The button gives a single 180 ms progress cue and shows the pending label for the request. New cards fade over 180 ms, staggered 40 ms. Flagged dish details use a 180 ms grid disclosure. |
| Shared admin controls | Controls fade their press and hover feedback over 120 ms. Native dialogs, alert dialogs and sheets keep their Radix keyboard and focus semantics and enter with a 180 ms effect. Toasts use a 180 ms slide and fade. |

The Recharts path and rectangle interpolators stay disabled to keep chart motion on transform and opacity. Axes, chart filters, inventory filtering, theme changes, print routes, and identical poll results remain still. Loading and error copy, focus rings, and dialog dismissal take effect immediately. When a whole table leaves the screen in favor of an empty state, its replacement follows the existing rendering boundary.

## Admin manual test list

1. On desktop and a tablet viewport, open the dashboard and toggle the sidebar several times at 4× CPU. Check the active highlight between sections, focus on the toggle, scrolling near the bottom, and Back and Forward restoration. On a phone viewport, open the drawer, use Tab and Escape, and confirm focus returns to its trigger.
2. Watch three dashboard refreshes. Change one KPI, a table status, and one attention item on a test fixture. Check that only the changed presentation responds and that the elapsed sync label holds its width.
3. Use 20 live orders. Observe two identical polls, add a Placed order while near the top and again with a column scrolled, move a card with a button and by a poll, then cancel a fixture order. Check position continuity, the gold fade, pending feedback, keyboard order, and the existing toast, mute and sound behavior.
4. On a test fixture, archive, restore and delete menu and inventory entries. Toggle availability, change a stock quantity, and move a stock badge into LOW and OUT. Search and switch tabs. Check the first ten rows, focus return after confirmation, and immediate touch feedback.
5. Open history and feedback. Change pages and filters. Switch the report period, apply dates, and try Back. Generate and regenerate insights with a slow request, then expand and collapse flagged dish details with the keyboard.
6. Repeat the dashboard and queue with reduced motion set before loading. Change the theme during normal use and verify it triggers no new motion. Check both themes and print previews.

Run the browser suite against an isolated seeded database. The admin Playwright coverage uses the seeded sign-in and intercepts the active-orders response to add, move and remove synthetic cards. It checks DOM identity across polls, movement after an insertion above an existing card, and reduced motion on both admin routes.

## Stage 2 production measurements

Lighthouse 13.8.0 used authenticated production builds of commit `13773b2` and Stage 2, Chrome's mobile configuration, and 4× DevTools CPU throttling. The isolated database held 20 active orders and six completed paid orders. The table reports one successful run per route and revision. Scores are out of 100 and TBT is rounded to the nearest millisecond.

| Route | Performance before → after | CLS before → after | TBT before → after |
| --- | ---: | ---: | ---: |
| Dashboard | 73 → 74 | 0.00003 → 0.00072 | 1,375 → 1,629 ms |
| Orders board | 85 → 84 | 0.00003 → 0.00003 | 587 → 406 ms |

The dashboard recorded 254 ms more blocking time. The orders board recorded 181 ms less blocking time and one point lower on the overall score. These single runs capture the observed changes without isolating run-to-run variance.

The sidebar check used a 1440 × 900 Chrome viewport with 4× CPU throttling. The backdrop passed through intermediate widths in both directions, and the toggle kept focus. The dashboard still produced a 200 ms main-thread frame gap during one collapse sample, so the trace does not establish smooth frame delivery under throttling.

## Stage 2 changed files

- `docs/MOTION.md`
- `src/app/(admin)/admin/dashboard/page.tsx`
- `src/app/(admin)/admin/feedback/page.tsx`
- `src/app/(admin)/admin/orders/history/page.tsx`
- `src/app/(admin)/admin/reports/page.tsx`
- `src/app/motion.css`
- `src/components/admin/admin-chart-motion.tsx`
- `src/components/admin/admin-rows.tsx`
- `src/components/admin/admin-shell.tsx`
- `src/components/admin/dashboard-motion.tsx`
- `src/components/admin/dashboard-sales-chart.tsx`
- `src/components/admin/feedback-charts.tsx`
- `src/components/admin/insights-panel.tsx`
- `src/components/admin/inventory/shared.tsx`
- `src/components/admin/inventory/stock.tsx`
- `src/components/admin/kpi-tile.tsx`
- `src/components/admin/live-indicator.tsx`
- `src/components/admin/live-order-board.tsx`
- `src/components/admin/menu-list-table.tsx`
- `src/components/admin/menu-manager.tsx`
- `src/components/admin/navigation.tsx`
- `src/components/admin/sales-charts.tsx`
- `src/components/admin/sales-report.tsx`
- `src/components/admin/table-manager.tsx`
- `src/components/shared/animated-number.tsx`
- `src/components/shared/page-transition.tsx`
- `src/components/ui/dialog.tsx`
- `src/components/ui/sheet.tsx`
- `src/components/ui/switch.tsx`
- `src/lib/motion.ts`
- `tests/e2e/admin-motion.spec.ts`

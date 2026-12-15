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

# Stage 1 theme verification

Playwright captured 94 screenshots across 24 screens and states using an isolated restaurant fixture in Microsoft Edge. Files are named by screen, selected theme, and viewport width in pixels. The verification-code banner is masked. The success screen uses a locally seeded paid order.

### Browser coverage

- At 390 px and 1344 px, the public, auth, customer, and fallback screens fit the viewport in Light and Dark. The mobile drawer has its own 390 px pair.
- Fresh sessions started in Dark under both OS preferences. The saved choice applied before client hydration and after reload, and System followed live OS changes. Keyboard tests checked the arrow keys and Escape in the theme picker. Browser theme color and native color scheme followed the current theme.
- Screens cover the signed-out welcome, demo OTP, filters and an empty result, dish options, cart and review, order status, payment retry, successful payment, feedback and its confirmation, toast, loading, receipt, and missing routes. A customer order was placed in the isolated fixture. The payment error capture blocks the Razorpay script. A checkout stub verified the gold accent, and the successful-payment capture uses the seeded cash receipt. A gateway transaction remains a manual test.
- Receipt print preview used black on white under either preference. The PDF endpoint returned a PDF. The QR encoder produced black modules inside a four-module white quiet zone.

The completed-order header is the tightest layout at 390 px. It places the table chip beneath the restaurant name when the completion badge and theme picker are present.

The [design guide](../../DESIGN.md) contains the two palettes, the complete contrast table, and the manual test list.

## Initial color audit

Tailwind 4.3.5 was already installed. The root CSS used an older green palette, the guest palette was injected from `brand.ts`, and admin set its own dark values. Counts below are literal color occurrences in source, including multiple values on one line.

| Area | Matches | Findings |
| --- | ---: | --- |
| Global CSS and root metadata | 42 | Root, admin, and print colors and a fixed browser theme color |
| Brand configuration | 16 | Inline dark guest palette |
| Auth, shared UI, and customer screens | 8 | Radial gradients, two shadows, a mask stop, a dialog backdrop, and a white button foreground |
| Receipts and PDF | 4 | Paper, ink, and a fixed gray edge |
| Admin and admin print | 10 | Shadow, print colors, and document styles |

Recharts already used semantic CSS variables. Sonner applied the guest palette only on the table entry route, and Razorpay checkout had no explicit accent in its options.

## Files changed

| Files | Change |
| --- | --- |
| `package.json`, `scripts/check-contrast.ts` | Add the contrast command and validate the CSS tokens and browser chrome colors. |
| `src/config/theme.ts` | Define the supported theme choices, default, storage key, and browser chrome colors. |
| `src/app/globals.css` | Define the two semantic palettes, Tailwind dark variant, paper and print rules, theme transitions, and guest skeleton shimmer. |
| `src/app/layout.tsx`, `src/app/global-error.tsx`, `src/components/shared/theme-script.tsx` | Apply the theme before paint and keep the browser chrome color in sync. |
| `src/components/shared/theme-toggle.tsx`, `src/components/ui/sonner.tsx`, `src/components/ui/button.tsx` | Add the keyboard-accessible theme picker, theme-aware toasts, and a semantic destructive-button foreground. |
| `src/config/brand.ts` | Use the existing dining photo for auth, centralize the fixed Razorpay accent, and remove the old inline palette. |
| `src/app/page.tsx`, `src/components/shared/home-shell.tsx`, `src/components/shared/home-navigation-drawer.tsx`, `src/components/shared/home-hero-image.tsx`, `src/components/shared/home-mark.tsx` | Theme the homepage, header, mobile navigation, image frame, crest alternative, cards, and footer. |
| `src/app/(auth)/layout.tsx`, `src/components/shared/auth-header.tsx`, `src/components/shared/auth-background.tsx`, `src/components/shared/auth-form.tsx` | Theme the auth backdrop, header, card, text, and controls. |
| `src/app/(customer)/error.tsx`, `src/app/(customer)/not-found.tsx`, `src/components/shared/public-problem.tsx`, `src/components/shared/public-shell.tsx`, `src/components/shared/skeleton.tsx` | Use theme tokens in fallback screens and identify guest skeletons for reduced-motion-aware shimmer. |
| `src/app/(customer)/r/[restaurantId]/table/[tableId]/page.tsx`, `src/components/customer/guest-theme.tsx`, `src/components/customer/table-header.tsx`, `src/components/customer/table-chip.tsx`, `src/components/customer/phone-verification.tsx` | Theme the table banner, header and chip, verification controls, and customer shell. |
| `src/components/customer/customer-menu.tsx`, `src/components/customer/dish-card.tsx`, `src/components/customer/dish-image.tsx`, `src/components/customer/veg-marker.tsx`, `src/components/customer/active-order-banner.tsx` | Theme offers, cards, placeholders, dietary markers, and the active-order banner. |
| `src/components/customer/item-customizer.tsx`, `src/components/customer/quantity-stepper.tsx`, `src/components/customer/cart-checkout.tsx`, `src/components/customer/checkout-steps.tsx`, `src/components/customer/bill-totals.tsx` | Theme customization and cart dialogs, quantity controls, checkout progress, and totals. |
| `src/app/(customer)/r/[restaurantId]/table/[tableId]/order/[orderId]/page.tsx`, `src/app/(customer)/r/[restaurantId]/table/[tableId]/order/[orderId]/feedback/page.tsx`, `src/components/customer/order-header.tsx`, `src/components/customer/order-progress.tsx`, `src/components/customer/payment-checkout.tsx`, `src/components/customer/feedback-form.tsx` | Theme order tracking, payment, status icons, and the feedback form. Use fixed gold for the Razorpay widget. |
| `src/components/receipt/receipt-page.tsx`, `src/components/receipt/receipt-states.tsx`, `src/components/receipt/receipt-toolbar.tsx`, `src/components/receipt/receipt.module.css` | Apply the paper palette to receipts, their toolbar, and their fallback states. |
| `docs/DESIGN.md`, `docs/screenshots/themes/` | Record the palette, measured contrast, manual checks, and browser captures. |

## Fixed colors

- Palette literals live in `globals.css`. The startup browser chrome colors in `theme.ts` are checked against that palette.
- Razorpay takes a literal brand gold value through its checkout options. The crest artwork retains its original gold on navy.
- Paper and print use fixed black and white. The PDF renderer and QR generator do their own rendering. The existing QR encoder supplies a white quiet zone around its black modules.
- The existing admin shell and admin print styles retain their scoped colors for this stage.

# Restaurant-OS design system

## App themes

Tailwind 4 uses a class-based dark variant. The first visit defaults to Dark. Light, Dark, and System preferences persist under `restaurant-os-theme`. System follows live operating system changes. An inline head script sets the theme class and browser chrome color before the first paint. Both palettes retain the navy and gold identity. Light uses warm ivory, white, soft cream, and bronze for readable accent text. Gold fills carry navy-black text.

### Palette

Use `border` or `input` for control boundaries and `border-subtle` for decorative dividers. Use textual labels and distinct icons for dietary and order statuses. Reserve decorative gold and translucent glows for ornament. The available crest is baked into a dark tile in `logo.png`. Keep that dark backing in both themes and use the current-color shield-and-utensils mark on the public site. Auth uses the dining photo with a navy overlay in dark and a light ivory wash in light. Receipt routes and print output use monochrome paper colors. QR images preserve the encoder's white tile and four-module quiet zone.

| Token | Light | Dark |
| --- | --- | --- |
| `background` | `#FAF6ED` | `#101419` |
| `foreground` | `#192433` | `#F1EEE6` |
| `surface` | `#FFFFFF` | `#151C24` |
| `surface-raised` | `#F3EBDC` | `#202934` |
| `border` | `#866C46` | `#907544` |
| `border-subtle` | `#D6C6AB` | `#56482C` |
| `muted` | `#F3EBDC` | `#202934` |
| `muted-foreground` | `#4E5661` | `#B4BDC7` |
| `primary` | `#D7AE46` | `#D7AE46` |
| `primary-hover` | `#E3BD62` | `#E3BD62` |
| `primary-foreground` | `#19160D` | `#19160D` |
| `accent-text` | `#704B16` | `#E3BD62` |
| `decorative-gold` | `#E3BD62` | `#E3BD62` |
| `ring` | `#78531C` | `#E3BD62` |
| `input` | `#866C46` | `#907544` |
| `success` | `#205C3D` | `#80D8A2` |
| `warning` | `#704B16` | `#E3BD62` |
| `danger` | `#982F38` | `#FFA39A` |
| `destructive-foreground` | `#FFFFFF` | `#19160D` |
| `info` | `#2F537C` | `#9DCAFF` |
| `veg` | `#205C3D` | `#80D8A2` |
| `non-veg` | `#982F38` | `#FFA39A` |
| `success-subtle` | `#E4F2E9` | `#19352A` |
| `warning-subtle` | `#F6EAD1` | `#342B1B` |
| `danger-subtle` | `#F9E6E5` | `#3C2528` |
| `info-subtle` | `#E6EFFA` | `#1C3045` |
| `overlay` | `#192433A6` | `#080B10C9` |
| `glow` | `#A3691629` | `#D7AE4626` |
| `glow-soft` | `#A3691614` | `#E3BD6214` |
| `auth-overlay` | `#FAF6EDB3` | `#101419CC` |
| `crest-surface` | `#101419` | `#101419` |
| `paper` | `#FFFFFF` | `#FFFFFF` |
| `print-ink` | `#000000` | `#000000` |
| `chart-1` | `#704B16` | `#E3BD62` |
| `chart-2` | `#205C3D` | `#80D8A2` |
| `chart-3` | `#2F537C` | `#9DCAFF` |
| `chart-4` | `#982F38` | `#FFA39A` |
| `chart-5` | `#663C8C` | `#D8B1FA` |
| `admin-active` | `#704B16` | `#E3BD62` |
| `chart-guide` | `#777486` | `#738194` |

### Checked contrast

Run `npm run check:contrast` to calculate ratios using the actual CSS token values. Normal text uses a 4.5:1 threshold and UI boundaries and non-text icons use 3:1. Values below are ratios to one.

| Foreground / background | Minimum | Light | Dark |
| --- | ---: | ---: | ---: |
| `foreground` / `background` | 4.5 | 14.51 | 15.94 |
| `foreground` / `surface` | 4.5 | 15.65 | 14.80 |
| `foreground` / `surface-raised` | 4.5 | 13.21 | 12.68 |
| `muted-foreground` / `background` | 4.5 | 6.89 | 9.72 |
| `muted-foreground` / `surface` | 4.5 | 7.43 | 9.03 |
| `muted-foreground` / `surface-raised` | 4.5 | 6.27 | 7.73 |
| `accent-text` / `background` | 4.5 | 7.19 | 10.32 |
| `accent-text` / `surface` | 4.5 | 7.76 | 9.58 |
| `accent-text` / `surface-raised` | 4.5 | 6.55 | 8.21 |
| `danger` / `background` | 4.5 | 6.96 | 9.64 |
| `danger` / `surface` | 4.5 | 7.50 | 8.96 |
| `danger` / `surface-raised` | 4.5 | 6.33 | 7.67 |
| `primary-foreground` / `primary` | 4.5 | 8.63 | 8.63 |
| `primary-foreground` / `primary-hover` | 4.5 | 10.09 | 10.09 |
| `destructive-foreground` / `danger` | 4.5 | 7.50 | 9.43 |
| `accent-text` / `warning-subtle` | 4.5 | 6.50 | 7.78 |
| `accent-text` / `info-subtle` | 4.5 | 6.68 | 7.52 |
| `success` / `success-subtle` | 4.5 | 6.83 | 7.74 |
| `warning` / `warning-subtle` | 4.5 | 6.50 | 7.78 |
| `danger` / `danger-subtle` | 4.5 | 6.24 | 7.37 |
| `info` / `info-subtle` | 4.5 | 6.83 | 7.91 |
| `veg` / `success-subtle` | 4.5 | 6.83 | 7.74 |
| `non-veg` / `danger-subtle` | 4.5 | 6.24 | 7.37 |
| `print-ink` / `paper` | 4.5 | 21.00 | 21.00 |
| `ring` / `background` | 3.0 | 6.38 | 10.32 |
| `ring` / `surface` | 3.0 | 6.88 | 9.58 |
| `ring` / `surface-raised` | 3.0 | 5.81 | 8.21 |
| `border` / `background` | 3.0 | 4.58 | 4.24 |
| `border` / `surface` | 3.0 | 4.94 | 3.93 |
| `border` / `surface-raised` | 3.0 | 4.17 | 3.37 |
| `input` / `background` | 3.0 | 4.58 | 4.24 |
| `input` / `surface` | 3.0 | 4.94 | 3.93 |
| `input` / `surface-raised` | 3.0 | 4.17 | 3.37 |
| `chart-1` / `surface` | 3.0 | 7.76 | 9.58 |
| `chart-2` / `surface` | 3.0 | 7.90 | 10.02 |
| `chart-3` / `surface` | 3.0 | 7.93 | 10.07 |
| `chart-4` / `surface` | 3.0 | 7.50 | 8.96 |
| `chart-5` / `surface` | 3.0 | 8.11 | 9.47 |

### Customer layouts

The welcome page puts the table number above the banner and verification form. The menu keeps search and category navigation above a single column of dish cards. Each card reserves a square photo slot and includes the dietary marker, price, and action. The fixed cart launcher appears after a dish is added. The customizer keeps size, extras, notes, quantity, and the live total together.

Use restaurant, table, and dish data from the database. Offers and ratings require a feature switch and real data. Missing media use designed fallbacks.

`PHONE_VERIFICATION_AT` defaults to `entry`. Set it to `checkout` to show the menu first and verify the guest when they place an order.

### Manual theme checks

1. At 390 px and 1344 px, open Home in a fresh browser profile with the OS set to Light, then Dark. The initial choice is Dark in both cases. Select System, switch the OS preference with the page open, and check that the page and native controls follow it.
2. Open Theme by keyboard in the public header, the mobile navigation drawer, both auth forms, and the customer headers. Use the arrow keys on the radio group, check the visible selection and focus ring, then press Escape to return focus to the trigger. Reload and navigate between routes to check the saved choice and first paint.
3. Use Login and Sign up with invalid entries to check focus and error visibility. On a test table, verify with OTP, search and filter the menu, open a customizable dish, edit quantities, and review the cart. Switch theme with the cart and modifier sheet open and check that entered values persist.
4. Open a test order, check its progress and payment status, and try payment through Razorpay test mode. Check paid and failed states, the rating controls, and a toast in both themes. Enable reduced motion and check the loading states.
5. View a receipt and its PDF after selecting each theme. Check Print Preview for black ink on white and verify that selecting a theme before opening the receipt still applies when returning to the order. Scan a table QR from its white tile with another device.

## The Corner Table admin

The admin shell uses the global palette and theme preference. The current section uses `admin-active` for its outline and label on `warning-subtle`. Use Newsreader for the wordmark and page titles and Instrument Sans for controls, dense rows, and chart labels. Use at least 12 px text and tabular numerals for counts and amounts. The sidebar expands at 1280 px, uses an icon rail from 768 px, and opens in a keyboard-accessible drawer below 768 px. Keep sticky headers and horizontal overflow inside the data table container.

| Role | Token pair | Light | Dark |
| --- | --- | ---: | ---: |
| Active navigation | `admin-active` / `warning-subtle` | 6.50 | 7.78 |
| Placed | `info` / `info-subtle` | 6.83 | 7.91 |
| Preparing or unpaid | `warning` / `warning-subtle` | 6.50 | 7.78 |
| Served, paid, or active | `success` / `success-subtle` | 6.83 | 7.74 |
| Out of stock or critical | `danger` / `danger-subtle` | 6.24 | 7.37 |
| Free or neutral | `muted-foreground` / `surface-raised` | 6.27 | 7.73 |
| Primary chart mark on page | `chart-1` / `background` | 7.19 | 10.32 |
| Primary chart mark on chart surface | `chart-1` / `surface` | 7.76 | 9.58 |
| Chart cursor on chart surface | `chart-guide` / `surface` | 4.54 | 4.33 |

Pair status labels with icons. Use the same status colors for order board accents and their matching chip backgrounds. Chart marks use `chart-1` and area fills use `chart-2` at low opacity. Decorative gridlines use `border-subtle`. Use `chart-guide` for the interactive cursor and the foreground tokens for labels and tooltips. Pass colors into Recharts as CSS variables and keep series animation disabled. Theme switching can then repaint the SVG in place.

The Dashboard uses IST business-day boundaries. Count orders by placement time and revenue by when payments were recorded as paid. Average ticket uses distinct paid orders. Compare to yesterday only when the prior value provides a baseline. The shell reports the time of the last successful active-order poll, while the Dashboard refreshes its server summary every 15 seconds while visible. QR cards and receipts use black text on white when printed.

### Adding colors

Use a semantic token in Tailwind classes, CSS, inline styles, and SVG props. Add a new token in `src/app/globals.css` only when an existing role cannot represent the new one. Define its light and dark values together, expose it through `@theme inline` where needed, record it in the palette above, and add the actual foreground and background pair to `scripts/check-contrast.ts`. Component code always uses tokens. Hex literals belong in the palette or in the explicit allowlist for browser chrome, Razorpay, and the PDF renderer. Brand and QR artwork keep their supplied colors.

Run `npm run check:colors` to check route files, components, config, and public SVG or stylesheet sources for literal colors and raw Tailwind palette classes. The build runs the same check. Run `npm run check:contrast` for the full contrast table.

### Review a new screen

1. Check Light and Dark at 390 px and 1344 px. Include loading, empty, error, disabled, and active states.
2. Check text, borders, icons, chart marks, and focus rings against their rendered surfaces. Pair status colors with a label or recognizable icon.
3. Tab through controls and modal dialogs. Check 44 px click and tap targets, at least 12 px text, and reduced motion.
4. Check native controls, autofill, toasts, tooltips, and print output. Switch themes with a tooltip or panel open and confirm it keeps its position and state.
5. Reload and navigate with the saved theme. Check the same preference in another tab and use System with both OS appearances.

## Shared layout guidelines

### Typography

Use Newsreader for guest restaurant and section headings. Its editorial serif gives the menu some of the character of a printed menu. Use Instrument Sans for body copy, forms, tables, and all admin UI. Load both through `next/font/google`. Use tabular numerals for prices and totals.

| Role | Face | Size / line height | Weight | Letter spacing |
| --- | --- | --- | --- | --- |
| Guest restaurant heading | Newsreader | 42 / 54 px | 500 | −0.025em |
| Guest section heading | Newsreader | 28 / 37 px | 500 | −0.015em |
| Admin page heading | Instrument Sans | 26 / 32 px | 650 | −0.025em |
| Panel heading | Instrument Sans | 18 / 24 px | 650 | −0.015em |
| Body and fields | Instrument Sans | 16 / 24 px | 400 | 0 |
| Admin rows and controls | Instrument Sans | 14 / 20 px | 400 / 600 | 0 |
| Metadata | Instrument Sans | 12 / 16 px | 500 | 0.01em |

Cap long prose at 70ch. Keep guest controls at least 44 × 44 px. Give controls a 2 px theme-colored focus outline with an offset and suppress nonessential motion when reduced motion is requested.

### Shape and depth

Use 4 px corners for compact details, 8 px for controls, 12 px for panels, and 16 px for floating dialogs. Reserve pill shapes for compact statuses and switches. Use quiet 1 px separators for groups, stronger boundaries for inputs, and a single shadow level for floating content.

### Layouts

- Guest menu. Put the restaurant and table ticket above category navigation, then use a single scan-friendly column with the cart within thumb reach.
- Cart drawer. Group quantities and notes above a fixed total and checkout action.
- Order tracking. Show the current state first and place the sequence and item breakdown below it.
- Guest feedback. Keep the rating, optional comment, and submit action in a short single-column form.
- Sign-in and account forms. Put one clearly labelled form in reading order with the recovery or alternate action nearby.
- Admin dashboard. Lead with service totals and current work, then give supporting detail the largest available area.
- Admin lists and editors. Keep filters and actions close to a dense table and group fields by the task the admin is completing.
- Admin reports, insights, and feedback. Put the period and key findings first, then use charts and tables for context.

```text
Guest menu              Cart drawer
+------------------+    +------------------+
| Restaurant name  |    | Your order     x |
| [ Table 08      ]|    | 2 × Main  [-][+] |
| Starters | Mains |    |     Item note    |
| Mains            |    | 1 × Side  [-][+] |
| Item  Price  [+] |    |------------------|
| Item  Price  [+] |    | Total            |
| View cart        |    | Place order      |
+------------------+    +------------------+

Order tracking          Admin dashboard
+------------------+    +----------------------------------+
| Order status     |    | Nav | Dashboard        Today     |
| Preparing        |    |     | Orders Revenue Active Seats|
| [x] Placed       |    |     |----------------------------|
| [>] Preparing    |    |     | Active service | Tables    |
| [ ] Served       |    |     | Order rows     | Summary   |
| Items and total  |    |     |                |           |
+------------------+    +----------------------------------+
```

### Signature detail

Spend the visual emphasis on one table ticket at the top of the guest menu. A double rule and a large, legible table number recall a printed restaurant check and help guests confirm where their food will arrive. Keep the rest of the interface quiet. The ticket belongs to a later page stage.

## Copy

Write in plain language, sentence case, and active voice. Name the action directly, for example “Place order”, “Pay now”, and “Save changes”. Use the same verb in confirmation, for example “Order placed”. Say what went wrong and give the next step in an error. Use an empty state to invite the next available action.

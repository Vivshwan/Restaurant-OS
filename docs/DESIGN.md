# Restaurant-OS design system

## The Corner Table guest entry and menu

The welcome and menu use dark navy-charcoal surfaces, warm gold and off-white text. Scope this palette to the entry and menu, including the cart launcher and item customizer. The existing checkout and other routes retain their current theme.

| Role | Color | Text on its intended surface |
| --- | --- | --- |
| Page | `#101419` | Off-white `#F1EEE6` |
| Panel | `#151C24` | Off-white `#F1EEE6` |
| Raised control | `#202934` | Blue-grey `#B4BDC7` |
| Gold action | `#D7AE46` | Ink `#19160D` |
| Gold heading and outline | `#E3BD62` | On dark surfaces or chip surface `#342B1B` |
| Veg | `#80D8A2` | On `#19352A` with a leaf icon |
| Non-veg and errors | `#FFA39A` | On `#3C2528` with a drumstick icon for dishes |
| Focus and control edge | `#E3BD62` and `#907544` | Visible against dark surfaces |

Use Newsreader for the restaurant wordmark and display headings and Instrument Sans for the body and controls. Load both via `next/font/google`. Prices use tabular numerals. Use at least 12 px text and 44 px controls. Use a 2 px offset focus ring, textual status labels, and a single motion-safe entrance on the welcome page.

The palette checks use WCAG relative luminance. Off-white on the page and card measures 15.94:1 and 14.80:1. Blue-grey on the raised control measures 7.73:1. Gold on the card measures 9.58:1. Dark text on the gold action measures 8.63:1. Veg and non-veg markers measure 7.74:1 and 7.37:1 on their chip surfaces. The control edge measures 3.37:1 against the raised control.

Use 4 px corners on badges, 8 px on buttons and inputs, 12 px on cards and photos, and 16 px on modal surfaces. Category chips are pills. Use a thin gold hairline on cards and reserve a low gold glow for primary actions.

The welcome page puts the table number above the banner and verification form. The menu keeps search and category navigation above a single column of dish cards. Each card has a reserved square image slot, a dietary marker, the current price, and an action. The fixed cart launcher appears after a dish is added. The item customizer retains size, extras, notes, quantity, and the live total.

Use database restaurant, table, and dish data. Offers and ratings require a feature switch and real data. Missing brand and dish media use designed fallbacks.

`PHONE_VERIFICATION_AT` defaults to `entry`. Set it to `checkout` to show the menu first and verify the guest when they place an order.

## The Corner Table admin

The admin shell uses navy-charcoal surfaces with a gold outline on the current section. The page background is `#101419`, panels use `#151C24`, raised controls use `#202934`, hairlines use `#303B48`, and control edges use `#738194`. Use Newsreader for the wordmark and page titles and Instrument Sans for controls, dense rows and chart labels. Use a minimum of 12 px text and tabular numerals for counts and amounts. The sidebar expands at 1280 px, uses an icon rail from 768 px, and opens in a keyboard-accessible drawer below 768 px. Keep sticky table headers and horizontal overflow inside the table container.

| Status | Text | Surface | Contrast |
| --- | --- | --- | --- |
| Active or successful | `#80D8A2` | `#19352A` | 7.74:1 |
| Warning | `#F1C772` | `#342B1B` | 8.73:1 |
| Critical | `#FFA39A` | `#3C2528` | 7.37:1 |
| Information | `#9DCAFF` | `#1C3045` | 7.91:1 |

Pair status text with line icons. Off-white on the panel measures 14.80:1, blue-grey secondary text on raised controls measures 7.73:1, and gold on the panel measures 9.58:1. Dark ink on primary gold measures 10.09:1. The control edge measures 3.71:1 against the raised surface. Use an offset gold focus outline. Charts use gold marks and a green area fill. Keep chart animation off so the chart can be read as soon as it renders.

The Dashboard uses IST business-day boundaries. Count orders by placement time and revenue by when payments were recorded as paid. Average ticket uses distinct paid orders. Compare to yesterday only when the prior value provides a baseline. The shell reports the time of the last successful active-order poll, while the Dashboard refreshes its server summary every 15 seconds while visible. QR cards and receipts use black text on white when printed.

## Plan

### Light palette

| Token | Hex | Role |
| --- | --- | --- |
| House green | `#225746` | Brand, primary actions, success |
| Porcelain | `#F4F7F5` | Cool page surface and the base for neutral tints |
| Ink | `#1E2925` | Text and the base for neutral borders |
| Slate blue | `#315777` | Links, informative statuses, and focus |
| Amber | `#78520D` | Warning and attention |
| Garnet | `#A62B3B` | Errors and destructive actions |

House green carries forward the existing identity. It gives guest actions a familiar anchor and lets the admin workspace stay quiet. Raised surfaces use white. Semantic badges pair tints with a readable label and a distinct icon.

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

Cap long prose at 70ch. Keep guest controls at least 44 × 44 px. Give controls a 2 px blue focus outline with an offset and suppress nonessential motion when reduced motion is requested.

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

## Review and revisions

| Checklist item | Revision in this plan |
| --- | --- |
| Cream with terracotta or black with neon | Chose cool porcelain, house green, and muted slate blue. |
| Repeated rounded cards and soft grey shadows | Moved routine content to rows and separators. Reserved elevation for floating UI and assigned radii by hierarchy. |
| Tracked uppercase labels above headings | Removed decorative eyebrows. Use sentence-case page and section headings. |
| Highlighted headline words | Set each display heading as a single typographic treatment. |
| Repeated arrows or decorative numbers | Removed ornamental arrows. Keep the table number for identification and progress markers for real steps. |
| Decorative gradient washes | Switched to solid surfaces and concentrated the visual emphasis on the table ticket. |

## Copy

Write in plain language, sentence case, and active voice. Name the action directly, for example “Place order”, “Pay now”, and “Save changes”. Use the same verb in confirmation, for example “Order placed”. Say what went wrong and give the next step in an error. Use an empty state to invite the next available action.

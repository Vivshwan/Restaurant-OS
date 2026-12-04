# Restaurant-OS design system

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

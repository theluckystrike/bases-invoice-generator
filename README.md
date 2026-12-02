# Bases Invoice Generator

Bases Invoice Generator builds sequential client invoices straight from your Obsidian Bases `.base` rows and Markdown frontmatter. You calculate subtotals, discounts, tax-exempt items, and due balances inside your vault with zero cloud billing software and zero telemetry.

<img src="https://raw.githubusercontent.com/theluckystrike/bases-invoice-generator/HEAD/docs/bases-invoice-generator.gif" alt="Bases Invoice Generator cycling through sequential invoices, tax calculation, and Pro multi-currency summaries" width="720">

## Features

### Client invoices directly from Bases rows

<img src="https://raw.githubusercontent.com/theluckystrike/bases-invoice-generator/HEAD/docs/invoice-overview.png" alt="Bases Invoice Generator modal showing KPI cards for total invoiced, tax, outstanding balance, and sequential client invoices" width="720">

Copying line items from project notes into external spreadsheets creates billing errors and wastes hours every month. When scope changes in a note, separate invoice files quickly fall out of sync.

Bases Invoice Generator reads your `.base` filter expressions or folder and tag scopes directly inside Obsidian. It computes line totals from flat `amount` fields, `hours` multiplied by `rate`, or `quantity` multiplied by `unit_price`. Every billable note rolls into the right client invoice without touching your source notes.

The free MIT core handles up to 3 clients and 100 billable rows, renders live `bases-invoice-generator` code block embeds, and copies Markdown invoice tables to your clipboard.

### Tax calculation and sequential invoice IDs

<img src="https://raw.githubusercontent.com/theluckystrike/bases-invoice-generator/HEAD/docs/invoice-tax-ids.png" alt="Bases Invoice Generator tax breakdown with discount handling, tax-exempt items, and sequential IDs" width="720">

Manual invoice numbering leads to duplicate IDs and messy bookkeeping at tax time. Mixing taxable labor with tax-exempt pass-through expenses makes hand-rolled totals easy to get wrong.

This plugin assigns deterministic sequential IDs like `INV-2026-0001` using your configured prefix and starting number. It applies per-row percentage discounts before tax, skips sales tax or VAT on rows marked `tax_exempt: true`, and flags sent invoices past their payment terms as overdue automatically.

### Pro multi-currency summaries and CSV ledger export

<img src="https://raw.githubusercontent.com/theluckystrike/bases-invoice-generator/HEAD/docs/invoice-pro-multicurrency.png" alt="Bases Invoice Generator Pro multi-currency summary converted into base reporting currency with RFC-4180 CSV export" width="720">

Billing international clients in USD, EUR, and GBP makes monthly revenue rollups painful when each invoice uses a different currency. Accounting software also expects clean CSV rows rather than hand-edited Markdown tables.

NoteMods Pro raises your workspace capacity from 3 clients and 100 rows to 100 clients and 5,000 rows. Pro groups multi-currency invoices into one consolidated reporting currency with deterministic FX conversion, then writes RFC-4180 CSV ledgers and itemized Markdown invoice files straight into your vault.

## Install

Install Bases Invoice Generator directly from Obsidian or through BRAT while community directory review completes.

1. Open Settings, go to Community plugins, and turn off Restricted mode if prompted.
2. Search for Bases Invoice Generator, select Install, and toggle Enable.
3. For early access through BRAT, add `theluckystrike/bases-invoice-generator` in BRAT settings and enable the plugin.
4. Check the [NoteMods quick install guide](https://notemods.com/install-now/) for a step-by-step walkthrough.

## Usage

Open the command palette and run `Open invoice generator`, or select the document icon in the left ribbon. The modal displays four KPI cards for total invoiced, tax collected, outstanding balance, and invoice count above your sequential client list.

Select `Add billable row` to create a timestamped Markdown note with `client`, `currency`, `hours`, `rate`, `discount_percent`, `tax_exempt`, `status`, and `invoice_date` frontmatter. Select `Copy Markdown` to copy the formatted summary table to your clipboard.

You can also embed a live invoice view inside any note with a fenced `bases-invoice-generator` code block that reads `.base` filters such as `file.inFolder("Invoices")` and `file.hasTag("#billable")`.

## Settings

Open Settings and select Bases Invoice Generator to adjust your billing defaults. Invoice rows folder sets where scanned and newly created billable notes live, while Default client, Invoice ID prefix, and Starting sequence number control numbering and new row templates.

Base reporting currency sets your three-letter ISO reporting currency (`USD`, `EUR`, `GBP`, `CAD`, `AUD`, `PLN`, `CHF`, or `JPY`). Tax rate sets default VAT or sales tax percentage, Payment terms sets default net due days, Default hourly rate sets the fallback rate for hours-based rows, and Scope tag filter plus Export folder control filtering and Pro file output.

## FAQ

### Does Bases Invoice Generator modify my existing notes

No. Scanning frontmatter, grouping client rows, and rendering dashboards are strictly read-only. The plugin only creates a new Markdown note when you create a billable row or export Pro invoice files.

### Which billing fields can I use in frontmatter

You can record a flat `amount`, or `hours` paired with `rate`, or `quantity` paired with `unit_price`. Set `billable: false` to keep internal entries out of client invoices, and set `tax_exempt: true` on pass-through reimbursements.

### How does multi-currency grouping work

Rows for the same client in different currencies split into separate native-currency invoices so every client receives a clean single-currency bill. NoteMods Pro then rolls every currency into a consolidated base reporting total.

## NoteMods Pro

The free MIT core handles sequential invoice IDs, discounts, tax-exempt math, overdue tracking, and live embeds up to 3 clients and 100 rows with no account required. NoteMods Pro raises capacity to 100 clients and 5,000 rows, adds consolidated multi-currency summaries, and exports RFC-4180 CSV ledgers plus itemized client invoices straight into your vault.

NoteMods Pro costs $29 once (Tier 2, next $49, final $79) or $9 a month, and one sponsorship turns on Pro across every NoteMods plugin.

- [Sponsor $29 once on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565) for lifetime Tier 2 Pro access.
- [Sponsor $9 a month on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564) for monthly Pro access.

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $9 a month or more, or $29 once. A total payment of $29 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=bases-invoice-generator&s=readme. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Bases Invoice Generator makes no network requests. Sign in uses the GitHub device flow. Bases Invoice Generator sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Bases Invoice Generator sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## Support

Report bugs or request billing features on the [Bases Invoice Generator GitHub repository](https://github.com/theluckystrike/bases-invoice-generator/issues). Browse the full [NoteMods documentation](https://notemods.com/docs/bases-invoice-generator/) and starter vault templates at [notemods.com](https://notemods.com/starter-vault/).

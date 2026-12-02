import { describe, expect, it } from 'vitest';
import {
	addDaysIso,
	buildInvoiceGeneratorReport,
	convertCurrency,
	formatInvoiceId,
	formatMoney,
	FREE_MAX_CLIENTS,
	FREE_MAX_ROWS,
	normalizeCurrency,
	normalizeStatus,
	parseBaseInvoiceConfig,
	roundMoney,
	type InvoiceLineNote,
} from '../src/engine';

describe('bases-invoice-generator engine', () => {
	it('rounds currency values cleanly to two decimal places', () => {
		expect(roundMoney(12.345)).toBe(12.35);
		expect(roundMoney(99.994)).toBe(99.99);
		expect(roundMoney(Number.NaN)).toBe(0);
	});

	it('normalizes ISO currency codes with fallback', () => {
		expect(normalizeCurrency(' eur ')).toBe('EUR');
		expect(normalizeCurrency('gbp')).toBe('GBP');
		expect(normalizeCurrency('', 'CAD')).toBe('CAD');
		expect(normalizeCurrency('12', 'USD')).toBe('USD');
	});

	it('converts between currencies deterministically via base USD table', () => {
		expect(convertCurrency(100, 'USD', 'USD')).toBe(100);
		expect(convertCurrency(100, 'EUR', 'USD')).toBe(108);
		expect(convertCurrency(100, 'GBP', 'USD')).toBe(127);
		expect(convertCurrency(108, 'USD', 'EUR')).toBe(100);
	});

	it('formats sequential invoice IDs with zero padding', () => {
		expect(formatInvoiceId('INV', 2026, 1)).toBe('INV-2026-0001');
		expect(formatInvoiceId('ac', 2026, 42)).toBe('AC-2026-0042');
		expect(formatInvoiceId('', 2026, 0)).toBe('INV-2026-0001');
	});

	it('adds payment term days to ISO dates accurately', () => {
		expect(addDaysIso('2026-12-01', 30)).toBe('2026-12-31');
		expect(addDaysIso('2026-12-15', 30)).toBe('2027-01-14');
	});

	it('formats currency symbols for USD, EUR, GBP and ISO prefix for others', () => {
		expect(formatMoney(150, 'USD')).toBe('$150.00');
		expect(formatMoney(90.5, 'EUR')).toBe('€90.50');
		expect(formatMoney(40, 'GBP')).toBe('£40.00');
		expect(formatMoney(500, 'PLN')).toBe('PLN 500.00');
	});

	it('classifies invoice status including automatic overdue detection', () => {
		expect(normalizeStatus('paid', '2026-11-01', '2026-12-02')).toBe('paid');
		expect(normalizeStatus('sent', '2026-11-20', '2026-12-02')).toBe('overdue');
		expect(normalizeStatus('sent', '2026-12-20', '2026-12-02')).toBe('sent');
		expect(normalizeStatus('', '2026-12-20', '2026-12-02')).toBe('draft');
	});

	it('parses .base YAML filter expressions and invoice settings', () => {
		const cfg = parseBaseInvoiceConfig([
			'name: Q4 Billing',
			'filter: file.inFolder("Billing/Q4") && file.hasTag("#client")',
			'invoice_prefix: BILL',
			'currency: EUR',
			'tax_rate: 20',
			'due_days: 14',
			'default_rate: 150',
		].join('\n'));
		expect(cfg.viewName).toBe('Q4 Billing');
		expect(cfg.scopeFolder).toBe('Billing/Q4');
		expect(cfg.scopeTag).toBe('client');
		expect(cfg.invoicePrefix).toBe('BILL');
		expect(cfg.baseCurrency).toBe('EUR');
		expect(cfg.taxRatePercent).toBe(20);
		expect(cfg.dueDays).toBe(14);
		expect(cfg.defaultRate).toBe(150);
	});

	it('calculates line items from hours, quantity*unit_price, and flat amount', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{ path: 'Invoices/a.md', title: 'Consulting', date: '2026-12-01', properties: { client: 'Acme', hours: 5, rate: 100 } },
				{ path: 'Invoices/b.md', title: 'Licenses', date: '2026-12-01', properties: { client: 'Acme', quantity: 3, unit_price: 50 } },
				{ path: 'Invoices/c.md', title: 'Retainer', date: '2026-12-02', properties: { client: 'Acme', amount: 350 } },
			],
			referenceDateIso: '2026-12-02',
		});
		expect(report.invoiceCount).toBe(1);
		expect(report.invoices[0]?.subtotal).toBe(1000);
		expect(report.invoices[0]?.lineCount).toBe(3);
	});

	it('applies line-item discounts and respects tax_exempt flags', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{ path: 'Invoices/a.md', title: 'Design', date: '2026-12-01', properties: { client: 'Acme', amount: 1000, discount_percent: 10, tax_exempt: false } },
				{ path: 'Invoices/b.md', title: 'Pass-through domain', date: '2026-12-01', properties: { client: 'Acme', amount: 100, tax_exempt: true } },
			],
			taxRatePercent: 20,
			referenceDateIso: '2026-12-02',
		});
		const inv = report.invoices[0];
		expect(inv?.subtotal).toBe(1000);
		expect(inv?.discountTotal).toBe(100);
		expect(inv?.taxableSubtotal).toBe(900);
		expect(inv?.taxAmount).toBe(180);
		expect(inv?.grandTotal).toBe(1180);
	});

	it('assigns deterministic sequential invoice IDs starting from configured sequence', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{ path: 'Invoices/b.md', title: 'Beta', date: '2026-12-01', properties: { client: 'Zeta Corp', amount: 400 } },
				{ path: 'Invoices/a.md', title: 'Alpha', date: '2026-12-01', properties: { client: 'Acme Labs', amount: 600 } },
			],
			invoicePrefix: 'NM',
			startingSequence: 10,
			referenceDateIso: '2026-12-02',
		});
		expect(report.invoices.map((i) => i.invoiceId)).toEqual(['NM-2026-0010', 'NM-2026-0011']);
		expect(report.invoices.map((i) => i.client)).toEqual(['Acme Labs', 'Zeta Corp']);
	});

	it('skips non-billable notes and filters by folder and tag scope', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{ path: 'Invoices/a.md', title: 'Keep', folder: 'Invoices', tags: ['#billable'], properties: { client: 'Acme', amount: 500, billable: true } },
				{ path: 'Invoices/b.md', title: 'Non-billable', folder: 'Invoices', tags: ['#billable'], properties: { client: 'Acme', amount: 500, billable: false } },
				{ path: 'Other/c.md', title: 'Wrong folder', folder: 'Other', tags: ['#billable'], properties: { client: 'Acme', amount: 500 } },
				{ path: 'Invoices/d.md', title: 'Missing tag', folder: 'Invoices', tags: [], properties: { client: 'Acme', amount: 500 } },
			],
			scopeFolder: 'Invoices',
			scopeTag: 'billable',
			referenceDateIso: '2026-12-02',
		});
		expect(report.totalLineItems).toBe(1);
		expect(report.totalInvoicedBase).toBe(500);
	});

	it('tracks paid, partial, and overdue invoice balances accurately', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{ path: 'Invoices/a.md', title: 'Milestone 1', date: '2026-10-01', properties: { client: 'Acme', amount: 500, status: 'paid' } },
				{ path: 'Invoices/b.md', title: 'Milestone 2', date: '2026-10-01', properties: { client: 'Acme', amount: 500, status: 'sent', due_date: '2026-11-01' } },
			],
			referenceDateIso: '2026-12-02',
		});
		const inv = report.invoices[0];
		expect(inv?.status).toBe('overdue');
		expect(inv?.paidAmount).toBe(500);
		expect(inv?.balanceDue).toBe(500);
		expect(report.totalPaidBase).toBe(500);
		expect(report.totalOutstandingBase).toBe(500);
	});

	it('enforces free cap of 3 clients and flags proNoticeNeeded', () => {
		const notes: InvoiceLineNote[] = ['C1', 'C2', 'C3', 'C4'].map((c, idx) => ({
			path: `Invoices/${idx}.md`,
			title: `Work ${idx}`,
			date: '2026-12-01',
			properties: { client: c, amount: 250 },
		}));
		const freeReport = buildInvoiceGeneratorReport({ notes, isPro: false, referenceDateIso: '2026-12-02' });
		expect(freeReport.clientCount).toBe(FREE_MAX_CLIENTS);
		expect(freeReport.truncated).toBe(true);
		expect(freeReport.proNoticeNeeded).toBe(true);
		expect(freeReport.csvContent).toBe('');
		expect(freeReport.currencySummaries).toEqual([]);

		const proReport = buildInvoiceGeneratorReport({ notes, isPro: true, referenceDateIso: '2026-12-02' });
		expect(proReport.clientCount).toBe(4);
		expect(proReport.truncated).toBe(false);
		expect(proReport.proNoticeNeeded).toBe(false);
	});

	it('enforces free cap of 100 rows and unlocks full rows in Pro', () => {
		const notes: InvoiceLineNote[] = Array.from({ length: FREE_MAX_ROWS + 5 }, (_, idx) => ({
			path: `Invoices/row-${idx}.md`,
			title: `Item ${idx}`,
			date: '2026-12-01',
			properties: { client: 'Acme', amount: 10 },
		}));
		const freeReport = buildInvoiceGeneratorReport({ notes, isPro: false, referenceDateIso: '2026-12-02' });
		expect(freeReport.totalLineItems).toBe(FREE_MAX_ROWS);
		expect(freeReport.truncated).toBe(true);

		const proReport = buildInvoiceGeneratorReport({ notes, isPro: true, referenceDateIso: '2026-12-02' });
		expect(proReport.totalLineItems).toBe(FREE_MAX_ROWS + 5);
		expect(proReport.truncated).toBe(false);
	});

	it('builds Pro multi-currency summary converted to base currency', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{ path: 'Invoices/eu.md', title: 'Berlin sprint', date: '2026-12-01', properties: { client: 'Nordic GmbH', currency: 'EUR', amount: 1000 } },
				{ path: 'Invoices/uk.md', title: 'London audit', date: '2026-12-01', properties: { client: 'Thames Ltd', currency: 'GBP', amount: 1000 } },
			],
			baseCurrency: 'USD',
			taxRatePercent: 10,
			referenceDateIso: '2026-12-02',
			isPro: true,
		});
		expect(report.currencySummaries).toHaveLength(2);
		expect(report.currencySummaries[0]?.currency).toBe('EUR');
		expect(report.currencySummaries[0]?.nativeTotal).toBe(1100);
		expect(report.currencySummaries[0]?.baseTotal).toBe(1188);
		expect(report.currencySummaries[1]?.currency).toBe('GBP');
		expect(report.currencySummaries[1]?.baseTotal).toBe(1397);
		expect(report.totalInvoicedBase).toBe(2585);
	});

	it('generates RFC-4180 escaped CSV ledger and itemized Markdown in Pro mode', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{ path: 'Invoices/a.md', title: 'Audit, Phase 1', date: '2026-12-01', properties: { client: 'Acme, Inc.', amount: 500, status: 'sent' } },
			],
			taxRatePercent: 10,
			referenceDateIso: '2026-12-02',
			isPro: true,
		});
		expect(report.csvContent).toContain('"Acme, Inc."');
		expect(report.csvContent.split('\n')).toHaveLength(2);
		expect(report.invoiceMarkdown).toContain('## INV-2026-0001 (Acme, Inc.)');
		expect(report.invoiceMarkdown).toContain('Audit, Phase 1');
	});

	it('handles empty input gracefully with zero totals', () => {
		const report = buildInvoiceGeneratorReport({ notes: [], referenceDateIso: '2026-12-02' });
		expect(report.invoiceCount).toBe(0);
		expect(report.totalInvoicedBase).toBe(0);
		expect(report.csvContent).toBe('');
		expect(report.markdownReport).toContain('| Invoices | 0 |');
	});

	it('uses fallback default rate for hours rows without explicit rate', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{ path: 'Invoices/h.md', title: 'Advisory', date: '2026-12-01', properties: { client: 'Acme', hours: 4 } },
			],
			defaultRate: 150,
			referenceDateIso: '2026-12-02',
		});
		expect(report.totalInvoicedBase).toBe(600);
	});

	it('separates invoices when the same client has rows in different currencies', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{ path: 'Invoices/1.md', title: 'US sprint', date: '2026-12-01', properties: { client: 'Acme', currency: 'USD', amount: 1000 } },
				{ path: 'Invoices/2.md', title: 'EU sprint', date: '2026-12-01', properties: { client: 'Acme', currency: 'EUR', amount: 500 } },
			],
			referenceDateIso: '2026-12-02',
		});
		expect(report.invoiceCount).toBe(2);
		expect(report.invoices.map((i) => i.currency)).toEqual(['EUR', 'USD']);
	});
});

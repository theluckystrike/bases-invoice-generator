import { describe, expect, it, vi } from 'vitest';
import { App, type PluginManifest } from 'obsidian';
import BasesInvoiceGeneratorPlugin from '../src/main';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/settings';
import { ONE_TIME_SPONSOR_URL, MONTHLY_SPONSOR_URL, PRO_UI } from '../src/pro';
import { renderInvoiceReport } from '../src/modal';
import { buildInvoiceGeneratorReport } from '../src/engine';

const MANIFEST: PluginManifest = {
	id: 'bases-invoice-generator',
	name: 'Bases Invoice Generator',
	version: '1.0.0',
	minAppVersion: '1.13.4',
	description: 'Client invoice generator from Obsidian Bases rows',
	author: 'Michael Lip',
	isDesktopOnly: false,
};

describe('bases-invoice-generator plugin lifecycle and UI', () => {
	it('normalizes settings within safe bounds', () => {
		const norm = normalizeSettings({
			taxRatePercent: 90,
			dueDays: -5,
			startingSequence: 0,
			baseCurrency: 'eur',
			invoicePrefix: ' inv ',
		});
		expect(norm.taxRatePercent).toBe(50);
		expect(norm.dueDays).toBe(0);
		expect(norm.startingSequence).toBe(1);
		expect(norm.baseCurrency).toBe('EUR');
		expect(norm.invoicePrefix).toBe('INV');
		expect(norm.exportFolder).toBe(DEFAULT_SETTINGS.exportFolder);
	});

	it('exposes native GitHub Sponsors tier URLs and Tier 2 pricing copy', () => {
		expect(ONE_TIME_SPONSOR_URL).toBe(
			'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565',
		);
		expect(MONTHLY_SPONSOR_URL).toBe(
			'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564',
		);
		expect(PRO_UI.priceText).toContain('$29 once (Tier 2, next $49, final $79) or $9 a month');
	});

	it('loads and unloads cleanly with commands and code block processor registered', async () => {
		const app = new App();
		const plugin = new BasesInvoiceGeneratorPlugin(app, MANIFEST);
		const cmdSpy = vi.spyOn(plugin, 'addCommand');
		const cbSpy = vi.spyOn(plugin, 'registerMarkdownCodeBlockProcessor');
		await plugin.onload();
		expect(cmdSpy).toHaveBeenCalled();
		expect(cbSpy).toHaveBeenCalledWith('bases-invoice-generator', expect.any(Function));
		plugin.onunload();
		expect(plugin.pro).toBeNull();
	});

	it('renders KPI cards, sequential invoices, and Pro multi-currency rows into the DOM', () => {
		const report = buildInvoiceGeneratorReport({
			notes: [
				{
					path: 'Invoices/2026-12-01-a.md',
					title: 'Sprint delivery',
					date: '2026-12-01',
					properties: { client: 'Acme Labs', currency: 'EUR', amount: 1000, status: 'sent' },
				},
			],
			taxRatePercent: 10,
			referenceDateIso: '2026-12-02',
			isPro: true,
		});
		const host = document.createElement('div');
		renderInvoiceReport(host, report);
		expect(host.querySelectorAll('.big-kpi-card').length).toBe(4);
		expect(host.querySelectorAll('.big-invoice-row').length).toBe(1);
		expect(host.querySelectorAll('.big-currency-row').length).toBe(1);
	});

	it('renders empty state notice when no billable rows exist', () => {
		const report = buildInvoiceGeneratorReport({ notes: [], referenceDateIso: '2026-12-02' });
		const host = document.createElement('div');
		renderInvoiceReport(host, report);
		expect(host.querySelector('.big-empty')).not.toBeNull();
	});

	it('renders free tier cap banner when proNoticeNeeded is true', () => {
		const notes = ['A', 'B', 'C', 'D'].map((c, idx) => ({
			path: `Invoices/${idx}.md`,
			title: `Work ${idx}`,
			date: '2026-12-01',
			properties: { client: c, amount: 100 },
		}));
		const report = buildInvoiceGeneratorReport({ notes, isPro: false, referenceDateIso: '2026-12-02' });
		const host = document.createElement('div');
		renderInvoiceReport(host, report);
		expect(host.querySelector('.big-banner')).not.toBeNull();
	});
});

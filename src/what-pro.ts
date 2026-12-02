import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import { buildInvoiceGeneratorReport, type InvoiceLineNote } from './engine';
import { PRO_UI, SPONSORS } from './pro';
import { PRO_FEATURES } from './pro-features';

const SAMPLE_ITEMS: InvoiceLineNote[] = [
	{
		path: 'Invoices/2026-12-01-northwind.md',
		title: 'API architecture review',
		date: '2026-12-01',
		folder: 'Invoices',
		properties: {
			client: 'Northwind GmbH',
			currency: 'EUR',
			hours: 12,
			rate: 130,
			status: 'sent',
		},
	},
	{
		path: 'Invoices/2026-12-02-acme.md',
		title: 'Design system audit',
		date: '2026-12-02',
		folder: 'Invoices',
		properties: {
			client: 'Acme Labs',
			currency: 'USD',
			amount: 2400,
			status: 'paid',
		},
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'unlimited-clients-rows': (el) => {
		demoText(
			el,
			'Generate sequential invoices for up to 100 clients and 5,000 billable rows per workspace.',
			'Free cap: 3 clients / 100 rows | Pro cap: 100 clients / 5,000 rows',
		);
	},
	'multi-currency-summary': (el) => {
		const report = buildInvoiceGeneratorReport({
			notes: SAMPLE_ITEMS,
			referenceDateIso: '2026-12-02',
			baseCurrency: 'USD',
			taxRatePercent: 10,
			isPro: true,
		});
		const summary = report.currencySummaries
			.map((r) => `${r.currency}: ${r.nativeTotal.toFixed(2)} -> USD ${r.baseTotal.toFixed(2)}`)
			.join('\n');
		demoText(el, 'Multi-currency consolidated rollup in your base reporting currency.', summary);
	},
	'vault-csv-ledger-export': (el) => {
		const report = buildInvoiceGeneratorReport({
			notes: SAMPLE_ITEMS,
			referenceDateIso: '2026-12-02',
			baseCurrency: 'USD',
			taxRatePercent: 10,
			isPro: true,
		});
		demoText(el, 'RFC-4180 CSV accounting ledger written straight into your vault.', report.csvContent);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}

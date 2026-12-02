import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from 'obsidian';
import { helloSettingItems } from './hello/settings';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import type BasesInvoiceGeneratorPlugin from './main';
import { normalizeCurrency } from './engine';
import { PLUGIN_ID, PRO_UI } from './pro';

export interface BasesInvoiceGeneratorSettings {
	invoiceFolder: string;
	defaultClient: string;
	invoicePrefix: string;
	startingSequence: number;
	baseCurrency: string;
	taxRatePercent: number;
	dueDays: number;
	defaultRate: number;
	scopeTag: string;
	exportFolder: string;
}

export const DEFAULT_SETTINGS: BasesInvoiceGeneratorSettings = {
	invoiceFolder: 'Invoices',
	defaultClient: 'Acme Labs',
	invoicePrefix: 'INV',
	startingSequence: 1,
	baseCurrency: 'USD',
	taxRatePercent: 10,
	dueDays: 30,
	defaultRate: 120,
	scopeTag: '',
	exportFolder: 'Invoice-Exports',
};

export function normalizeSettings(
	raw: Partial<BasesInvoiceGeneratorSettings> | null | undefined,
): BasesInvoiceGeneratorSettings {
	const clampNum = (val: unknown, min: number, max: number, fallback: number): number => {
		const n = Number(val);
		return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
	};
	const pickStr = (val: unknown, fallback: string): string =>
		typeof val === 'string' && val.trim() ? val.trim() : fallback;

	return {
		invoiceFolder: pickStr(raw?.invoiceFolder, DEFAULT_SETTINGS.invoiceFolder),
		defaultClient: pickStr(raw?.defaultClient, DEFAULT_SETTINGS.defaultClient),
		invoicePrefix:
			pickStr(raw?.invoicePrefix, DEFAULT_SETTINGS.invoicePrefix)
				.toUpperCase()
				.replace(/[^A-Z0-9-]/g, '') || 'INV',
		startingSequence: Math.round(clampNum(raw?.startingSequence, 1, 9999, DEFAULT_SETTINGS.startingSequence)),
		baseCurrency: normalizeCurrency(raw?.baseCurrency, DEFAULT_SETTINGS.baseCurrency),
		taxRatePercent: clampNum(raw?.taxRatePercent, 0, 50, DEFAULT_SETTINGS.taxRatePercent),
		dueDays: Math.round(clampNum(raw?.dueDays, 0, 180, DEFAULT_SETTINGS.dueDays)),
		defaultRate: clampNum(raw?.defaultRate, 0, 50000, DEFAULT_SETTINGS.defaultRate),
		scopeTag: typeof raw?.scopeTag === 'string' ? raw.scopeTag.trim().replace(/^#/, '') : '',
		exportFolder: pickStr(raw?.exportFolder, DEFAULT_SETTINGS.exportFolder),
	};
}

const NUMERIC_KEYS = new Set(['startingSequence', 'taxRatePercent', 'dueDays', 'defaultRate']);

export class BasesInvoiceGeneratorSettingTab extends PluginSettingTab {
	private plugin: BasesInvoiceGeneratorPlugin;

	constructor(app: App, plugin: BasesInvoiceGeneratorPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Invoice generation defaults',
				items: [
					{
						name: 'Invoice rows folder',
						desc: 'Vault folder where billable Bases rows are scanned and created.',
						control: { type: 'text', key: 'invoiceFolder', placeholder: 'Invoices' },
					},
					{
						name: 'Default client',
						desc: 'Client name prefilled on new billable line-item notes.',
						control: { type: 'text', key: 'defaultClient', placeholder: 'Acme Labs' },
					},
					{
						name: 'Invoice ID prefix',
						desc: 'Prefix used for sequential IDs such as INV-2026-0001.',
						control: { type: 'text', key: 'invoicePrefix', placeholder: 'INV' },
					},
					{
						name: 'Starting sequence number',
						desc: 'First sequence integer assigned to generated invoices.',
						control: { type: 'text', key: 'startingSequence', placeholder: '1' },
					},
					{
						name: 'Base reporting currency',
						desc: 'Three-letter ISO currency code for consolidated totals (USD, EUR, GBP).',
						control: { type: 'text', key: 'baseCurrency', placeholder: 'USD' },
					},
					{
						name: 'Tax rate (percent)',
						desc: 'Default VAT or sales tax percentage applied to non-exempt items.',
						control: { type: 'text', key: 'taxRatePercent', placeholder: '10' },
					},
					{
						name: 'Payment terms (days)',
						desc: 'Days after issue date before an invoice is due.',
						control: { type: 'text', key: 'dueDays', placeholder: '30' },
					},
					{
						name: 'Default hourly rate',
						desc: 'Fallback rate for hours-based rows without an explicit rate.',
						control: { type: 'text', key: 'defaultRate', placeholder: '120' },
					},
					{
						name: 'Scope tag filter',
						desc: 'Optional tag required on scanned invoice rows.',
						control: { type: 'text', key: 'scopeTag', placeholder: 'billable' },
					},
					{
						name: 'Export folder',
						desc: 'Vault folder where Pro writes CSV ledgers and Markdown invoices.',
						control: { type: 'text', key: 'exportFolder', placeholder: 'Invoice-Exports' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.proSummary,
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		const val = (this.plugin.settings as unknown as Record<string, unknown>)[key];
		if (NUMERIC_KEYS.has(key)) {
			return typeof val === 'number' ? String(val) : '';
		}
		return val;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const next: Record<string, unknown> = { ...this.plugin.settings, [key]: value };
		this.plugin.settings = normalizeSettings(next);
		await this.plugin.saveSettings();
	}
}

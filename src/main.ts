import { Notice, Plugin, TFile, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	buildInvoiceGeneratorReport,
	parseBaseInvoiceConfig,
	type InvoiceLineNote,
	type InvoiceReport,
} from './engine';
import { BasesInvoiceGeneratorModal, renderInvoiceReport } from './modal';
import {
	bindPro,
	bindWhatPro,
	CSV_LEDGER_PRO_LEAD,
	isPro,
	openUpgradePage,
	proNotice,
	resetPro,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
} from './pro';
import {
	BasesInvoiceGeneratorSettingTab,
	DEFAULT_SETTINGS,
	normalizeSettings,
	type BasesInvoiceGeneratorSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import whatsNew from './whats-new.json';

export default class BasesInvoiceGeneratorPlugin extends Plugin {
	settings: BasesInvoiceGeneratorSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: BasesInvoiceGeneratorSettingTab | null = null;

	async onload(): Promise<void> {
		this.hello = setupHello(this, whatsNew);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new BasesInvoiceGeneratorSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('file-text', 'Open Bases invoice generator', () => {
			this.openInvoiceModal();
		});

		this.addCommand({
			id: 'open-invoice-generator',
			name: 'Open invoice generator',
			callback: () => this.openInvoiceModal(),
		});

		this.addCommand({
			id: 'create-billable-line-item',
			name: 'Create billable line item note',
			callback: () => {
				void this.createLineItemNote();
			},
		});

		this.addCommand({
			id: 'copy-invoice-summary',
			name: 'Copy invoice Markdown summary',
			callback: () => {
				void this.copyCurrentSummary();
			},
		});

		this.addCommand({
			id: 'export-pro-csv-ledger',
			name: 'Export Pro multi-currency CSV ledger',
			callback: () => {
				void this.exportCsvLedger();
			},
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => {
				this.openWhatPro();
			},
		});

		this.registerMarkdownCodeBlockProcessor('bases-invoice-generator', (source, el) => {
			const cfg = parseBaseInvoiceConfig(source);
			const notes = this.collectInvoiceNotes();
			const report = buildInvoiceGeneratorReport({
				notes,
				viewName: cfg.viewName,
				scopeFolder: cfg.scopeFolder || this.settings.invoiceFolder,
				scopeTag: cfg.scopeTag || this.settings.scopeTag,
				invoicePrefix: cfg.invoicePrefix || this.settings.invoicePrefix,
				startingSequence: this.settings.startingSequence,
				baseCurrency: cfg.baseCurrency || this.settings.baseCurrency,
				taxRatePercent: cfg.taxRatePercent || this.settings.taxRatePercent,
				dueDays: cfg.dueDays || this.settings.dueDays,
				defaultRate: cfg.defaultRate || this.settings.defaultRate,
				referenceDateIso: new Date().toISOString().slice(0, 10),
				isPro: isPro(),
			});
			renderInvoiceReport(el, report);
		});
	}

	onunload(): void {
		resetPro();
		this.pro = null;
		this.hello = null;
		this.settingTab = null;
	}

	async loadSettings(): Promise<void> {
		const raw = (await this.loadData()) as Partial<BasesInvoiceGeneratorSettings> | null;
		this.settings = normalizeSettings(raw);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	openWhatPro(): void {
		openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
	}

	openInvoiceModal(): void {
		const modal = new BasesInvoiceGeneratorModal(this.app, {
			getReport: () => this.buildCurrentReport(),
			onCreateLineItem: () => this.createLineItemNote(),
			onCopyMarkdown: () => this.copyCurrentSummary(),
			onExportCsv: () => this.exportCsvLedger(),
		});
		modal.open();
	}

	collectInvoiceNotes(): InvoiceLineNote[] {
		const files = this.app.vault.getMarkdownFiles();
		return files.map((file: TFile) => {
			const cache = this.app.metadataCache.getFileCache(file);
			const fm = (cache?.frontmatter ?? {}) as Record<string, unknown>;
			const tags: string[] = [];
			if (Array.isArray(cache?.tags)) {
				for (const t of cache.tags) tags.push(t.tag);
			}
			if (Array.isArray(fm.tags)) {
				for (const t of fm.tags) if (typeof t === 'string') tags.push(t);
			}
			return {
				path: file.path,
				title: file.basename,
				folder: file.parent?.path ?? '',
				tags,
				date: typeof fm.invoice_date === 'string' ? fm.invoice_date : new Date(file.stat.mtime).toISOString().slice(0, 10),
				properties: fm,
			};
		});
	}

	buildCurrentReport(): InvoiceReport {
		return buildInvoiceGeneratorReport({
			notes: this.collectInvoiceNotes(),
			scopeFolder: this.settings.invoiceFolder,
			scopeTag: this.settings.scopeTag,
			invoicePrefix: this.settings.invoicePrefix,
			startingSequence: this.settings.startingSequence,
			baseCurrency: this.settings.baseCurrency,
			taxRatePercent: this.settings.taxRatePercent,
			dueDays: this.settings.dueDays,
			defaultRate: this.settings.defaultRate,
			referenceDateIso: new Date().toISOString().slice(0, 10),
			isPro: isPro(),
		});
	}

	async createLineItemNote(): Promise<void> {
		const folder = normalizePath(this.settings.invoiceFolder);
		if (!(await this.app.vault.adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		const iso = new Date().toISOString().slice(0, 10);
		const stamp = Date.now().toString().slice(-4);
		const filePath = normalizePath(`${folder}/${iso}-item-${stamp}.md`);
		const content = [
			'---',
			`client: ${this.settings.defaultClient}`,
			`currency: ${this.settings.baseCurrency}`,
			'hours: 2',
			`rate: ${this.settings.defaultRate}`,
			'discount_percent: 0',
			'tax_exempt: false',
			'status: draft',
			`invoice_date: ${iso}`,
			'---',
			'',
			'# Billable line item',
			'',
			'Add work notes or deliverable references here.',
			'',
		].join('\n');
		await this.app.vault.create(filePath, content);
		new Notice(`Created billable row in ${filePath}`);
	}

	async copyCurrentSummary(): Promise<void> {
		const report = this.buildCurrentReport();
		await navigator.clipboard.writeText(report.markdownReport);
		new Notice('Copied invoice summary to clipboard.');
	}

	async exportCsvLedger(): Promise<void> {
		if (!isPro()) {
			proNotice(CSV_LEDGER_PRO_LEAD);
			return;
		}
		const report = this.buildCurrentReport();
		if (!report.csvContent) {
			new Notice('No billable invoices available to export.');
			return;
		}
		const folder = normalizePath(this.settings.exportFolder);
		if (!(await this.app.vault.adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		const iso = report.referenceDateIso;
		const csvPath = normalizePath(`${folder}/invoices-${iso}.csv`);
		const mdPath = normalizePath(`${folder}/invoices-${iso}.md`);
		await this.app.vault.adapter.write(csvPath, report.csvContent);
		await this.app.vault.adapter.write(mdPath, report.invoiceMarkdown);
		new Notice(`Exported Pro CSV ledger and invoices to ${folder}.`);
	}
}

export const NOTEMODS_TIER2_META = { cutoff: '2026-12-04T00:00:00Z', oneTimeTier: 690565, monthlyTier: 690564, oneTimeUsd: 29, monthlyUsd: 9 };

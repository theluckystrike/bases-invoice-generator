import { Modal, type App } from 'obsidian';
import { formatMoney, type InvoiceReport } from './engine';
import {
	isPro,
	LARGE_LEDGER_PRO_LEAD,
	MULTICURRENCY_PRO_LEAD,
	proNotice,
} from './pro';

export function renderInvoiceReport(container: HTMLElement, report: InvoiceReport): void {
	container.empty();

	if (report.proNoticeNeeded) {
		container.createDiv({
			cls: 'big-banner',
			text: 'Showing free tier cap (3 clients / 100 rows). NoteMods Pro unlocks up to 100 clients and 5,000 rows.',
		});
	}

	const kpis = container.createDiv({ cls: 'big-kpi-grid' });
	const cards: Array<[string, string]> = [
		['Total invoiced', formatMoney(report.totalInvoicedBase, report.baseCurrency)],
		['Tax total', formatMoney(report.totalTaxBase, report.baseCurrency)],
		['Outstanding', formatMoney(report.totalOutstandingBase, report.baseCurrency)],
		['Invoices', String(report.invoiceCount)],
	];
	for (const [label, value] of cards) {
		const card = kpis.createDiv({ cls: 'big-kpi-card' });
		card.createDiv({ cls: 'big-kpi-label', text: label });
		card.createDiv({ cls: 'big-kpi-value', text: value });
	}

	if (report.invoices.length === 0) {
		container.createDiv({
			cls: 'big-empty',
			text: 'No billable rows found in the selected folder. Add a billable line item to generate sequential invoices.',
		});
		return;
	}

	const invSection = container.createDiv({ cls: 'big-section' });
	invSection.createEl('h4', { text: 'Sequential client invoices' });
	for (const inv of report.invoices) {
		const row = invSection.createDiv({ cls: 'big-invoice-row' });
		const left = row.createDiv();
		left.createSpan({ cls: 'big-invoice-id', text: `${inv.invoiceId} (${inv.client})` });
		left.createSpan({ cls: 'big-status-badge', text: inv.status });
		row.createDiv({
			cls: 'big-invoice-meta',
			text: `${inv.lineCount} items · Tax ${formatMoney(inv.taxAmount, inv.currency)} · Total ${formatMoney(inv.grandTotal, inv.currency)}`,
		});
	}

	if (report.currencySummaries.length > 0) {
		const fxSection = container.createDiv({ cls: 'big-section' });
		fxSection.createEl('h4', { text: `Pro multi-currency summary (${report.baseCurrency})` });
		for (const cur of report.currencySummaries) {
			const row = fxSection.createDiv({ cls: 'big-currency-row' });
			row.createDiv({ cls: 'big-currency-code', text: `${cur.currency} (${cur.invoiceCount})` });
			row.createDiv({
				cls: 'big-currency-meta',
				text: `${formatMoney(cur.nativeTotal, cur.currency)} -> ${formatMoney(cur.baseTotal, report.baseCurrency)}`,
			});
		}
	}
}

export interface InvoiceModalCallbacks {
	getReport: () => InvoiceReport;
	onCreateLineItem: () => Promise<void>;
	onCopyMarkdown: () => Promise<void>;
	onExportCsv: () => Promise<void>;
}

export class BasesInvoiceGeneratorModal extends Modal {
	private callbacks: InvoiceModalCallbacks;
	private bodyEl: HTMLElement | null = null;
	private showMultiCurrency = false;

	constructor(app: App, callbacks: InvoiceModalCallbacks) {
		super(app);
		this.callbacks = callbacks;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('big-modal');
		contentEl.createEl('h3', { text: 'Bases invoice generator' });

		const actions = contentEl.createDiv({ cls: 'big-actions' });
		const addBtn = actions.createEl('button', { text: 'Add billable row' });
		addBtn.addEventListener('click', () => {
			void this.callbacks.onCreateLineItem().then(() => this.refresh());
		});

		const copyBtn = actions.createEl('button', { text: 'Copy Markdown' });
		copyBtn.addEventListener('click', () => {
			void this.callbacks.onCopyMarkdown();
		});

		const fxBtn = actions.createEl('button', { text: 'Multi-currency (Pro)' });
		fxBtn.addEventListener('click', () => {
			this.showMultiCurrency = !this.showMultiCurrency;
			if (this.showMultiCurrency && !isPro()) {
				proNotice(MULTICURRENCY_PRO_LEAD);
			}
			this.refresh();
		});

		const exportBtn = actions.createEl('button', { text: 'Export CSV ledger (Pro)' });
		exportBtn.addEventListener('click', () => {
			void this.callbacks.onExportCsv();
		});

		this.bodyEl = contentEl.createDiv();
		this.refresh();
	}

	private refresh(): void {
		if (!this.bodyEl) return;
		const report = this.callbacks.getReport();
		if (report.proNoticeNeeded && !isPro()) {
			proNotice(LARGE_LEDGER_PRO_LEAD);
		}
		renderInvoiceReport(this.bodyEl, report);
	}

	onClose(): void {
		this.contentEl.empty();
		this.bodyEl = null;
	}
}

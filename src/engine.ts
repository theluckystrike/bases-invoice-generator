export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';

export interface InvoiceLineNote {
	path: string;
	title: string;
	folder?: string;
	tags?: string[];
	date?: string;
	properties?: Record<string, unknown>;
}

export interface BaseInvoiceConfig {
	viewName: string;
	scopeFolder: string;
	scopeTag: string;
	invoicePrefix: string;
	baseCurrency: string;
	taxRatePercent: number;
	dueDays: number;
	defaultRate: number;
}

export interface InvoiceLineItem {
	path: string;
	description: string;
	client: string;
	currency: string;
	quantity: number;
	unitPrice: number;
	discountPercent: number;
	subtotal: number;
	taxExempt: boolean;
	status: InvoiceStatus;
	date: string;
}

export interface GeneratedInvoice {
	invoiceId: string;
	client: string;
	currency: string;
	issueDate: string;
	dueDate: string;
	status: InvoiceStatus;
	lineCount: number;
	subtotal: number;
	discountTotal: number;
	taxableSubtotal: number;
	taxRatePercent: number;
	taxAmount: number;
	grandTotal: number;
	paidAmount: number;
	balanceDue: number;
	items: InvoiceLineItem[];
}

export interface CurrencySummaryRow {
	currency: string;
	invoiceCount: number;
	nativeTotal: number;
	fxRateToBase: number;
	baseTotal: number;
	baseTaxTotal: number;
	baseBalanceDue: number;
}

export interface InvoiceReportInput {
	notes: InvoiceLineNote[];
	viewName?: string;
	scopeFolder?: string;
	scopeTag?: string;
	invoicePrefix?: string;
	startingSequence?: number;
	baseCurrency?: string;
	taxRatePercent?: number;
	dueDays?: number;
	defaultRate?: number;
	referenceDateIso?: string;
	fxRatesToUsd?: Record<string, number>;
	isPro?: boolean;
}

export interface InvoiceReport {
	viewName: string;
	referenceDateIso: string;
	baseCurrency: string;
	totalLineItems: number;
	clientCount: number;
	invoiceCount: number;
	totalSubtotalBase: number;
	totalTaxBase: number;
	totalInvoicedBase: number;
	totalPaidBase: number;
	totalOutstandingBase: number;
	invoices: GeneratedInvoice[];
	currencySummaries: CurrencySummaryRow[];
	truncated: boolean;
	proNoticeNeeded: boolean;
	markdownReport: string;
	csvContent: string;
	invoiceMarkdown: string;
}

export const FREE_MAX_CLIENTS = 3;
export const FREE_MAX_ROWS = 100;
export const PRO_MAX_CLIENTS = 100;
export const PRO_MAX_ROWS = 5000;

export const DEFAULT_FX_TO_USD: Record<string, number> = {
	USD: 1,
	EUR: 1.08,
	GBP: 1.27,
	CAD: 0.73,
	AUD: 0.65,
	PLN: 0.25,
	CHF: 1.13,
	JPY: 0.0067,
};

export function roundMoney(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function normalizeCurrency(raw: unknown, fallback = 'USD'): string {
	if (typeof raw === 'string' && raw.trim()) {
		const clean = raw.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
		if (clean.length === 3) return clean;
	}
	return fallback.toUpperCase().slice(0, 3) || 'USD';
}

export function convertCurrency(
	amount: number,
	fromCurrency: string,
	toCurrency: string,
	ratesToUsd: Record<string, number> = DEFAULT_FX_TO_USD,
): number {
	const from = normalizeCurrency(fromCurrency);
	const to = normalizeCurrency(toCurrency);
	if (from === to) return roundMoney(amount);
	const fromRate = ratesToUsd[from] ?? DEFAULT_FX_TO_USD[from] ?? 1;
	const toRate = ratesToUsd[to] ?? DEFAULT_FX_TO_USD[to] ?? 1;
	if (toRate <= 0) return roundMoney(amount);
	return roundMoney((amount * fromRate) / toRate);
}

export function formatInvoiceId(prefix: string, year: number, sequence: number): string {
	const cleanPrefix = (prefix || 'INV').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'INV';
	const seq = Math.max(1, Math.floor(sequence));
	return `${cleanPrefix}-${year}-${String(seq).padStart(4, '0')}`;
}

export function addDaysIso(isoDate: string, days: number): string {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
	if (!match) return isoDate;
	const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
	dt.setUTCDate(dt.getUTCDate() + Math.max(0, Math.round(days)));
	return dt.toISOString().slice(0, 10);
}

export function formatMoney(amount: number, currency = 'USD'): string {
	const code = normalizeCurrency(currency);
	const sym: Record<string, string> = {
		USD: '$',
		EUR: '€',
		GBP: '£',
	};
	const rounded = roundMoney(amount).toFixed(2);
	return sym[code] ? `${sym[code]}${rounded}` : `${code} ${rounded}`;
}

export function normalizeStatus(raw: unknown, dueDate: string, referenceDateIso: string): InvoiceStatus {
	const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
	if (s === 'paid' || s === 'settled') return 'paid';
	if (s === 'overdue') return 'overdue';
	if (s === 'sent' || s === 'issued') {
		return dueDate < referenceDateIso ? 'overdue' : 'sent';
	}
	return 'draft';
}

export function parseBaseInvoiceConfig(source: string): BaseInvoiceConfig {
	const cfg: BaseInvoiceConfig = {
		viewName: 'Client invoices',
		scopeFolder: '',
		scopeTag: '',
		invoicePrefix: 'INV',
		baseCurrency: 'USD',
		taxRatePercent: 0,
		dueDays: 30,
		defaultRate: 120,
	};
	for (const rawLine of source.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line || line.startsWith('#')) continue;
		const folderMatch = /file\.inFolder\(["']([^"']+)["']\)/.exec(line);
		if (folderMatch?.[1]) cfg.scopeFolder = folderMatch[1].trim();
		const tagMatch = /file\.hasTag\(["']#?([^"']+)["']\)/.exec(line);
		if (tagMatch?.[1]) cfg.scopeTag = tagMatch[1].trim();

		const kv = /^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/.exec(line);
		if (!kv) continue;
		const key = kv[1]?.toLowerCase() ?? '';
		const val = (kv[2] ?? '').trim().replace(/^["']|["']$/g, '');
		if (key === 'name' || key === 'view_name') cfg.viewName = val || cfg.viewName;
		else if (key === 'folder' || key === 'scope_folder') cfg.scopeFolder = val;
		else if (key === 'tag' || key === 'scope_tag') cfg.scopeTag = val.replace(/^#/, '');
		else if (key === 'invoice_prefix' || key === 'prefix') cfg.invoicePrefix = val || 'INV';
		else if (key === 'currency' || key === 'base_currency') cfg.baseCurrency = normalizeCurrency(val, 'USD');
		else if (key === 'tax_rate' || key === 'tax_percent') {
			const n = Number(val);
			if (Number.isFinite(n)) cfg.taxRatePercent = Math.max(0, Math.min(50, n));
		} else if (key === 'due_days') {
			const n = Number(val);
			if (Number.isFinite(n)) cfg.dueDays = Math.max(0, Math.min(180, Math.round(n)));
		} else if (key === 'default_rate') {
			const n = Number(val);
			if (Number.isFinite(n)) cfg.defaultRate = Math.max(0, Math.min(50000, n));
		}
	}
	return cfg;
}

function escapeCsvCell(value: string | number): string {
	const str = String(value);
	if (/[",\r\n]/.test(str)) {
		return `"${str.replace(/"/g, '""')}"`;
	}
	return str;
}

function matchesScope(note: InvoiceLineNote, scopeFolder: string, scopeTag: string): boolean {
	if (scopeFolder) {
		const normFolder = scopeFolder.replace(/^\/+|\/+$/g, '').toLowerCase();
		const noteFolder = (note.folder ?? note.path.split('/').slice(0, -1).join('/')).toLowerCase();
		if (noteFolder !== normFolder && !noteFolder.startsWith(`${normFolder}/`)) return false;
	}
	if (scopeTag) {
		const target = scopeTag.replace(/^#/, '').toLowerCase();
		const tags = (note.tags ?? []).map((t) => t.replace(/^#/, '').toLowerCase());
		if (!tags.includes(target)) return false;
	}
	return true;
}

function toNum(v: unknown, fallback = 0): number {
	const n = Number(v);
	return Number.isFinite(n) ? n : fallback;
}

function toBool(v: unknown, fallback = false): boolean {
	if (typeof v === 'boolean') return v;
	if (typeof v === 'string') {
		const s = v.trim().toLowerCase();
		if (s === 'true' || s === 'yes' || s === '1') return true;
		if (s === 'false' || s === 'no' || s === '0') return false;
	}
	return fallback;
}

export function buildInvoiceGeneratorReport(input: InvoiceReportInput): InvoiceReport {
	const viewName = (input.viewName ?? 'Client invoices').trim() || 'Client invoices';
	const referenceDateIso = input.referenceDateIso ?? '2026-12-02';
	const year = Number(referenceDateIso.slice(0, 4)) || 2026;
	const scopeFolder = (input.scopeFolder ?? '').trim();
	const scopeTag = (input.scopeTag ?? '').trim();
	const invoicePrefix = (input.invoicePrefix ?? 'INV').trim() || 'INV';
	const startingSequence = Math.max(1, Math.floor(input.startingSequence ?? 1));
	const baseCurrency = normalizeCurrency(input.baseCurrency, 'USD');
	const taxRatePercent = Math.max(0, Math.min(50, toNum(input.taxRatePercent, 0)));
	const dueDays = Math.max(0, Math.min(180, Math.round(toNum(input.dueDays, 30))));
	const defaultRate = Math.max(0, toNum(input.defaultRate, 120));
	const fxRates = { ...DEFAULT_FX_TO_USD, ...(input.fxRatesToUsd ?? {}) };
	const isPro = Boolean(input.isPro);

	const maxClients = isPro ? PRO_MAX_CLIENTS : FREE_MAX_CLIENTS;
	const maxRows = isPro ? PRO_MAX_ROWS : FREE_MAX_ROWS;

	const parsedItems: InvoiceLineItem[] = [];
	for (const note of input.notes) {
		if (!matchesScope(note, scopeFolder, scopeTag)) continue;
		const props = note.properties ?? {};
		if (props.billable !== undefined && !toBool(props.billable, true)) continue;

		const clientRaw = props.client ?? props.customer ?? props.account;
		const client = typeof clientRaw === 'string' && clientRaw.trim() ? clientRaw.trim() : 'Unassigned';
		const currency = normalizeCurrency(props.currency, baseCurrency);

		let quantity = 1;
		let unitPrice = 0;
		if (props.amount !== undefined && Number.isFinite(Number(props.amount))) {
			quantity = 1;
			unitPrice = Math.max(0, Number(props.amount));
		} else if (props.hours !== undefined && Number.isFinite(Number(props.hours))) {
			quantity = Math.max(0, Number(props.hours));
			unitPrice = Math.max(0, toNum(props.rate ?? props.unit_price ?? props.hourly_rate, defaultRate));
		} else {
			quantity = Math.max(0, toNum(props.quantity ?? props.qty, 1));
			unitPrice = Math.max(0, toNum(props.unit_price ?? props.rate ?? props.price, 0));
		}

		const discountPercent = Math.max(0, Math.min(100, toNum(props.discount_percent ?? props.discount, 0)));
		const gross = roundMoney(quantity * unitPrice);
		const subtotal = roundMoney(gross * (1 - discountPercent / 100));
		if (subtotal <= 0 && gross <= 0) continue;

		const itemDate =
			typeof props.invoice_date === 'string' && props.invoice_date.trim()
				? props.invoice_date.trim().slice(0, 10)
				: note.date?.slice(0, 10) ?? referenceDateIso;
		const dueDate =
			typeof props.due_date === 'string' && props.due_date.trim()
				? props.due_date.trim().slice(0, 10)
				: addDaysIso(itemDate, dueDays);

		parsedItems.push({
			path: note.path,
			description:
				typeof props.description === 'string' && props.description.trim()
					? props.description.trim()
					: note.title,
			client,
			currency,
			quantity: roundMoney(quantity),
			unitPrice: roundMoney(unitPrice),
			discountPercent: roundMoney(discountPercent),
			subtotal,
			taxExempt: toBool(props.tax_exempt, false),
			status: normalizeStatus(props.status, dueDate, referenceDateIso),
			date: itemDate,
		});
	}

	parsedItems.sort((a, b) => a.client.localeCompare(b.client) || a.currency.localeCompare(b.currency) || a.date.localeCompare(b.date) || a.path.localeCompare(b.path));

	const distinctClients = [...new Set(parsedItems.map((i) => i.client))];
	const exceededRows = parsedItems.length > maxRows;
	const exceededClients = distinctClients.length > maxClients;
	const truncated = exceededRows || exceededClients;

	const allowedClients = new Set(distinctClients.slice(0, maxClients));
	const keptItems = parsedItems.filter((item) => allowedClients.has(item.client)).slice(0, maxRows);

	const groups = new Map<string, InvoiceLineItem[]>();
	for (const item of keptItems) {
		const key = `${item.client}||${item.currency}`;
		const list = groups.get(key) ?? [];
		list.push(item);
		groups.set(key, list);
	}

	const invoices: GeneratedInvoice[] = [];
	let seq = startingSequence;
	for (const items of groups.values()) {
		const first = items[0];
		if (!first) continue;
		const issueDate = items.reduce((max, i) => (i.date > max ? i.date : max), first.date);
		const dueDate = addDaysIso(issueDate, dueDays);
		let grossSum = 0;
		let subtotal = 0;
		let taxableSubtotal = 0;
		let paidSubtotal = 0;
		let hasOverdue = false;
		let hasSent = false;
		let allPaid = true;

		for (const item of items) {
			grossSum += roundMoney(item.quantity * item.unitPrice);
			subtotal += item.subtotal;
			if (!item.taxExempt) taxableSubtotal += item.subtotal;
			if (item.status === 'paid') {
				paidSubtotal += item.subtotal;
			} else {
				allPaid = false;
				if (item.status === 'overdue') hasOverdue = true;
				if (item.status === 'sent') hasSent = true;
			}
		}

		subtotal = roundMoney(subtotal);
		const discountTotal = roundMoney(Math.max(0, grossSum - subtotal));
		taxableSubtotal = roundMoney(taxableSubtotal);
		const taxAmount = roundMoney((taxableSubtotal * taxRatePercent) / 100);
		const grandTotal = roundMoney(subtotal + taxAmount);
		const paidRatio = subtotal > 0 ? paidSubtotal / subtotal : 0;
		const paidAmount = allPaid ? grandTotal : roundMoney(grandTotal * paidRatio);
		const balanceDue = roundMoney(Math.max(0, grandTotal - paidAmount));
		const status: InvoiceStatus = allPaid
			? 'paid'
			: hasOverdue
				? 'overdue'
				: hasSent
					? 'sent'
					: 'draft';

		invoices.push({
			invoiceId: formatInvoiceId(invoicePrefix, year, seq++),
			client: first.client,
			currency: first.currency,
			issueDate,
			dueDate,
			status,
			lineCount: items.length,
			subtotal,
			discountTotal,
			taxableSubtotal,
			taxRatePercent,
			taxAmount,
			grandTotal,
			paidAmount,
			balanceDue,
			items,
		});
	}

	const currencyMap = new Map<string, CurrencySummaryRow>();
	let totalSubtotalBase = 0;
	let totalTaxBase = 0;
	let totalInvoicedBase = 0;
	let totalPaidBase = 0;
	let totalOutstandingBase = 0;

	for (const inv of invoices) {
		const subBase = convertCurrency(inv.subtotal, inv.currency, baseCurrency, fxRates);
		const taxBase = convertCurrency(inv.taxAmount, inv.currency, baseCurrency, fxRates);
		const grandBase = convertCurrency(inv.grandTotal, inv.currency, baseCurrency, fxRates);
		const paidBase = convertCurrency(inv.paidAmount, inv.currency, baseCurrency, fxRates);
		const dueBase = convertCurrency(inv.balanceDue, inv.currency, baseCurrency, fxRates);

		totalSubtotalBase = roundMoney(totalSubtotalBase + subBase);
		totalTaxBase = roundMoney(totalTaxBase + taxBase);
		totalInvoicedBase = roundMoney(totalInvoicedBase + grandBase);
		totalPaidBase = roundMoney(totalPaidBase + paidBase);
		totalOutstandingBase = roundMoney(totalOutstandingBase + dueBase);

		const existing = currencyMap.get(inv.currency);
		const fxRateToBase = convertCurrency(1, inv.currency, baseCurrency, fxRates);
		if (existing) {
			existing.invoiceCount += 1;
			existing.nativeTotal = roundMoney(existing.nativeTotal + inv.grandTotal);
			existing.baseTotal = roundMoney(existing.baseTotal + grandBase);
			existing.baseTaxTotal = roundMoney(existing.baseTaxTotal + taxBase);
			existing.baseBalanceDue = roundMoney(existing.baseBalanceDue + dueBase);
		} else {
			currencyMap.set(inv.currency, {
				currency: inv.currency,
				invoiceCount: 1,
				nativeTotal: inv.grandTotal,
				fxRateToBase,
				baseTotal: grandBase,
				baseTaxTotal: taxBase,
				baseBalanceDue: dueBase,
			});
		}
	}

	const currencySummaries = isPro
		? [...currencyMap.values()].sort((a, b) => a.currency.localeCompare(b.currency))
		: [];

	const mdLines: string[] = [
		`# ${viewName}`,
		'',
		`Reference date: ${referenceDateIso} (${baseCurrency} reporting base)`,
		'',
		'| Metric | Value |',
		'| --- | --- |',
		`| Invoices | ${invoices.length} |`,
		`| Line items | ${keptItems.length} |`,
		`| Total invoiced | ${formatMoney(totalInvoicedBase, baseCurrency)} |`,
		`| Tax total | ${formatMoney(totalTaxBase, baseCurrency)} |`,
		`| Outstanding balance | ${formatMoney(totalOutstandingBase, baseCurrency)} |`,
	];

	if (invoices.length > 0) {
		mdLines.push('', '## Client invoices', '', '| Invoice ID | Client | Currency | Subtotal | Tax | Total | Balance | Status |', '| --- | --- | --- | ---: | ---: | ---: | ---: | --- |');
		for (const inv of invoices) {
			mdLines.push(
				`| ${inv.invoiceId} | ${inv.client} | ${inv.currency} | ${formatMoney(inv.subtotal, inv.currency)} | ${formatMoney(inv.taxAmount, inv.currency)} | ${formatMoney(inv.grandTotal, inv.currency)} | ${formatMoney(inv.balanceDue, inv.currency)} | ${inv.status} |`,
			);
		}
	}

	if (isPro && currencySummaries.length > 0) {
		mdLines.push('', '## Multi-currency summary', '', `| Currency | Invoices | Native total | FX to ${baseCurrency} | ${baseCurrency} total | ${baseCurrency} balance |`, '| --- | ---: | ---: | ---: | ---: | ---: |');
		for (const row of currencySummaries) {
			mdLines.push(
				`| ${row.currency} | ${row.invoiceCount} | ${formatMoney(row.nativeTotal, row.currency)} | ${row.fxRateToBase.toFixed(2)} | ${formatMoney(row.baseTotal, baseCurrency)} | ${formatMoney(row.baseBalanceDue, baseCurrency)} |`,
			);
		}
	}

	let csvContent = '';
	let invoiceMarkdown = '';
	if (isPro && invoices.length > 0) {
		const csvRows = [
			[
				'invoice_id',
				'client',
				'issue_date',
				'due_date',
				'currency',
				'line_items',
				'subtotal',
				'discount_total',
				'tax_rate_percent',
				'tax_amount',
				'grand_total',
				'paid_amount',
				'balance_due',
				'base_currency',
				'grand_total_base',
				'status',
			].join(','),
		];
		for (const inv of invoices) {
			const baseGrand = convertCurrency(inv.grandTotal, inv.currency, baseCurrency, fxRates);
			csvRows.push(
				[
					escapeCsvCell(inv.invoiceId),
					escapeCsvCell(inv.client),
					escapeCsvCell(inv.issueDate),
					escapeCsvCell(inv.dueDate),
					escapeCsvCell(inv.currency),
					inv.lineCount,
					inv.subtotal.toFixed(2),
					inv.discountTotal.toFixed(2),
					inv.taxRatePercent.toFixed(2),
					inv.taxAmount.toFixed(2),
					inv.grandTotal.toFixed(2),
					inv.paidAmount.toFixed(2),
					inv.balanceDue.toFixed(2),
					escapeCsvCell(baseCurrency),
					baseGrand.toFixed(2),
					escapeCsvCell(inv.status),
				].join(','),
			);
		}
		csvContent = csvRows.join('\n');

		const invMd: string[] = [];
		for (const inv of invoices) {
			invMd.push(`## ${inv.invoiceId} (${inv.client})`, '', `Issue date: ${inv.issueDate} | Due date: ${inv.dueDate} | Status: ${inv.status}`, '', '| Item | Qty | Unit price | Discount | Subtotal |', '| --- | ---: | ---: | ---: | ---: |');
			for (const item of inv.items) {
				invMd.push(`| ${item.description} | ${item.quantity} | ${formatMoney(item.unitPrice, inv.currency)} | ${item.discountPercent}% | ${formatMoney(item.subtotal, inv.currency)} |`);
			}
			invMd.push('', `Subtotal: ${formatMoney(inv.subtotal, inv.currency)} | Tax (${inv.taxRatePercent}%): ${formatMoney(inv.taxAmount, inv.currency)} | Total: ${formatMoney(inv.grandTotal, inv.currency)} | Balance due: ${formatMoney(inv.balanceDue, inv.currency)}`, '');
		}
		invoiceMarkdown = invMd.join('\n').trim();
	}

	return {
		viewName,
		referenceDateIso,
		baseCurrency,
		totalLineItems: keptItems.length,
		clientCount: [...new Set(keptItems.map((i) => i.client))].length,
		invoiceCount: invoices.length,
		totalSubtotalBase,
		totalTaxBase,
		totalInvoicedBase,
		totalPaidBase,
		totalOutstandingBase,
		invoices,
		currencySummaries,
		truncated,
		proNoticeNeeded: truncated && !isPro,
		markdownReport: mdLines.join('\n'),
		csvContent,
		invoiceMarkdown,
	};
}

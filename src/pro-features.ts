export interface ProFeatureEntry {
	id: string;
	line: string;
	gate: {
		file: string;
		text: string;
	};
}

export const PRO_FEATURES: ProFeatureEntry[] = [
	{
		id: 'unlimited-clients-rows',
		line: 'Raise capacity to 100 clients and 5,000 billable rows beyond the 3-client and 100-row free cap.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (report.proNoticeNeeded && !isPro()) { proNotice(LARGE_LEDGER_PRO_LEAD); }',
		},
	},
	{
		id: 'multi-currency-summary',
		line: 'Convert multi-currency invoices into one consolidated base currency summary with FX rates.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (this.showMultiCurrency && !isPro()) { proNotice(MULTICURRENCY_PRO_LEAD); }',
		},
	},
	{
		id: 'vault-csv-ledger-export',
		line: 'Write RFC-4180 accounting CSV ledgers and itemized Markdown client invoices into your vault.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(CSV_LEDGER_PRO_LEAD); return; }',
		},
	},
];

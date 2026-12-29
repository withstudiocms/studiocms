#!/usr/bin/env node

import { ListGenerator } from './shared';

const BLOCKLIST_URL =
	'https://raw.githubusercontent.com/danielmiessler/SecLists/refs/heads/master/Passwords/Common-Credentials/10k-most-common.txt';
const OUTPUT_FILE = './src/utils/lists/passwords.ts';

/**
 * Main function to download and update the passwords file
 */
async function updatePasswordBlocklist() {
	console.log('📥 Running password blocklist update...');

	const generator = new ListGenerator(BLOCKLIST_URL, OUTPUT_FILE);

	generator.appendStub(`
// Canonicalize passwords for stable comparisons.
const canonicalizePassword = (pass: string): string =>
	(pass ?? '').trim().normalize('NFKC').toLowerCase();

// Prefer using this predicate to avoid exposing the mutable Set.
export const isReservedPassword = (pass: string): boolean => {
	const normalized = canonicalizePassword(pass);
	return list.has(normalized);
};
	`);

	await generator.generateList();
}

// Run the script if called directly
updatePasswordBlocklist();

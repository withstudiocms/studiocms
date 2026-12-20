#!/usr/bin/env node

import { ListGenerator } from './shared';

const BLOCKLIST_URL =
	'https://raw.githubusercontent.com/marteinn/The-Big-Username-Blocklist/main/list.txt';
const OUTPUT_FILE = './src/utils/lists/usernames.ts';

/**
 * Main function to download and update the usernames file
 */
async function updateUsernameBlocklist() {
	console.log('📥 Running username blocklist update...');

	const generator = new ListGenerator(BLOCKLIST_URL, OUTPUT_FILE);

	generator.appendStub(`
// Canonicalize usernames for stable comparisons.
const canonicalizeUsername = (name: string): string =>
	(name ?? '').trim().normalize('NFKC').toLowerCase();

// Prefer using this predicate to avoid exposing the mutable Set.
export const isReservedUsername = (name: string): boolean => {
	const normalized = canonicalizeUsername(name);
	return list.has(normalized);
};
	`);

	await generator.generateList();
}

updateUsernameBlocklist();

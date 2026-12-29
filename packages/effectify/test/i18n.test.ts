import { randomUUID } from 'node:crypto';
import * as allure from 'allure-js-commons';
import { Effect, Schema } from 'effect';
import { Atom, AtomRegistry } from 'effect/reactivity';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { browser, createI18n, formatter, localeFrom } from '../src/i18n.js';
import { persistentAtom, testRegistry } from '../src/stores.js';
import { parentSuiteName, sharedTags } from './test-utils.js';

const localSuiteName = 'i18n Utilities';

describe(parentSuiteName, () => {
	afterEach(() => vi.unstubAllGlobals());

	test('browser detects the first supported navigator language', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('browser Locale Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should choose the first supported language in browser order', async () => {
			vi.stubGlobal('navigator', {
				languages: ['es-ES', 'fr-FR', 'en-US'],
				language: 'es-ES',
			});
			const locale = browser({ available: ['en-US', 'fr-FR'] as const, fallback: 'en-US' });

			expect(testRegistry.get(locale)).toBe('fr-FR');
		});
	});

	test('browser uses the fallback when there is no supported locale or navigator', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('browser Locale Fallback Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should use the configured fallback when no language matches', async () => {
			vi.stubGlobal('navigator', { languages: ['es-ES'], language: 'es-ES' });
			const locale = browser({ available: ['fr-FR', 'de-DE'] as const, fallback: 'de-DE' });

			expect(testRegistry.get(locale)).toBe('de-DE');
		});

		await allure.step('Should use the fallback during server rendering', async () => {
			vi.stubGlobal('navigator', undefined);
			const locale = browser({ available: ['fr-FR', 'de-DE'] as const, fallback: 'fr-FR' });

			expect(testRegistry.get(locale)).toBe('fr-FR');
		});
	});

	test('localeFrom uses the first defined locale source', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('localeFrom Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should skip undefined sources and use the first locale', async () => {
			type Locale = 'en' | 'fr' | 'de';
			const schema = Schema.optional(Schema.Literals(['en', 'fr', 'de']));
			const localeSettings = persistentAtom({
				key: `effectify/test/locale-from/source-priority/${randomUUID()}`,
				schema,
				defaultValue: () => undefined,
			});
			const systemLocale = Atom.make<Locale | undefined>(undefined);
			const browserLocale = Atom.make<Locale | undefined>('fr');
			const fallbackLocale = Atom.make<Locale>('en');
			const locale = localeFrom(localeSettings, systemLocale, browserLocale, fallbackLocale);

			expect(testRegistry.get(locale)).toBe('fr');

			testRegistry.set(systemLocale, 'de');
			expect(testRegistry.get(locale)).toBe('de');
		});
	});

	test('localeFrom persists explicit locale selections ahead of the browser locale', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('localeFrom Persistence Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should retain the explicit selection when sources change', async () => {
			vi.stubGlobal('navigator', { languages: ['fr'], language: 'fr' });
			type Locale = 'en' | 'fr';
			const schema = Schema.optional(Schema.Literals(['en', 'fr']));
			const localeSettings = persistentAtom({
				key: `effectify/test/locale-from/persisted-selection/${randomUUID()}`,
				schema,
				defaultValue: () => undefined,
			});
			const browserLocale = browser({ available: ['en', 'fr'] as const });
			const locale = localeFrom(localeSettings, browserLocale);

			expect(testRegistry.get(locale)).toBe('fr');
			testRegistry.set(locale, 'en');
			expect(testRegistry.get(locale)).toBe('en');
		});
	});

	test('formatter follows locale changes for number, relative time, and date', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('formatter Tests');
		await allure.tags(...sharedTags);

		await allure.step('Should format values using the active locale', async () => {
			type Locale = 'en-US' | 'de-DE';
			const locale = Atom.make<Locale>('en-US');
			const format = formatter(locale);
			const date = new Date('2025-01-02T03:04:05.000Z');
			const dateOptions: Intl.DateTimeFormatOptions = { timeZone: 'UTC' };

			const english = testRegistry.get(format);
			expect(english.number(1234.5)).toBe('1,234.5');
			expect(english.number(1234.5)).toBe(new Intl.NumberFormat('en-US').format(1234.5));
			expect(english.relativeTime(-1, 'day')).toBe(
				new Intl.RelativeTimeFormat('en-US').format(-1, 'day')
			);
			expect(english.time(date, dateOptions)).toBe(
				new Intl.DateTimeFormat('en-US', dateOptions).format(date)
			);

			testRegistry.set(locale, 'de-DE');
			const german = testRegistry.get(format);
			expect(german.number(1234.5)).toBe('1.234,5');
			expect(german.number(1234.5)).toBe(new Intl.NumberFormat('de-DE').format(1234.5));
			expect(german.relativeTime(-1, 'day')).toBe(
				new Intl.RelativeTimeFormat('de-DE').format(-1, 'day')
			);
			expect(german.time(date, dateOptions)).toBe(
				new Intl.DateTimeFormat('de-DE', dateOptions).format(date)
			);
		});
	});

	test('createI18n loads locale messages and reuses its cache', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('createI18n Tests');
		await allure.tags(...sharedTags);

		await allure.step(
			'Should load translations when locale changes and cache the result',
			async () => {
				type Locale = 'en' | 'fr';
				const locale = Atom.make<Locale>('en');
				const requests: Array<{ locale: Locale; components: string[] }> = [];
				const i18n = createI18n(locale, {
					baseLocale: 'en',
					get: async (code, components) => {
						requests.push({ locale: code, components });
						return { header: { title: code === 'fr' ? 'Bonjour' : 'Hello' } };
					},
				});
				const messages = i18n('header', { title: 'Hello' });

				const readMessages = () =>
					Effect.runPromise(
						AtomRegistry.getResult(testRegistry, messages, { suspendOnWaiting: true })
					);

				expect(await readMessages()).toEqual({ title: 'Hello' });
				testRegistry.set(locale, 'fr');
				expect(await readMessages()).toEqual({ title: 'Bonjour' });
				expect(requests).toEqual([{ locale: 'fr', components: ['header'] }]);
				expect(i18n.cache.fr?.header).toEqual({ title: 'Bonjour' });

				testRegistry.set(locale, 'en');
				expect(await readMessages()).toEqual({ title: 'Hello' });
				testRegistry.set(locale, 'fr');
				expect(await readMessages()).toEqual({ title: 'Bonjour' });
				expect(requests).toHaveLength(1);
			}
		);
	});
});

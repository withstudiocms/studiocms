import { Effect, Schema } from 'effect';
import { AtomRegistry } from 'effect/reactivity';
import { browser, createI18n, formatter, localeFrom } from '../src/i18n.js';
import { persistentAtom, registry } from '../src/stores.js';

const localeSettings = persistentAtom({
	key: 'effectify/scratchpad/i18n/locale',
	schema: Schema.optional(Schema.Literals(['en-US', 'fr-FR'])),
	defaultValue: () => undefined,
});
//    ^ localeSettings: Writable<"en-US" | "fr-FR" | undefined, "en-US" | "fr-FR" | undefined>

const locale = localeFrom(
	localeSettings,
	browser({ available: ['en-US', 'fr-FR'] as const, fallback: 'en-US' })
);
//    ^ locale: Atom.Writable<"en-US" | "fr-FR", "en-US" | "fr-FR">

const format = formatter(locale);
//    ^ format: Atom.Atom<Formatter>

const i18n = createI18n(locale, {
	baseLocale: 'en-US',
	get: async (code, components) =>
		Object.fromEntries(
			components.map((component) => [
				component,
				code === 'fr-FR' ? { title: 'Bienvenue', description: 'Un message localisé.' } : {},
			])
		),
});
//    ^ i18n: I18n<"en-US" | "fr-FR">

const welcomeMessages = i18n('welcome', {
	title: 'Welcome',
	description: 'A localized message.',
});
//    ^ welcomeMessages: I18nMessages<{ title: string; description: string; }, "en-US" | "fr-FR">

const showCurrentLocale = async (label: string) => {
	const [currentLocale, messages] = await Promise.all([
		Promise.resolve(registry.get(locale)),
		Effect.runPromise(
			AtomRegistry.getResult(registry, welcomeMessages, { suspendOnWaiting: true })
		),
	]);
	const localizedFormat = registry.get(format);
	const date = new Date('2025-01-02T03:04:05.000Z');

	console.log(`${label}: ${currentLocale}`);
	console.log(messages.title);
	console.log(localizedFormat.number(1234.5));
	console.log(localizedFormat.relativeTime(-1, 'day'));
	console.log(localizedFormat.time(date, { dateStyle: 'medium', timeZone: 'UTC' }));
};
//    ^ showCurrentLocale: (label: string) => Promise<void>

await showCurrentLocale('Browser locale');
// Browser locale: fr-FR
// Bienvenue
// 1 234,5
// il y a 1 jour
// 2 janv. 2025

registry.set(locale, 'en-US');
//    ^ void

await showCurrentLocale('Persisted locale');
// Persisted locale: en-US
// Welcome
// 1,234.5
// 1 day ago
// Jan 2, 2025

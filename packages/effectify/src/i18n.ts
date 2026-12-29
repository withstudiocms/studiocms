import { Data, Effect } from 'effect';
import { type AsyncResult, Atom } from 'effect/reactivity';

/**
 * Creates a writable locale atom that prefers a persisted selection, then returns
 * the first defined locale from its sources.
 */
export function localeFrom<Locale extends string>(
	selectedLocale: Atom.Writable<Locale | undefined>,
	...sources: [...Atom.Atom<Locale | undefined>[], Atom.Atom<Locale>]
): Atom.Writable<Locale, Locale> {
	return Atom.writable(
		(get) => {
			const selected = get(selectedLocale);
			if (selected !== undefined) return selected;

			for (const source of sources) {
				const locale = get(source);
				if (locale !== undefined) return locale;
			}

			throw new Error('localeFrom requires a defined fallback locale source');
		},
		(ctx, locale: Locale) => ctx.set(selectedLocale, locale)
	).pipe(Atom.keepAlive);
}

/**
 * Options for detecting the browser locale.
 */
export type BrowserLocaleOptions<Locales extends readonly string[]> =
	Extract<Locales[number], 'en'> extends never
		? { available: Locales; fallback: Locales[number] }
		: { available: Locales; fallback?: Locales[number] };

/**
 * Creates an atom that detects the first supported browser locale, with an SSR-safe fallback.
 */
export function browser<const Locales extends readonly string[]>(
	options: BrowserLocaleOptions<Locales>
): Atom.Atom<Locales[number]> {
	const fallback = options.fallback ?? ('en' as Locales[number]);

	return Atom.make(() => {
		if (typeof navigator === 'undefined') return fallback;

		const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
		for (const language of languages) {
			if (options.available.includes(language as Locales[number])) {
				return language as Locales[number];
			}
		}

		return fallback;
	});
}

/**
 * Formatter interface for locale-aware formatting of numbers, relative time, and dates.
 */
export interface Formatter {
	/**
	 * Formats a number according to the current locale.
	 */
	number(num: number, options?: Intl.NumberFormatOptions): string;
	/**
	 * Formats a relative time according to the current locale.
	 */
	relativeTime(
		num: number,
		unit: Intl.RelativeTimeFormatUnit,
		options?: Intl.RelativeTimeFormatOptions
	): string;
	/**
	 * Formats a date and time according to the current locale.
	 */
	time(date?: Date | number, options?: Intl.DateTimeFormatOptions): string;
}

/**
 * Creates a formatter atom that updates whenever the locale atom changes.
 */
export function formatter<Locale extends string>(locale: Atom.Atom<Locale>): Atom.Atom<Formatter> {
	return Atom.make<Formatter>((get) => {
		const currentLocale = get(locale);

		return {
			number: (num, options) => new Intl.NumberFormat(currentLocale, options).format(num),
			relativeTime: (num, unit, options) =>
				new Intl.RelativeTimeFormat(currentLocale, options).format(num, unit),
			time: (date, options) => new Intl.DateTimeFormat(currentLocale, options).format(date),
		};
	});
}

/**
 * Translation record type.
 */
export type TranslationRecord = Record<string, unknown>;

/**
 * Translation components type.
 */
export type TranslationComponents = Record<string, TranslationRecord>;

/**
 * I18n processor interface.
 */
export interface I18nProcessor {
	readonly from: Atom.Atom<unknown>;
}

/**
 * Error class for I18n load failures.
 */
export class I18nLoadError extends Data.TaggedError('effectify/i18n.I18nLoadError')<{
	cause: unknown;
}> {}

/**
 * Translation preprocessor type.
 */
export type TranslationPreprocessor = (input: TranslationRecord) => TranslationRecord;

/**
 * Options for creating an I18n instance.
 */
export interface CreateI18nOptions<Locale extends string> {
	baseLocale?: Locale;
	cache?: Partial<Record<Locale, TranslationComponents>>;
	get: (
		locale: Locale,
		components: string[]
	) => Promise<TranslationComponents | TranslationComponents[]>;
	preprocessors?: readonly TranslationPreprocessor[];
	processors?: readonly I18nProcessor[];
}

/**
 * I18n messages type.
 */
export type I18nMessages<Body extends TranslationRecord, Locale extends string> = Atom.Atom<
	AsyncResult.AsyncResult<Body, I18nLoadError>
> & {
	readonly i18n: I18n<Locale>;
};

/**
 * I18n instance interface.
 */
export interface I18n<Locale extends string> {
	readonly cache: Partial<Record<Locale, TranslationComponents>>;
	readonly loading: Atom.Atom<boolean>;
	<Body extends TranslationRecord>(componentName: string, base: Body): I18nMessages<Body, Locale>;
}

/**
 * Translation transform type.
 */
type TranslationTransform = (locale: string, input: unknown, args: unknown[]) => unknown;

/**
 * Type guard for translation transform objects.
 */
const isTranslationTransform = (
	value: unknown
): value is { input: unknown; transform: TranslationTransform } =>
	typeof value === 'object' &&
	value !== null &&
	'input' in value &&
	'transform' in value &&
	typeof value.transform === 'function';

/**
 * Creates a callable i18n definition helper. Each component returns an async-result
 * atom that starts with its base messages and loads locale-specific messages on demand.
 */
export function createI18n<Locale extends string>(
	locale: Atom.Atom<Locale>,
	options: CreateI18nOptions<Locale>
): I18n<Locale> {
	const baseLocale = options.baseLocale ?? ('en' as Locale);
	const cache: Partial<Record<Locale, TranslationComponents>> = { ...options.cache };
	cache[baseLocale] ??= {};

	const pendingLoads = Atom.make(0);
	const loading = Atom.make((get) => get(pendingLoads) > 0).pipe(Atom.keepAlive);
	const preprocessors = options.preprocessors ?? [];

	const preprocess = (translations: TranslationRecord): TranslationRecord =>
		preprocessors.reduce((current, processor) => processor(current), translations);

	const define = <Body extends TranslationRecord>(
		componentName: string,
		base: Body
	): I18nMessages<Body, Locale> => {
		const transforms: Record<string, TranslationTransform> = {};
		const baseInput: TranslationRecord = {};
		for (const [key, value] of Object.entries(base)) {
			if (isTranslationTransform(value)) {
				transforms[key] = value.transform;
				baseInput[key] = value.input;
			} else {
				baseInput[key] = value;
			}
		}

		const processedBase = preprocess(baseInput);
		cache[baseLocale] = {
			...cache[baseLocale],
			[componentName]: processedBase,
		};

		const resolveMessages = (code: Locale, translated: TranslationRecord): Body => {
			const messages = { ...processedBase, ...translated };
			for (const [key, transform] of Object.entries(transforms)) {
				const input = messages[key];
				messages[key] = (...args: unknown[]) => transform(code, input, args);
			}
			return messages as Body;
		};

		const initialValue = resolveMessages(baseLocale, processedBase);
		const messagesAtom = Atom.make<Body, I18nLoadError>(
			(get) => {
				const code = get(locale);
				for (const processor of options.processors ?? []) get(processor.from);

				const cached = cache[code]?.[componentName];
				if (cached !== undefined) {
					return Effect.succeed(resolveMessages(code, cached));
				}

				const activeRegistry = get.registry;
				return Effect.tryPromise({
					try: async () => {
						activeRegistry.update(pendingLoads, (count) => count + 1);
						try {
							const response = await options.get(code, [componentName]);
							const components: TranslationComponents = Array.isArray(response)
								? Object.assign({}, ...response)
								: response;
							const processed = Object.fromEntries(
								Object.entries(components).map(([name, translations]) => [
									name,
									preprocess(translations),
								])
							) as TranslationComponents;
							cache[code] = { ...cache[code], ...processed };
							return resolveMessages(code, cache[code]?.[componentName] ?? {});
						} finally {
							activeRegistry.update(pendingLoads, (count) => Math.max(0, count - 1));
						}
					},
					catch: (cause) => new I18nLoadError({ cause }),
				});
			},
			{ initialValue }
		).pipe(Atom.keepAlive);

		return Object.assign(messagesAtom, { i18n: define }) as I18nMessages<Body, Locale>;
	};

	return Object.assign(define, { cache, loading }) as I18n<Locale>;
}

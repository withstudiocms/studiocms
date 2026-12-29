/**
 * This module handles internationalization (i18n) for the StudioCMS application on the client side.
 *
 * It provides utilities for loading and managing translation files, as well as functions for
 * retrieving translated strings based on the current language context.
 *
 * If you are interested in contributing to the translation effort, please visit our Crowdin project:
 * https://crowdin.com/project/studiocms or submit a pull request to the `translations` folder:
 * `packages/studiocms/src/virtuals/i18n/translations/` on https://github.com/withstudiocms/studiocms
 */

import augmentTranslations from 'studiocms:i18n/augment-translations';
import { $locale, $localeSettings, defaultLang } from 'studiocms:i18n/client';
import pluginTranslations from 'studiocms:i18n/plugin-translations';
import { AsyncResult } from 'effect/reactivity';
import { createI18n, type I18nMessages } from 'effectify/i18n';
import { registry } from 'effectify/stores';
import type { ComponentsJSON, TranslationsJSON } from '../../schemas/plugins/i18n';

export function $pluginI18n(
	pluginId: string,
	componentId: string
): I18nMessages<TranslationsJSON, string> {
	const translations = pluginTranslations[pluginId];

	if (!translations?.[defaultLang]) {
		console.warn(`[i18n] Missing translations for plugin "${pluginId}".`);
		return createI18n($locale, {
			baseLocale: defaultLang,
			get: async () => ({}),
		})(componentId, {});
	}

	const base = translations[defaultLang] ?? {};
	const componentBase = base[componentId] ?? {};
	return createI18n($locale, {
		baseLocale: defaultLang,
		get: async (code, components) =>
			Object.fromEntries(
				components.map((component) => [
					component,
					translations[code]?.[component] ?? translations[defaultLang]?.[component] ?? {},
				])
			),
	})(componentId, componentBase);
}

/**
 * Augments the i18n instance specifically for handling "augments" translations.
 *
 * This function creates and returns an i18n instance configured to provide translation
 * data for the "augments" component, using a custom translation object per language.
 * If the requested language is not available, it falls back to the default language,
 * and if that is also unavailable, it returns an empty "augments" object.
 *
 * @remarks
 * Uses a type assertion hack to convince TypeScript that the translation objects
 * conform to the `ComponentsJSON` type.
 *
 * @returns The i18n instance for the "augments" component, initialized with the
 *          default language's "augments" translations or an empty object.
 */
export function $augmentI18n(): I18nMessages<TranslationsJSON, string> {
	const getComponents = (code: string): ComponentsJSON => {
		const lang = augmentTranslations[code]?.augments;
		const fallback = augmentTranslations[defaultLang]?.augments ?? {};
		return { augments: lang ?? fallback };
	};
	return createI18n($locale, {
		baseLocale: defaultLang,
		get: async (code, components) =>
			Object.fromEntries(
				components.map((component) => [
					component,
					component === 'augments'
						? getComponents(code).augments
						: (getComponents(code)[component] ?? {}),
				])
			),
	})('augments', getComponents(defaultLang).augments);
}

export class PluginTranslations extends HTMLElement {
	currentLang: string | undefined;
	unsubscribeLocale?: () => void;
	unsubscribeTranslations?: () => void;

	constructor() {
		super();

		this.unsubscribeLocale = registry.subscribe(
			$localeSettings,
			(val) => {
				this.currentLang = val ?? undefined;
			},
			{ immediate: true }
		);
	}

	connectedCallback() {
		const pluginId = this.getAttribute('plugin');
		const componentId = this.getAttribute('component');
		const key = this.getAttribute('key');

		if (!pluginId || !componentId || !key) {
			console.error('Missing required attributes');
			return;
		}

		const i18n = $pluginI18n(pluginId, componentId);

		this.unsubscribeTranslations?.();
		this.unsubscribeTranslations = registry.subscribe(
			i18n,
			(result) => {
				if (!AsyncResult.isSuccess(result)) return;

				const translation = result.value[key];
				if (typeof translation === 'string' && translation.trim() === '') return;
				if (typeof translation === 'string') this.textContent = translation;
			},
			{ immediate: true }
		);
	}

	disconnectedCallback() {
		this.unsubscribeTranslations?.();
		this.unsubscribeLocale?.();
	}
}

import { type Messages, pluginLogger } from '@withstudiocms/internal_helpers/astro-integration';
import createPathResolver, {
	toModuleSpecifier,
} from '@withstudiocms/internal_helpers/pathResolver';
import {
	convertToSafeString,
	pageContentComponentFilter,
	rendererComponentFilter,
} from '@withstudiocms/internal_helpers/utils';
import type { Imports } from '@withstudiocms/internal_helpers/vite';
import type { AstroIntegration, HookParameters, InjectedRoute } from 'astro';
import boxen from 'boxen';
import { Cause, Effect, Schema } from 'effect';
import {
	addVirtualImports,
	type IntegrationLoggerError,
	type IntegrationUtilityError,
	integrationLogger,
	type VirtualImport,
} from 'effectify/astro/integration';
import { merge } from 'effectify/merge';
import { loadEnv } from 'vite';
import { StudioCMSDefaultRobotsConfig } from '../consts';
import { StudioCMSCoreError, StudioCMSError } from '../errors';
import { dynamicSitemap, robotsTXT } from '../integrations/plugins';
import { studioCMSAnalyticsPlugin } from '../plugins/analytics';
import {
	type PluginHookParameters,
	type RenderAugmentSchema,
	type SafePluginListItemType,
	type SafePluginListType,
	type SetAuthService,
	type StorageManagerHook,
	type StorageManagerHookParameters,
	type StudioCMSConfig,
	type StudioCMSPlugin,
	type StudioCMSPluginHooks,
	StudioCMSPluginSchema,
	type StudioCMSStorageManager,
	StudioCMSStorageManagerSchema,
} from '../schemas';
import type {
	PluginAugmentsTranslationCollection,
	PluginTranslationCollection,
	PluginTranslations,
} from '../schemas/plugins/i18n';
import type { AvailableDashboardPages, GridItemInput } from '../schemas/plugins/shared';
import type { PluginRequire } from '../types';
import { buildTranslations, loadJsTranslations } from '../utils/lang-helper';
import { NoOpStorageManager } from './storage-manager/no-op';

// Resolver Functions
const { resolve, resolveModuleSpecifier } = createPathResolver(import.meta.url);
const translations = await loadJsTranslations('./plugin-i18n', import.meta.url);
const t = await buildTranslations(translations);

/**
 * **Default StudioCMS Plugin**
 *
 * **NOTE** - Internal use only
 *
 * The default StudioCMS Plugin that comes with StudioCMS.
 *
 * @see The [StudioCMS Docs](https://docs.studiocms.dev) for more information on how to use StudioCMS.
 */
export const defaultPlugin: StudioCMSPlugin = {
	name: 'Core (built-in)',
	identifier: 'studiocms',
	hooks: {
		'studiocms:dashboard': async ({ setDashboard }) => {
			setDashboard({
				translations,
				dashboardGridItems: [
					{
						name: 'overview',
						span: 1,
						variant: 'default',
						requiresPermission: 'editor',
						// biome-ignore lint/style/noNonNullAssertion: this is okay
						header: { title: t.getComponent('en', 'overview')!.title, icon: 'heroicons:bolt' },
						body: {
							html: '<totals></totals>',
							components: {
								totals: resolve('./plugin-components/Totals.astro'),
							},
						},
					},
					{
						name: 'recently-updated-pages',
						span: 2,
						variant: 'default',
						requiresPermission: 'editor',
						header: {
							// biome-ignore lint/style/noNonNullAssertion: this is okay
							title: t.getComponent('en', 'recently-updated-pages')!.title,
							icon: 'heroicons:document-arrow-up',
						},
						body: {
							html: '<recentlyupdatedpages></recentlyupdatedpages>',
							components: {
								recentlyupdatedpages: resolve('./plugin-components/Recently-updated-pages.astro'),
							},
						},
					},
					{
						name: 'recently-signed-up-users',
						span: 1,
						variant: 'default',
						requiresPermission: 'admin',
						header: {
							// biome-ignore lint/style/noNonNullAssertion: this is okay
							title: t.getComponent('en', 'recently-signed-up-users')!.title,
							icon: 'heroicons:user-group',
						},
						body: {
							html: '<recentlysignedupusers></recentlysignedupusers>',
							components: {
								recentlysignedupusers: resolve('./plugin-components/Recently-signed-up.astro'),
							},
						},
					},
					{
						name: 'recently-created-pages',
						span: 2,
						variant: 'default',
						requiresPermission: 'editor',
						header: {
							// biome-ignore lint/style/noNonNullAssertion: this is okay
							title: t.getComponent('en', 'recently-created-pages')!.title,
							icon: 'heroicons:document-plus',
						},
						body: {
							html: '<recentlycreatedpages></recentlycreatedpages>',
							components: {
								recentlycreatedpages: resolve('./plugin-components/Recently-created-pages.astro'),
							},
						},
					},
				],
			});
		},
	},
};

/**
 * Verifies that all required plugins are present in the source list.
 *
 * @param sourceList - The list of available plugin sources.
 * @param requires - The list of plugin requirements to check against the source list.
 * @throws StudioCMSError if any required plugins are missing.
 */
const verifyPluginRequires = Effect.fn(function* (sourceList: string[], requires: PluginRequire[]) {
	const missingRequirements: { source: string; missing: string[] }[] = [];

	for (const req of requires) {
		const { source, requires: requiredDeps } = req;

		const missing = requiredDeps.filter((r) => !sourceList.includes(r));
		if (missing.length > 0) {
			missingRequirements.push({ source, missing });
		}
	}

	if (missingRequirements.length > 0) {
		const errorMessage = missingRequirements
			.map(
				({ source, missing }) =>
					`Plugin ${source} requires the following plugins that are not installed: ${missing.join(
						', '
					)}`
			)
			.join('\n');

		return yield* new StudioCMSError({ message: errorMessage });
	}
});

const getAuthAndStorageVirtuals = (
	oAuthEndpoints: {
		content: string;
		enabled: boolean;
		safeName: string;
	}[],
	oAuthButtons: {
		label: string;
		image: string;
		enabled: boolean;
		safeName: string;
	}[],
	getFinalStorageManagerModulePath: () => string,
	finalStorageManagerName: string | undefined
): VirtualImport[] => [
	{
		id: 'virtual:studiocms:plugins/auth/providers',
		content: oAuthEndpoints.map(({ content }) => content).join('\n'),
	},
	{
		id: 'studiocms:plugins/auth/providers',
		content: `import * as providers from 'virtual:studiocms:plugins/auth/providers';
const oAuthEndpoints = ${JSON.stringify(oAuthEndpoints.map(({ safeName, enabled }) => ({ safeName, enabled })))};
export const oAuthButtons = ${JSON.stringify(oAuthButtons)};
export const oAuthProviders = oAuthEndpoints.map(({ safeName, enabled }) => ({
	safeName,
	enabled,
	initSession: providers[safeName + '_initSession'] || null,
	initCallback: providers[safeName + '_initCallback'] || null,
}));`,
	},
	{
		id: 'studiocms:storage-manager/module',
		content: getFinalStorageManagerModulePath(),
	},
	{
		id: 'studiocms:storage-manager/name',
		content: `export const storageManagerName = '${finalStorageManagerName}';
export default storageManagerName;
export const isDefaultManager = storageManagerName === 'Core No-Op Storage (built-in)';
					`,
	},
];

/**
 * Extracts plugin data, ensuring it meets the required format.
 *
 * @param plugin - The StudioCMSPlugin instance to process.
 * @returns An object containing the validated plugin data, including hooks and other properties.
 */
function getPluginData({ hooks = {}, requires, ...safeData }: StudioCMSPlugin) {
	return {
		hooks,
		requires,
		safeData,
	};
}

/**
 * The options passed to the plugin handler, including the plugin name, dashboard route, and other configuration options.
 */
export type PluginHandlerOpts = Pick<
	StudioCMSConfig,
	'dbStartPage' | 'verbose' | 'plugins' | 'storageManager' | 'features' | 'db'
> & {
	name: string;
	dashboardRoute: (path: string) => string;
};

/**
 * The options passed to the plugin handler, including hook parameters and plugin handler options.
 */
export interface PluginHandlerOptions {
	params: HookParameters<'astro:config:setup'>;
	options: PluginHandlerOpts;
}

/**
 * The result of the plugin handler, including integrations, routes, and plugin data.
 */
export interface PluginHandlerResult {
	integrations: {
		integration: AstroIntegration;
	}[];
	extraRoutes: InjectedRoute[];
	safePluginList: SafePluginListType;
	messages: Messages;
	oAuthProvidersConfigured: boolean;
	pluginsTranslations: PluginTranslationCollection;
	augmentTranslations: PluginAugmentsTranslationCollection;
}

/**
 * Handles the processing of StudioCMS plugins.
 *
 * @param params - The hook parameters from Astro.
 * @param options - The plugin handler options.
 * @returns An Effect that resolves to the plugin handler result or an error.
 */
export const pluginHandler = ({
	params,
	options,
}: PluginHandlerOptions): Effect.Effect<
	PluginHandlerResult,
	| StudioCMSError
	| Schema.SchemaError
	| IntegrationLoggerError
	| StudioCMSCoreError
	| IntegrationUtilityError,
	never
> =>
	Effect.gen(function* () {
		const effectContext = yield* Effect.context<never>();

		const { logger, config } = params;

		const {
			dbStartPage,
			verbose,
			name,
			plugins,
			storageManager,
			features: { robotsTXT: robotsTXTConfig, webVitals },
			dashboardRoute,
			db: { dialect },
		} = options;

		const logInfo = { logger, logLevel: 'info' as const, verbose };

		/////

		// List of Astro integrations
		const integrations: {
			integration: AstroIntegration;
		}[] = [];

		// Define the available Dashboard Grid Items
		const availableDashboardGridItems: GridItemInput[] = [];

		// Define the available Dashboard Pages
		const availableDashboardPages: AvailableDashboardPages = {
			user: [],
			admin: [],
		};

		// Define the Plugin Settings Endpoints
		const pluginSettingsEndpoints: {
			apiEndpoint: string;
			identifier: string;
			safeIdentifier: string;
		}[] = [];

		// Define if the Sitemap is enabled
		let sitemapEnabled = false;

		// Define the Sitemaps Array
		const sitemaps: {
			pluginName: string;
			sitemapXMLEndpointPath: string | URL;
		}[] = [];

		// Define the Plugin Endpoints
		const pluginEndpoints: {
			apiEndpoint: string;
			identifier: string;
			safeIdentifier: string;
		}[] = [];

		// Define the plugin renderers
		const pluginRenderers: {
			pageType: string;
			safePageType: string;
			content: string;
		}[] = [];

		// Define the plugin augments
		const pluginAugments: (
			| {
					type: 'component';
					id: string;
					safeId: string;
					components: Record<string, string>;
			  }
			| {
					type: 'prefix';
					id: string;
					safeId: string;
					components: Record<string, string>;
					html: string;
			  }
			| {
					type: 'suffix';
					id: string;
					safeId: string;
					components: Record<string, string>;
					html: string;
			  }
		)[] = [];

		// Define the plugin post-processors augments
		const postProcessorAugments: {
			type: 'post-processor';
			id: string;
			safeId: string;
			postProcessor: string;
		}[] = [];

		// Define the plugin post-processors
		const pluginPostProcessors: {
			id: string;
			safeId: string;
			postProcessor: string;
		}[] = [];

		// Define the Safe Plugin List
		const safePluginList: SafePluginListType = [];

		// List of extra routes
		const extraRoutes: InjectedRoute[] = [];

		// List of messages
		const messages: Messages = [];

		// Count of rendering plugins
		let renderingPluginCount = 0;

		// source plugins installed
		const sourcePluginsList: string[] = [];

		// Define the list of requirements
		const pluginRequires: PluginRequire[] = [];

		// Define the Image Service Identifier Keys
		const imageServiceKeys: {
			identifier: string;
			safe: string;
		}[] = [];

		// Define the Image Service Endpoints
		const imageServiceEndpoints: string[] = [];

		// Define the Auth Service Endpoints
		const unInjectedAuthProviders: {
			name: string;
			safeName: string;
			formattedName: string;
			svg: string;
			endpoints: string;
			enabled: boolean;
		}[] = [];

		// Define if the OAuth providers are configured
		let oAuthProvidersConfigured = false;

		// Define the Virtual Imports mapping
		const VirtualImports: Imports = [];

		const pluginsTranslations: PluginTranslationCollection = {};

		const augmentTranslations: PluginAugmentsTranslationCollection = {};

		const dashboardAugmentScripts: string[] = [];
		const dashboardAugmentComponents: Record<string, string>[] = [];

		let finalStorageManagerModulePath: string | undefined;
		let finalStorageManagerName: string | undefined;

		function getFinalStorageManagerModulePath() {
			return finalStorageManagerModulePath
				? `export { default } from ${toModuleSpecifier(finalStorageManagerModulePath)};`
				: `export { default } from ${resolveModuleSpecifier('./storage-manager/core/no-op-storage-manager.js')};`;
		}

		const runHook =
			({ hooks, safeData }: Pick<ReturnType<typeof getPluginData>, 'hooks' | 'safeData'>) =>
			<H extends keyof StudioCMSPluginHooks>(
				hook: H,
				args: Omit<PluginHookParameters<H>, 'logger'>
			) => {
				const pLogger = pluginLogger(safeData.identifier, logger);
				const hookFunction = hooks[hook];
				if (typeof hookFunction === 'function') {
					return Effect.tryPromise({
						try: () => {
							return hookFunction({
								// biome-ignore lint/suspicious/noExplicitAny: needed for dynamic hook args
								...(args as any),
								logger: pLogger,
							});
						},
						catch: (cause) => new StudioCMSCoreError({ message: String(cause), cause }),
					}).pipe(
						Effect.catch((cause) =>
							Effect.sync(() =>
								pLogger.error(
									`Error in plugin hook: '${hook}' - ${Cause.pretty(Cause.fail(cause))}`
								)
							)
						)
					);
				}
				return Effect.void;
			};

		const runSMHook =
			({
				hook,
				identifier,
			}: Pick<StudioCMSStorageManager, 'identifier'> & {
				hook: StudioCMSStorageManager['hooks']['studiocms:storage-manager'];
			}) =>
			(args: Omit<StorageManagerHookParameters<'studiocms:storage-manager'>, 'logger'>) => {
				const pLogger = pluginLogger(identifier, logger);
				if (typeof hook === 'function') {
					return Effect.tryPromise({
						try: () => {
							return hook({
								// biome-ignore lint/suspicious/noExplicitAny: needed for dynamic hook args
								...(args as any),
								logger: pLogger,
							});
						},
						catch: (cause) => new StudioCMSCoreError({ message: String(cause), cause }),
					}).pipe(
						Effect.catch((cause) =>
							Effect.sync(() =>
								pLogger.error(
									`Error in plugin hook: 'studiocms:storage-manager' - ${Cause.pretty(Cause.fail(cause))}`
								)
							)
						)
					);
				}
				return Effect.void;
			};

		function getAugmentTranslationsForAllLangs(translations: PluginTranslations) {
			const augmentCollection: PluginAugmentsTranslationCollection = {};

			for (const [lang, langData] of Object.entries(translations)) {
				if (langData.augments) {
					for (const [augmentKey, augmentValue] of Object.entries(langData.augments)) {
						if (!augmentCollection[lang]) {
							augmentCollection[lang] = { augments: {} };
						}
						augmentCollection[lang].augments[augmentKey] = augmentValue;
					}
				}
			}

			return augmentCollection;
		}

		const getPlugins = Effect.try({
			try: () => {
				// Initialize and Add the default StudioCMS Plugin to the Safe Plugin List
				const pluginsToProcess: StudioCMSPlugin[] = [defaultPlugin];

				if (webVitals) {
					const schema = Schema.decodeSync(StudioCMSPluginSchema)(
						studioCMSAnalyticsPlugin({
							driverDialect: dialect,
						})
					);
					pluginsToProcess.push(schema);
				}

				// Add any user-defined plugins to the list
				if (plugins) pluginsToProcess.push(...plugins);

				// Return the list of plugins to process
				return pluginsToProcess;
			},
			catch: (cause) => new StudioCMSCoreError({ message: String(cause), cause }),
		});

		function splitStorageManager(manager: StudioCMSStorageManager) {
			const { hooks, requires, ...shared } = manager;

			const { 'studiocms:storage-manager': storageManagerHook, ...pluginHooks } = hooks;

			const plugin: StudioCMSPlugin = {
				...shared,
				hooks: pluginHooks,
				requires,
			};

			const storageManager = {
				...shared,
				hook: storageManagerHook,
			};

			return { smPlugin: plugin as StudioCMSPlugin, smManager: storageManager };
		}

		const getPluginsAndStorageManager = Effect.gen(function* () {
			const pluginsToProcess = yield* getPlugins;
			let manager: StudioCMSStorageManager | undefined;

			if (storageManager) {
				manager = storageManager;
			} else {
				manager = yield* Schema.decodeEffect(StudioCMSStorageManagerSchema)(NoOpStorageManager());
			}

			const { smPlugin, smManager } = splitStorageManager(manager);

			pluginsToProcess.push(smPlugin);

			return {
				pluginsToProcess,
				storageManager: smManager,
			};
		});

		/**
		 * Registers an OAuth provider for the StudioCMS plugins.
		 *
		 * @param oAuthProvider - The OAuth provider to register.
		 * @param messages - The messages array to push any errors or warnings.
		 * @param unInjectedAuthProviders - The list of un-injected auth providers.
		 */
		function registerOAuthProvider(
			oAuthProvider: SetAuthService['oAuthProvider'],
			messages: Messages,
			unInjectedAuthProviders: Array<{
				name: string;
				safeName: string;
				formattedName: string;
				svg: string;
				endpoints: string;
				enabled: boolean;
			}>
		) {
			const { endpointPath, formattedName, name, svg, requiredEnvVariables } = oAuthProvider;
			const safeName = convertToSafeString(name);
			let enabled = true;
			const endpoints = `export { initSession as ${safeName}_initSession, initCallback as ${safeName}_initCallback } from ${toModuleSpecifier(endpointPath)};`;
			const env = loadEnv('', process.cwd(), '');

			if (requiredEnvVariables) {
				const missingKeys = requiredEnvVariables.filter((key) => !env[key] || env[key] === '');
				if (missingKeys.length > 0) {
					messages.push({
						label: `studiocms:plugins:${safeName}:missing-env-keys`,
						logLevel: 'error',
						message: boxen(
							`The following environment variables are required for ${name} to work: ${missingKeys.join(', ')}. Please set them in your environment.`,
							{ title: `Missing ${name} Environment Variables`, borderColor: 'red' }
						),
					});
					enabled = false;
				}
			}

			unInjectedAuthProviders.push({
				name,
				safeName,
				formattedName,
				svg,
				endpoints,
				enabled,
			});
		}

		function buildOAuthArtifacts(
			entries: {
				name: string;
				safeName: string;
				formattedName: string;
				svg: string;
				endpoints: string;
				enabled: boolean;
			}[]
		): {
			oAuthEndpoints: {
				content: string;
				enabled: boolean;
				safeName: string;
			}[];
			oAuthButtons: {
				label: string;
				image: string;
				enabled: boolean;
				safeName: string;
			}[];
		} {
			return entries
				.map(({ enabled, endpoints, formattedName, safeName, svg }) => ({
					endpoints: {
						content: endpoints,
						enabled,
						safeName,
					},
					button: {
						label: formattedName,
						image: svg,
						enabled,
						safeName,
					},
				}))
				.reduce(
					(acc, { endpoints, button }) => {
						acc.oAuthEndpoints.push(endpoints);
						acc.oAuthButtons.push(button);
						return acc;
					},
					{ oAuthEndpoints: [], oAuthButtons: [] } as {
						oAuthEndpoints: { content: string; enabled: boolean; safeName: string }[];
						oAuthButtons: { label: string; image: string; enabled: boolean; safeName: string }[];
					}
				);
		}

		function convertToRuntimeAugment(augment: typeof RenderAugmentSchema.Type) {
			const id = augment.id;
			const safeId = convertToSafeString(id);
			const type = augment.type;

			const components: Record<string, string> = {};

			if ('components' in augment && augment.components) {
				for (const [key, value] of Object.entries(augment.components)) {
					components[key] = rendererComponentFilter(value, convertToSafeString(safeId + key));
				}
			}

			if (type === 'post-processor') {
				return {
					id,
					safeId,
					type,
					components,
					postProcessor: rendererComponentFilter(
						augment.postProcessor,
						convertToSafeString(`${safeId}postProcessor`)
					),
				};
			}

			if (type === 'component') {
				return {
					id,
					safeId,
					type,
					components,
				};
			}
			return { id, safeId, type, components, html: augment.html };
		}

		const remapAugmentComps = (components: Record<string, string>) =>
			Object.entries(components)
				.map(([key, value]) => `export { default as ${key} } from ${toModuleSpecifier(value)};`)
				.join('\n');

		const runStorageManagerHook = Effect.fn(
			(sm: { hook: StorageManagerHook | undefined; identifier: string; name: string }) =>
				runSMHook(sm)({
					setStorageManager: async ({ managerPath }) => {
						if (managerPath) {
							finalStorageManagerModulePath = managerPath;
							finalStorageManagerName = sm.name;
						}
					},
				})
		);

		yield* integrationLogger(logInfo, 'Setting up StudioCMS plugins...');

		////////////////////////////////////////////////////////////////////
		/// DB START PAGE - ENABLED
		////////////////////////////////////////////////////////////////////

		if (dbStartPage) {
			const { pluginsToProcess, storageManager } = yield* getPluginsAndStorageManager;

			yield* runStorageManagerHook(storageManager);

			for (const plugin of pluginsToProcess) {
				const { hooks, requires, safeData } = getPluginData(plugin);

				const hookRunner = runHook({ hooks, safeData });

				yield* hookRunner('studiocms:auth', {
					setAuthService: async ({ oAuthProvider }) => {
						if (oAuthProvider) {
							registerOAuthProvider(oAuthProvider, messages, unInjectedAuthProviders);
						}
					},
				});

				if (requires) {
					pluginRequires.push({
						source: safeData.identifier,
						requires,
					});
				}

				sourcePluginsList.push(safeData.identifier);
			}

			const { oAuthButtons, oAuthEndpoints } = buildOAuthArtifacts(unInjectedAuthProviders);

			if (oAuthEndpoints.length > 0) {
				oAuthProvidersConfigured = true;
			}

			// Add the Virtual Imports for the Auth Providers
			VirtualImports.push(
				...getAuthAndStorageVirtuals(
					oAuthEndpoints,
					oAuthButtons,
					getFinalStorageManagerModulePath,
					finalStorageManagerName
				)
			);
		}

		////////////////////////////////////////////////////////////////////
		/// DB START PAGE - DISABLED
		////////////////////////////////////////////////////////////////////

		if (!dbStartPage) {
			const { pluginsToProcess, storageManager } = yield* getPluginsAndStorageManager;

			yield* runStorageManagerHook(storageManager);

			for (const plugin of pluginsToProcess) {
				const { hooks, requires, safeData } = getPluginData(plugin);

				let foundSettingsPage: SafePluginListItemType['settingsPage'];
				let foundFrontendNavigationLinks: SafePluginListItemType['frontendNavigationLinks'];
				let foundPageTypes: SafePluginListItemType['pageTypes'];

				const hookRunner = runHook({ hooks, safeData });

				yield* Effect.all([
					hookRunner('studiocms:astro-config', {
						addIntegrations: async (integration) => {
							if (integration) {
								if (Array.isArray(integration)) {
									integrations.push(
										...integration.map((int) => ({
											integration: int,
										}))
									);
									return;
								}
								integrations.push({ integration });
							}
						},
					}),
					hookRunner('studiocms:auth', {
						setAuthService: async ({ oAuthProvider }) => {
							if (oAuthProvider) {
								registerOAuthProvider(oAuthProvider, messages, unInjectedAuthProviders);
							}
						},
					}),
					hookRunner('studiocms:dashboard', {
						setDashboard: async ({
							translations,
							dashboardGridItems,
							dashboardPages,
							settingsPage,
						}) => {
							if (translations) {
								pluginsTranslations[convertToSafeString(safeData.identifier)] = translations;

								if (translations.en.augments) {
									const augmentTrans = getAugmentTranslationsForAllLangs(translations);

									for (const [lang, langData] of Object.entries(augmentTrans)) {
										if (!augmentTranslations[lang]) {
											augmentTranslations[lang] = { augments: {} };
										}

										augmentTranslations[lang] = await Effect.runPromiseWith(effectContext)(
											merge((combine) => combine(augmentTranslations[lang], langData))
										);
									}
								}
							}

							if (dashboardGridItems) {
								availableDashboardGridItems.push(
									...dashboardGridItems.map((item) => ({
										...item,
										name: `${convertToSafeString(safeData.identifier)}/${convertToSafeString(item.name)}`,
									}))
								);
							}

							if (dashboardPages) {
								if (dashboardPages.user) {
									availableDashboardPages.user?.push(
										...dashboardPages.user.map((page) => ({
											...page,
											slug: `${convertToSafeString(safeData.identifier)}/${convertToSafeString(page.route)}`,
										}))
									);
								}
								if (dashboardPages.admin) {
									availableDashboardPages.admin?.push(
										...dashboardPages.admin.map((page) => ({
											...page,
											slug: `${convertToSafeString(safeData.identifier)}/${convertToSafeString(page.route)}`,
										}))
									);
								}
							}

							if (settingsPage) {
								const { endpoint } = settingsPage;

								if (endpoint) {
									pluginSettingsEndpoints.push({
										identifier: safeData.identifier,
										safeIdentifier: convertToSafeString(safeData.identifier),
										apiEndpoint: `export { onSave as ${convertToSafeString(safeData.identifier)}_onSave } from ${toModuleSpecifier(endpoint)};`,
									});
								}

								foundSettingsPage = settingsPage;
							}
						},
						augmentDashboard: async ({ components, scripts }) => {
							if (components !== undefined) {
								const fixed = Object.entries(components).reduce(
									(acc, [compKey, compPath]) => {
										const safeKey = convertToSafeString(`${safeData.identifier}_${compKey}`);
										acc[safeKey] = compPath;
										return acc;
									},
									{} as Record<string, string>
								);

								dashboardAugmentComponents.push(fixed);
							}
							if (scripts) {
								const uniqueScripts = [...new Set([...dashboardAugmentScripts, ...scripts])];
								dashboardAugmentScripts.length = 0;
								dashboardAugmentScripts.push(...uniqueScripts);
							}
						},
					}),
					hookRunner('studiocms:sitemap', {
						setSitemap: async ({ sitemaps: pluginSitemaps, triggerSitemap }) => {
							if (triggerSitemap) sitemapEnabled = triggerSitemap;

							if (pluginSitemaps) {
								sitemaps.push(...pluginSitemaps);
							}
						},
					}),
					hookRunner('studiocms:frontend', {
						setFrontend: async ({ frontendNavigationLinks }) => {
							if (frontendNavigationLinks) {
								foundFrontendNavigationLinks = frontendNavigationLinks;
							}
						},
					}),
					hookRunner('studiocms:rendering', {
						setRendering: async ({ augments, pageTypes, postProcessor }) => {
							for (const { apiEndpoint, identifier, rendererComponent } of pageTypes || []) {
								if (apiEndpoint) {
									pluginEndpoints.push({
										identifier: identifier,
										safeIdentifier: convertToSafeString(identifier),
										apiEndpoint: `
											export { onCreate as ${convertToSafeString(identifier)}_onCreate } from ${toModuleSpecifier(apiEndpoint)};
											export { onEdit as ${convertToSafeString(identifier)}_onEdit } from ${toModuleSpecifier(apiEndpoint)};
											export { onDelete as ${convertToSafeString(identifier)}_onDelete } from ${toModuleSpecifier(apiEndpoint)};
										`,
									});
								}

								if (rendererComponent) {
									const builtIns = rendererComponentFilter(
										rendererComponent,
										convertToSafeString(identifier)
									);
									pluginRenderers.push({
										pageType: identifier,
										safePageType: convertToSafeString(identifier),
										content: builtIns,
									});

									renderingPluginCount++;
								}
							}

							foundPageTypes = pageTypes;

							// Handle Augments
							for (const augment of augments || []) {
								const runtimeAugment = convertToRuntimeAugment(augment);
								if (runtimeAugment.type === 'post-processor') {
									postProcessorAugments.push(runtimeAugment);
								} else {
									pluginAugments.push(runtimeAugment);
								}
							}

							// Handle Post-Processors
							if (postProcessor) {
								pluginPostProcessors.push({
									id: postProcessor.id,
									safeId: convertToSafeString(postProcessor.id),
									postProcessor: rendererComponentFilter(
										postProcessor.postProcessor,
										convertToSafeString(`${postProcessor.id}postProcessor`)
									),
								});
							}
						},
					}),
					hookRunner('studiocms:image-service', {
						setImageService: async ({ imageService }) => {
							if (imageService) {
								imageServiceKeys.push({
									identifier: imageService.identifier,
									safe: convertToSafeString(imageService.identifier),
								});

								imageServiceEndpoints.push(
									`export { default as ${convertToSafeString(imageService.identifier)} } from ${toModuleSpecifier(imageService.servicePath)};`
								);
							}
						},
					}),
				]);

				if (renderingPluginCount === 0) {
					return yield* new StudioCMSCoreError({
						message:
							"No rendering plugins found, StudioCMS requires at least one rendering plugin. Please install one, such as '@studiocms/md' or '@studiocms/html'.",
					});
				}

				if (requires) {
					pluginRequires.push({
						source: safeData.identifier,
						requires,
					});
				}

				sourcePluginsList.push(safeData.identifier);

				const safePlugin: SafePluginListItemType = {
					...safeData,
					settingsPage: foundSettingsPage,
					frontendNavigationLinks: foundFrontendNavigationLinks,
					pageTypes: foundPageTypes,
				};

				safePluginList.push(safePlugin);

				const robotsDefaultConfig = StudioCMSDefaultRobotsConfig({
					config,
					sitemapEnabled,
					dashboardRoute,
				});

				// Robots.txt Integration (Default)
				if (robotsTXTConfig === true) {
					integrations.push({
						integration: robotsTXT(robotsDefaultConfig),
					});
				} else if (typeof robotsTXTConfig === 'object') {
					integrations.push({
						integration: robotsTXT({
							...robotsDefaultConfig,
							...robotsTXTConfig,
						}),
					});
				}

				if (sitemapEnabled) {
					integrations.push({
						integration: dynamicSitemap({ sitemaps }),
					});
				}

				// Inject Dashboard plugin page route, if any plugins have dashboard pages
				if (
					(availableDashboardPages.user && availableDashboardPages.user.length > 0) ||
					(availableDashboardPages.admin && availableDashboardPages.admin.length > 0)
				) {
					extraRoutes.push({
						pattern: dashboardRoute('[...pluginPage]'),
						entrypoint: 'studiocms/frontend/pages/[dashboard]/[...pluginPage].astro',
						prerender: false,
					});
				}

				const allPageTypes = safePluginList.flatMap(({ pageTypes }) => pageTypes || []);

				const { oAuthButtons, oAuthEndpoints } = buildOAuthArtifacts(unInjectedAuthProviders);

				if (oAuthEndpoints.length > 0) {
					oAuthProvidersConfigured = true;
				}

				VirtualImports.push(
					...getAuthAndStorageVirtuals(
						oAuthEndpoints,
						oAuthButtons,
						getFinalStorageManagerModulePath,
						finalStorageManagerName
					),
					{
						id: 'virtual:studiocms/components/Editors',
						content: `
						import { convertToSafeString } from ${resolveModuleSpecifier('../utils/safeString.js')};
						export const editorKeys = ${JSON.stringify([
							...allPageTypes.map(({ identifier }) => convertToSafeString(identifier)),
						])};
						${allPageTypes
							.map(({ identifier, pageContentComponent }) => {
								return pageContentComponentFilter(
									pageContentComponent,
									convertToSafeString(identifier)
								);
							})
							.join('\n')}
					`,
					},
					{
						id: 'studiocms:components/dashboard-grid-components',
						content: availableDashboardGridItems
							.map((item) => {
								const components: Record<string, string> = item.body?.components || {};

								const remappedComps = Object.entries(components).map(
									([key, value]) => `export { default as ${key} } from ${toModuleSpecifier(value)};`
								);

								return remappedComps.join('\n');
							})
							.join('\n'),
					},
					{
						id: 'studiocms:components/dashboard-grid-items',
						content: `
						import * as components from 'studiocms:components/dashboard-grid-components';

						const currentComponents = ${JSON.stringify(availableDashboardGridItems)};

						const dashboardGridItems = currentComponents.map((item) => {
							const gridItem = { ...item };

							if (gridItem.body?.components) {
								gridItem.body.components = Object.entries(gridItem.body.components).reduce(
									(acc, [key, value]) => ({
										...acc,
										[key]: components[key],
									}),
									{}
								);
							}

							return gridItem;
						});

						export default dashboardGridItems;
					`,
					},
					{
						id: 'studiocms:plugins/dashboard-pages/components/user',
						content:
							availableDashboardPages.user
								?.map(({ pageBodyComponent, pageActionsComponent, ...item }) => {
									const components: Record<string, string> = {
										pageBodyComponent,
									};

									if (item.sidebar === 'double') {
										components.innerSidebarComponent = item.innerSidebarComponent;
									}

									if (pageActionsComponent) {
										components.pageActionsComponent = pageActionsComponent;
									}

									const remappedComps = Object.entries(components).map(
										([key, value]) =>
											`export { default as ${convertToSafeString(item.title + key)} } from ${toModuleSpecifier(value)};`
									);

									return remappedComps.join('\n');
								})
								.join('\n') || '',
					},
					{
						id: 'studiocms:plugins/dashboard-pages/components/admin',
						content:
							availableDashboardPages.admin
								?.map(({ pageBodyComponent, pageActionsComponent, ...item }) => {
									const components: Record<string, string> = {
										pageBodyComponent,
									};

									if (item.sidebar === 'double') {
										components.innerSidebarComponent = item.innerSidebarComponent;
									}

									if (pageActionsComponent) {
										components.pageActionsComponent = pageActionsComponent;
									}

									const remappedComps = Object.entries(components).map(
										([key, value]) =>
											`export { default as ${convertToSafeString(item.title + key)} } from ${toModuleSpecifier(value)};`
									);

									return remappedComps.join('\n');
								})
								.join('\n') || '',
					},
					{
						id: 'studiocms:plugins/dashboard-pages/user',
						content: `
						import { convertToSafeString } from ${resolveModuleSpecifier('../utils/safeString.js')};
						import * as components from 'studiocms:plugins/dashboard-pages/components/user';

						const currentComponents = ${JSON.stringify(availableDashboardPages.user || [])};

						const dashboardPages = currentComponents.map((item) => {
							const page = {
								...item,
								components: {
									PageBodyComponent: components[convertToSafeString(item.title + 'pageBodyComponent')],
									PageActionsComponent: components[convertToSafeString(item.title + 'pageActionsComponent')] || null,
									InnerSidebarComponent: item.sidebar === 'double' ? components[convertToSafeString(item.title + 'innerSidebarComponent')] || null : null,
								},
							};

							return page;
						});

						export default dashboardPages;
					`,
					},
					{
						id: 'studiocms:plugins/dashboard-pages/admin',
						content: `
						import { convertToSafeString } from ${resolveModuleSpecifier('../utils/safeString.js')};
						import * as components from 'studiocms:plugins/dashboard-pages/components/admin';

						const currentComponents = ${JSON.stringify(availableDashboardPages.admin || [])};

						const dashboardPages = currentComponents.map((item) => {
							const page = {
								...item,
								components: {
									PageBodyComponent: components[convertToSafeString(item.title + 'pageBodyComponent')],
									PageActionsComponent: components[convertToSafeString(item.title + 'pageActionsComponent')] || null,
									InnerSidebarComponent: item.sidebar === 'double' ? components[convertToSafeString(item.title + 'innerSidebarComponent')] || null : null,
								},
							};

							return page;
						});

						export default dashboardPages;
					`,
					},
					{
						id: 'virtual:studiocms/plugins/endpoints',
						content: [
							pluginEndpoints.map(({ apiEndpoint }) => apiEndpoint).join('\n'),
							pluginSettingsEndpoints.map(({ apiEndpoint }) => apiEndpoint).join('\n'),
						].join('\n'),
					},
					{
						id: 'studiocms:plugins/endpoints',
						content: `
						import * as endpoints from 'virtual:studiocms/plugins/endpoints';

						const pluginEndpoints = ${JSON.stringify(
							pluginEndpoints.map(({ identifier, safeIdentifier }) => ({
								identifier,
								safeIdentifier,
							})) || []
						)};

						const pluginSettingsEndpoints = ${JSON.stringify(pluginSettingsEndpoints.map(({ identifier, safeIdentifier }) => ({ identifier, safeIdentifier })) || [])};

						export const apiEndpoints = pluginEndpoints.map(({ identifier, safeIdentifier }) => ({
							identifier,
							onCreate: endpoints[safeIdentifier + '_onCreate'] || null,
							onEdit: endpoints[safeIdentifier + '_onEdit'] || null,
							onDelete: endpoints[safeIdentifier + '_onDelete'] || null,
						}));

						export const settingsEndpoints = pluginSettingsEndpoints.map(({ identifier, safeIdentifier }) => ({
							identifier,
							onSave: endpoints[safeIdentifier + '_onSave'] || null,
						}));
					`,
					},
					{
						id: 'virtual:studiocms/plugins/renderers',
						content: pluginRenderers
							? pluginRenderers.map(({ content }) => content).join('\n')
							: '',
					},
					{
						id: 'studiocms:plugins/renderers',
						content: `
						export const pluginRenderers = ${JSON.stringify(pluginRenderers.map(({ pageType, safePageType }) => ({ pageType, safePageType })) || [])};
					`,
					},
					{
						id: 'virtual:studiocms/plugins/post-processors',
						content: pluginPostProcessors.map(({ postProcessor }) => postProcessor).join('\n'),
					},
					{
						id: 'studiocms:plugins/post-processors',
						content: `
						import * as postProcessors from 'virtual:studiocms/plugins/post-processors';

						const pluginPostProcessors = ${JSON.stringify(pluginPostProcessors.map(({ id, safeId }) => ({ id, safeId })) || [])};

						export const renderPostProcessors = pluginPostProcessors.map(({ id, safeId }) => ({
							id,
							safeId,
							postProcessor: postProcessors[safeId + 'postProcessor'],
						}));
					`,
					},
					{
						id: 'virtual:studiocms/plugins/augments',
						content: [...pluginAugments]
							.map(({ components }) =>
								Object.entries(components)
									// value is the "export { default as ... } from '...';" string
									.map(([_key, value]) => value)
									.join('\n')
							)
							.join('\n'),
					},
					{
						id: 'virtual:studiocms/plugins/post-processor-augments',
						content: postProcessorAugments.map(({ postProcessor }) => postProcessor).join('\n'),
					},
					{
						id: 'studiocms:plugins/augments',
						content: `
						import * as augments from 'virtual:studiocms/plugins/augments';
						import * as postProcessorAugments from 'virtual:studiocms/plugins/post-processor-augments';
						import { convertToSafeString } from ${resolveModuleSpecifier('../utils/safeString.js')};

						const pluginAugments = ${JSON.stringify(pluginAugments || [])};
						const postProcessorPluginAugments = ${JSON.stringify(postProcessorAugments || [])};

						export const renderAugmentsList = [...pluginAugments, ...postProcessorPluginAugments].map(({ id, safeId }) => ({ id, safeId }));

						export const renderAugments = pluginAugments.map((entry) => {
							const { id, safeId, type, components } = entry;
							if (type === 'component') {
								return {
									id,
									type,
									components: Object.entries(components).reduce((acc, [key, value]) => ({
										...acc,
										[key]: augments[convertToSafeString(safeId + key)],
									}), {}),
								};
							}
							return {
								id,
								type,
								html: entry.html,
								components: Object.entries(components).reduce((acc, [key, value]) => ({
									...acc,
									[key]: augments[convertToSafeString(safeId + key)],
								}), {}),
							};
						});

						export const renderPostProcessorAugments = postProcessorPluginAugments.map((entry) => {
							const { id, safeId, type, postProcessor } = entry;
							return {
								id,
								type,
								postProcessor: postProcessorAugments[convertToSafeString(safeId + 'postProcessor')],
							};
						});
					`,
					},
					{
						id: 'studiocms:plugins/imageService',
						content: `
						export const imageServiceKeys = ${JSON.stringify(imageServiceKeys)};

						${imageServiceEndpoints.length > 0 ? imageServiceEndpoints.join('\n') : ''}
					`,
					},
					{
						id: 'studiocms:dashboard/augments/components',
						content: [
							...dashboardAugmentComponents.map(remapAugmentComps),
							`export const componentKeys = ${JSON.stringify(
								dashboardAugmentComponents.flatMap((components) => Object.keys(components))
							)};`,
						].join('\n'),
					},
					{
						id: 'studiocms:dashboard/augments/scripts',
						content: dashboardAugmentScripts
							.map((script) => `import ${toModuleSpecifier(script)};`)
							.join('\n'),
					},
					{
						id: 'studiocms:plugins/list',
						content: `
						export const pluginList = ${JSON.stringify(
							safePluginList.map(({ name, identifier }) => ({
								name,
								identifier,
							}))
						)};
					`,
					}
				);
			}
		}

		yield* verifyPluginRequires(sourcePluginsList, pluginRequires);

		yield* addVirtualImports(params, {
			name,
			imports: VirtualImports,
		});

		let pluginListLength = 0;
		let pluginListMessage = '';

		pluginListLength = safePluginList.length;
		pluginListMessage = safePluginList.map((p, i) => `${i + 1}. ${p.name}`).join('\n');

		const messageBox = boxen(pluginListMessage, {
			padding: 1,
			title: `Currently Installed StudioCMS Modules (${pluginListLength})`,
		});

		messages.push({
			label: 'studiocms:plugins',
			logLevel: 'info',
			message: ` \n \n${messageBox} \n \n`,
		});

		return {
			integrations,
			extraRoutes,
			safePluginList,
			messages,
			oAuthProvidersConfigured,
			pluginsTranslations,
			augmentTranslations,
		};
	});

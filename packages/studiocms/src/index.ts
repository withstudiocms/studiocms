/**
 * These triple-slash directives defines dependencies to various declaration files that will be
 * loaded when a user imports the StudioCMS integration in their Astro configuration file. These
 * directives must be first at the top of the file and can only be preceded by this comment.
 */
/// <reference types="@studiocms/ui/v/types" preserve="true" />
/// <reference types="../virtual.d.ts" preserve="true" />
/// <reference types="./theme.d.ts" preserve="true" />
/// <reference types="../ui.d.ts" />
/// <reference types="../astroenv.d.ts" />

import { promises as fsP, writeFileSync } from 'node:fs';
import studiocmsUi from '@studiocms/ui';
import { componentRegistryHandler } from '@withstudiocms/component-registry';
import { configResolverBuilder, exists, watchConfigFileBuilder } from '@withstudiocms/config-utils';
import { getLatestVersion, type Messages } from '@withstudiocms/internal_helpers/astro-integration';
import { DebugInfoProvider } from '@withstudiocms/internal_helpers/debug-info-provider';
import createPathResolver from '@withstudiocms/internal_helpers/pathResolver';
import { type Kysely, sql } from '@withstudiocms/kysely/kysely';
import { envField } from 'astro/config';
import dotenv from 'dotenv';
import { Effect } from 'effect';
import {
	addIntegrationArray,
	addVirtualImports,
	defineIntegration,
	EffectifyIntegrationHookError,
	injectScripts,
	integrationLogger,
	logMessages,
} from 'effectify/astro/integration';
import { compare as semCompare } from 'semver';
import pkgJson from '../package.json';
import {
	AstroConfigImageSettings,
	AstroConfigViteSettings,
	configPaths,
	getUiOpts,
	makeDashboardRoute,
} from './consts';
import { type DbDialectType, getDbClient } from './db';
import { StudioCMSCoreError } from './errors';
import { changelogHelper, checkAstroConfig, routeHandler } from './handlers';
import { pluginHandler } from './handlers/pluginHandler';
import { setupDbStudio } from './handlers/setupDbStudio.js';
import { nodeNamespaceBuiltinsAstro } from './integrations/node-namespace';
import { type StudioCMSConfig, StudioCMSOptionsSchema } from './schemas';
import {
	availableTranslationFileKeys,
	availableTranslations,
	currentFlags,
} from './virtuals/i18n/v-files.js';
import { VirtualModuleBuilder } from './virtuals/utils.js';

// Resolver Function
const { resolve } = createPathResolver(import.meta.url);

// Read the package.json file for the package name and version
const { name: pkgName, version: pkgVersion } = pkgJson;

dotenv.config({ quiet: true });

const StudioCMSRendererComponentPath = '../frontend/components/Renderer.astro';
const CustomImageComponentPath = '../frontend/components/CustomImage.astro';

// Built-in Components for the Component Registry
const builtInComponents = {
	'cms-img': resolve(CustomImageComponentPath),
};

/**
 * Effect to get the current time from the database.
 *
 * @remarks
 * This effect uses the provided database client to execute a simple SQL query
 * that retrieves the current time from the database server.
 *
 * @returns An effect that resolves to the result of the SQL query.
 */
// biome-ignore lint/suspicious/noExplicitAny: Allowed when using raw sql queries in this context
const getQuery = Effect.fn(({ db }: { db: Kysely<any> }) =>
	Effect.tryPromise({
		try: async () => db.executeQuery(sql`SELECT CURRENT_TIME;`.compile(db)),
		catch: (cause) =>
			new StudioCMSCoreError({
				message: `Failed to execute query: ${cause}`,
				cause,
			}),
	})
);

/**
 * Runs a database connection test using the specified driver dialect.
 *
 * @param driverDialect - The database dialect to use for the connection test.
 * @returns A promise that resolves when the connection test is complete.
 */
const runConnectionTest = (driverDialect: DbDialectType) =>
	getDbClient(driverDialect).pipe(Effect.flatMap(getQuery));

/**
 * **StudioCMS Integration**
 *
 * StudioCMS is an open-source headless CMS built for Astro, by members of the Astro community.
 *
 * To configure StudioCMS, create a `studiocms.config.*` file in the root of your Astro project.
 * Then, import the `defineStudioCMSConfig` function from `studiocms/config` and export the configuration as the default export.
 *
 * > **Note:** Supported config file extensions are `.ts`, `.js`, `.mts`, and `.mjs`.
 *
 * @see The [GitHub Repo: `withstudiocms/studiocms`](https://github.com/withstudiocms/studiocms) for more information on how to contribute to StudioCMS.
 * @see The [StudioCMS Docs](https://docs.studiocms.dev) for more information on how to use StudioCMS.
 */
export const studiocms = defineIntegration({
	name: pkgName,
	setup: ({ name }) => {
		// Resolved Options for StudioCMS
		let options: StudioCMSConfig;

		// Watch Config File Builder
		const watchConfigFile = watchConfigFileBuilder({
			configPaths,
		});

		// Config Resolver Builder
		const configResolver = configResolverBuilder({
			configPaths,
			label: name,
			effectSchema: StudioCMSOptionsSchema,
		});

		// Messages Array for Logging
		const messages: Messages = [];

		// Cache JSON file for storing the latest version check
		let cacheJsonFile: URL | undefined;

		// Is the integration running in development mode?
		let isDevMode = false;

		/**
		 * Logs an update check message with the specified log level.
		 *
		 * @param logLevel - The severity level of the log message. Can be 'info', 'warn', 'error', or 'debug'.
		 * @param message - The message to log.
		 */
		function logUpdateCheck(logLevel: Messages[number]['logLevel'], message: string) {
			messages.push({
				label: 'studiocms:update-check',
				logLevel,
				message,
			});
		}

		return {
			'astro:config:setup': Effect.fn(
				function* (params) {
					const { logger, updateConfig, createCodegenDir, command, config } = params;

					logger.info('Checking configuration...');

					isDevMode = command === 'dev';

					// Watch the StudioCMS Config File
					watchConfigFile(params);

					// Load the configuration using the config resolver
					options = yield* Effect.tryPromise({
						try: () => configResolver(params),
						catch: (cause) =>
							new StudioCMSCoreError({
								message: `Failed to load configuration: ${cause}`,
								cause,
							}),
					});

					const {
						dbStartPage,
						verbose,
						componentRegistry,
						features: {
							developerConfig,
							injectQuickActionsMenu,
							dashboardConfig: { dashboardEnabled, inject404Route, dashboardRouteOverride },
							authConfig,
						},
					} = options;

					const shouldInject404Route = inject404Route && dashboardEnabled;

					// Create logInfo object
					const logInfo = { logger, logLevel: 'info' as const, verbose };

					const dashboardRoute = makeDashboardRoute(dashboardRouteOverride);

					yield* Effect.all([
						integrationLogger(logInfo, 'Setting up StudioCMS...'),
						checkAstroConfig(params),
						changelogHelper(params, resolve('../CHANGELOG.md')),
						Effect.tryPromise({
							try: () => fsP.readFile(resolve('./virtuals/scripts/user-quick-tools.js'), 'utf-8'),
							catch: (cause) =>
								new StudioCMSCoreError({
									message: `Failed to read user quick tools script: ${cause}`,
									cause,
								}),
						}).pipe(
							Effect.flatMap((content) =>
								injectScripts(params, [
									{
										stage: 'page',
										content: content,
										enabled: injectQuickActionsMenu && !dbStartPage,
									},
								])
							)
						),
						Effect.tryPromise({
							try: () =>
								componentRegistryHandler(params, {
									config: {
										name,
										verbose,
										virtualId: 'studiocms:component-registry',
									},
									componentRegistry,
									builtInComponents,
								}),
							catch: (cause) =>
								new StudioCMSCoreError({
									message: `Failed to handle component registry: ${cause}`,
									cause,
								}),
						}),
					]);

					yield* integrationLogger(logInfo, 'Setting up plugin handler...');

					const {
						extraRoutes,
						integrations: pluginIntegrations,
						safePluginList,
						messages: pluginMessages,
						oAuthProvidersConfigured,
						pluginsTranslations,
						augmentTranslations,
					} = yield* pluginHandler({
						params,
						options: {
							...options,
							name,
							dashboardRoute,
						},
					});

					yield* integrationLogger(logInfo, 'Setting up routes...');

					yield* routeHandler(params, {
						oAuthProvidersConfigured,
						authConfig,
						dashboardEnabled,
						dashboardRoute,
						dbStartPage,
						developerConfig,
						extraRoutes,
						shouldInject404Route,
					});

					yield* integrationLogger(logInfo, 'Adding integrations...');

					yield* addIntegrationArray(params, [
						{ integration: nodeNamespaceBuiltinsAstro() },
						{ integration: studiocmsUi(getUiOpts(currentFlags)) },
						...pluginIntegrations,
					]);

					yield* integrationLogger(logInfo, 'Injecting Virtual modules...');

					const {
						dynamicVirtual,
						ambientScripts,
						namedVirtual,
						astroComponentVirtual,
						dynamicWithAstroVirtual,
						buildDefaultOnlyVirtual,
						buildVirtualConfig,
					} = VirtualModuleBuilder(resolve);

					// Initialize DebugInfoProvider
					const debugProvider = new DebugInfoProvider({
						databaseDialect: options.db.dialect,
						adapterName: config.adapter?.name || 'unknown',
						installedPlugins: safePluginList.map(({ name, identifier }) => ({ name, identifier })),
					});

					// Gather debug information
					const debugOutput = yield* Effect.tryPromise({
						try: () => debugProvider.getDebugInfoString(),
						catch: (cause) =>
							new StudioCMSCoreError({
								message: `Failed to gather debug information: ${cause}`,
								cause,
							}),
					});

					yield* addVirtualImports(params, {
						name,
						imports: {
							'studiocms:config': buildVirtualConfig(options),
							'studiocms:plugins': buildDefaultOnlyVirtual(safePluginList),
							'studiocms:version': buildDefaultOnlyVirtual(pkgVersion),
							'studiocms:lib': dynamicVirtual([
								'./virtuals/lib/headDefaults.js',
								'./virtuals/lib/routeMap.js',
								'./virtuals/lib/urlGen.js',
							]),
							'studiocms:notifier': dynamicVirtual(['./virtuals/services/notifier.js']),
							'studiocms:runtime': dynamicVirtual(['./virtuals/runtime.js']),
							'studiocms:notifier/client': dynamicVirtual([
								'./virtuals/services/notifier-client.js',
							]),
							'studiocms:mailer': dynamicVirtual(['./virtuals/services/mailer.js']),
							'studiocms:template-engine': namedVirtual({
								namedExport: 'templateEngine',
								path: './virtuals/template-engine/index.js',
								exportDefault: true,
							}),
							'studiocms:components': astroComponentVirtual({
								FormattedDate: '../frontend/components/FormattedDate.astro',
								Generator: '../frontend/components/Generator.astro',
							}),
							'studiocms:renderer': astroComponentVirtual({
								StudioCMSRenderer: StudioCMSRendererComponentPath,
							}),
							'studiocms:imageHandler/components': astroComponentVirtual({
								CustomImage: CustomImageComponentPath,
							}),
							'studiocms:plugin-helpers': dynamicVirtual([
								'./plugins.js',
								'./virtuals/plugins/index.js',
							]),
							'studiocms:auth/lib': dynamicVirtual(['./virtuals/auth/index.js']),
							'studiocms:auth/lib/types': dynamicVirtual(['./virtuals/auth/types.js']),
							'studiocms:auth/utils/validImages': dynamicVirtual([
								'../frontend/validImages/index.js',
							]),
							'studiocms:auth/scripts/three': ambientScripts(['./virtuals/auth/scripts/three.js']),
							'studiocms:i18n/config': `export default ${JSON.stringify({ ...options.locale.i18n })}`,
							'studiocms:i18n/virtual': `
								export const availableTranslationFileKeys = ${JSON.stringify(availableTranslationFileKeys)};
								export const availableTranslations = ${JSON.stringify(availableTranslations)};
								export const currentFlags = ${JSON.stringify(currentFlags)};
							`,
							'studiocms:i18n': dynamicWithAstroVirtual({
								dynamicExports: ['./virtuals/i18n/server.js'],
								astroComponents: {
									LanguageSelector: '../frontend/components/LanguageSelector.astro',
								},
							}),
							'studiocms:i18n/client': dynamicVirtual(['./virtuals/i18n/client.js']),
							'studiocms:i18n/plugin-translations': `
							  	const pluginTranslations = ${JSON.stringify(pluginsTranslations)};
								export default pluginTranslations;
							`,
							'studiocms:i18n/augment-translations': `
								const augmentTranslations = ${JSON.stringify(augmentTranslations)};
								export default augmentTranslations;
							`,
							'studiocms:i18n/plugins': dynamicVirtual(['./virtuals/i18n/plugin.js']),
							'studiocms:sdk': dynamicVirtual(['./virtuals/services/sdk.js']),
							'studiocms:debug-info': `export const debugInfo = ${JSON.stringify(debugOutput)};export default debugInfo;`,
							'studiocms:client-scripts/StorageFileBrowser': ambientScripts([
								'./virtuals/scripts/StorageFileBrowser.js',
							]),
						},
					});

					yield* integrationLogger(logInfo, 'Setting up database studio plugin...');
					yield* setupDbStudio(params, options.db);

					// Update the Astro Config
					yield* integrationLogger(
						logInfo,
						'Updating Astro Config with StudioCMS Resources and settings...'
					);
					updateConfig({
						image: AstroConfigImageSettings,
						vite: AstroConfigViteSettings,
						env: {
							schema: {
								// Auth Encryption Key
								CMS_ENCRYPTION_KEY: envField.string({
									context: 'server',
									access: 'secret',
									optional: false,
								}),
							},
						},
					});

					if (pluginMessages.length > 0) {
						messages.push(...pluginMessages);
					}

					yield* integrationLogger(logInfo, 'Verifying codegen cache...');
					const codegenDir = createCodegenDir();
					cacheJsonFile = new URL('cache.json', codegenDir);

					if (!exists(cacheJsonFile)) {
						writeFileSync(cacheJsonFile, '{}', 'utf-8');
					}
				},
				Effect.catch((cause) =>
					EffectifyIntegrationHookError.fromCause('astro:config:setup', cause)
				)
			),
			'astro:config:done': Effect.fn(({ config }) =>
				Effect.sync(() => {
					// Log Setup Complete
					messages.push({
						label: 'studiocms:setup',
						logLevel: 'info',
						message: 'Setup Complete. 🚀',
					});

					if (options.dbStartPage) {
						if (isDevMode) {
							messages.push({
								label: 'studiocms:start-page',
								logLevel: 'warn',
								message: `Start Page is enabled. This will be the only page available until you initialize your database and disable the config option that forces this page to be displayed. To get started, visit http://localhost:${config.server.port}/start/ in your browser to initialize your database and set up your installation.`,
							});
						} else {
							messages.push({
								label: 'studiocms:start-page',
								logLevel: 'error',
								message:
									'Start Page is enabled. Please ensure you have set up your StudioCMS database and disabled the Start Page before building for production.',
							});
						}
					}

					if (options.features.developerConfig.demoMode !== false) {
						messages.push({
							label: 'studiocms:demo-mode',
							logLevel: 'info',
							message:
								'Demo Mode is Enabled. This means that the StudioCMS Dashboard will be available to the public using the provided credentials and the REST API has been disabled. To disable Demo Mode, set the `demoMode` option to `false` or remove the option in your StudioCMS configuration.',
						});
					}
				})
			),
			'astro:server:start': Effect.fn(({ logger }) =>
				Effect.tryPromise({
					try: () =>
						getLatestVersion(name, logger.fork('studiocms:update-check'), cacheJsonFile, isDevMode),
					catch: (cause) =>
						new StudioCMSCoreError({
							message: `Failed to get latest version: ${cause}`,
							cause,
						}),
				}).pipe(
					Effect.catch((cause) => {
						logUpdateCheck('error', `Failed to get latest version: ${cause}`);
						return Effect.succeed(null);
					}),
					Effect.flatMap((latestVersion) =>
						Effect.sync(() => {
							if (latestVersion) {
								const comparison = semCompare(pkgVersion, latestVersion);
								if (comparison === -1) {
									logUpdateCheck(
										'warn',
										`A new version of '${name}' is available. Please update to ${latestVersion} using your favorite package manager.`
									);
								} else if (comparison === 0) {
									logUpdateCheck(
										'info',
										`You are using the latest version of '${name}' (${pkgVersion})`
									);
								} else {
									logUpdateCheck(
										'info',
										`You are using a newer version (${pkgVersion}) of '${name}' than the latest release (${latestVersion})`
									);
								}
							}
						})
					),
					Effect.andThen(
						runConnectionTest(options.db.dialect).pipe(
							Effect.andThen(
								Effect.sync(() => {
									messages.push({
										label: 'studiocms:database',
										logLevel: 'info',
										message: '✅ Successfully connected to the database.',
									});
								})
							),
							Effect.catch((cause) =>
								Effect.sync(() => {
									messages.push({
										label: 'studiocms:database',
										logLevel: 'error',
										message: `❌ Error connecting to the database: ${cause.message}`,
									});
								})
							)
						)
					),
					Effect.andThen(logMessages(messages, options, logger)),
					Effect.catch((cause) =>
						EffectifyIntegrationHookError.fromCause('astro:server:start', cause)
					)
				)
			),
			'astro:build:done': Effect.fn(({ logger }) =>
				logMessages(messages, options, logger).pipe(
					Effect.catch((cause) =>
						EffectifyIntegrationHookError.fromCause('astro:build:done', cause)
					)
				)
			),
		};
	},
});

export default studiocms;

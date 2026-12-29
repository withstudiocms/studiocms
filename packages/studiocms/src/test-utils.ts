import type { APIContext, AstroIntegration, AstroIntegrationLogger } from 'astro';
import { Schema } from 'effect';
import {
	type Augment,
	type SetAuthService,
	type SetDashboard,
	type SetFrontend,
	type SetImageService,
	type SetRendering,
	type SetSitemap,
	type StudioCMSPlugin,
	type StudioCMSPluginDef,
	StudioCMSPluginSchema,
} from './schemas/index.js';
import type { PluginRenderer } from './types.js';

/**
 * Factory function to create a test instance of the StudioCMS UI plugin with predefined icon sets.
 *
 * This function initializes the StudioCMS UI plugin with the `noInjectCSS` option set to `true`
 * and includes a selection of icons from the `flat-color-icons`, `simple-icons`, and `circle-flags` icon sets.
 * It is intended for use in testing environments where the full UI functionality is not required, but access to
 * the plugin's features and icons is necessary for validating plugin behavior.
 *
 * @returns A configured instance of the StudioCMS UI plugin for testing purposes.
 */
export { TestStudioCmsUiInstance } from './test-ui-instance.js';

type HookRun<T> = { hasHook: boolean; hookResults: T };
export interface PluginHookResults {
	astroConfig: HookRun<{ integrations: AstroIntegration[] }>;
	studiocmsConfig: HookRun<{
		authService: Partial<SetAuthService>;
		dashboard: Partial<SetDashboard>;
		dashboardAugments: Partial<Augment>;
		frontend: Partial<SetFrontend>;
		imageService: Partial<SetImageService>;
		rendering: Partial<SetRendering>;
		sitemap: Partial<SetSitemap>;
	}>;
}

/**
 * Utility class for testing StudioCMS plugins by simulating hook execution and collecting results.
 *
 * The `StudioCMSPluginTester` provides methods to:
 * - Create mock loggers for use in plugin hooks.
 * - Execute the `studiocms:astro:config` and `studiocms:config:setup` hooks, if present, on a given plugin.
 * - Collect and return integration and configuration data set by these hooks.
 * - Retrieve basic plugin metadata.
 *
 * @remarks
 * This class is intended for use in test environments to facilitate inspection and validation of plugin behavior.
 *
 * @example
 * ```typescript
 * const tester = new StudioCMSPluginTester(myPlugin);
 * const info = tester.getPluginInfo();
 * const hookResults = await tester.getHookResults();
 * ```
 */
export class StudioCMSPluginTester {
	readonly plugin: StudioCMSPlugin;
	private readonly injectedLogger?: AstroIntegrationLogger;

	constructor(plugin: StudioCMSPluginDef, logger?: AstroIntegrationLogger) {
		this.plugin = Schema.decodeSync(StudioCMSPluginSchema)(plugin);
		this.injectedLogger = logger;
	}

	/**
	 * Creates a mock logger object for testing purposes.
	 *
	 * The returned logger implements the `AstroIntegrationLogger` interface and provides
	 * stubbed logging methods (`info`, `warn`, `error`, `debug`) that delegate to the corresponding
	 * `console` methods. It also includes a `fork` method, which returns a new mock logger
	 * instance with an attached label for testing logger forking behavior.
	 *
	 * @returns {AstroIntegrationLogger} A mock logger instance suitable for use in tests.
	 */
	private createMockLogger(): AstroIntegrationLogger {
		if (this.injectedLogger) return this.injectedLogger;
		// biome-ignore lint/suspicious/noExplicitAny: this is fine
		const logger: Record<string, any> = {
			info: console.log,
			warn: console.warn,
			error: console.error,
			debug: console.debug,
			fork: (label: string) => {
				// Each fork returns a new mock logger with the label attached for testing
				const forked = this.createMockLogger();
				forked.label = label;
				return forked;
			},
		};
		return logger as unknown as AstroIntegrationLogger;
	}

	/**
	 * Executes the 'studiocms:astro:config' hook if it exists on the plugin,
	 * providing a mock logger and a method to collect Astro integrations.
	 *
	 * @returns A promise that resolves to an object containing the collected integrations.
	 *
	 * @remarks
	 * This method checks if the plugin defines a 'studiocms:astro:config' hook as a function.
	 * If so, it invokes the hook with a mock logger and an `addIntegrations` callback,
	 * which accumulates integrations into an array. The collected integrations are then
	 * returned in an object.
	 */
	private async runAstroConfigHook(): Promise<{ integrations: AstroIntegration[] }> {
		const integrations: AstroIntegration[] = [];
		if (typeof this.plugin.hooks['studiocms:astro-config'] === 'function') {
			await this.plugin.hooks['studiocms:astro-config']({
				logger: this.createMockLogger(),
				addIntegrations: async (newIntegrations) => {
					const toAdd = Array.isArray(newIntegrations) ? newIntegrations : [newIntegrations];
					integrations.push(...toAdd);
				},
			});
		}
		return { integrations };
	}

	/**
	 * Executes the `studiocms:config:setup` hook on the current plugin, if available,
	 * and collects configuration options set by the hook into partial option objects.
	 *
	 * This method mocks the hook's context by providing setter functions for various
	 * StudioCMS configuration aspects, such as authentication, dashboard, frontend,
	 * image service, rendering, and sitemap. Each setter captures the values provided
	 * by the hook and stores them in corresponding partial option objects.
	 *
	 * @returns A promise that resolves to an object containing the collected configuration
	 *          options for authentication service, dashboard, frontend, image service,
	 *          rendering, and sitemap.
	 *
	 * @remarks
	 * This utility is primarily intended for testing purposes, allowing inspection of
	 * configuration values set by a plugin's `studiocms:config:setup` hook.
	 */
	public async runStudioCMSConfigHook(): Promise<{
		authService: Partial<SetAuthService>;
		dashboard: Partial<SetDashboard>;
		dashboardAugments: Partial<Augment>;
		frontend: Partial<SetFrontend>;
		imageService: Partial<SetImageService>;
		rendering: Partial<SetRendering>;
		sitemap: Partial<SetSitemap>;
	}> {
		const authService: Partial<SetAuthService> = {};
		const dashboard: Partial<SetDashboard> = {};
		const dashboardAugments: Partial<Augment> = {};
		const frontend: Partial<SetFrontend> = {};
		const imageService: Partial<SetImageService> = {};
		const rendering: Partial<SetRendering> = {};
		const sitemap: Partial<SetSitemap> = {};

		const hooks = this.plugin.hooks;

		const logger = this.createMockLogger();

		if (typeof hooks['studiocms:auth'] === 'function') {
			await hooks['studiocms:auth']({
				logger,
				setAuthService: async ({ oAuthProvider }) => {
					if (oAuthProvider !== undefined) {
						authService.oAuthProvider = oAuthProvider;
					}
				},
			});
		}

		if (typeof hooks['studiocms:dashboard'] === 'function') {
			await hooks['studiocms:dashboard']({
				logger,
				setDashboard: async ({ dashboardGridItems, dashboardPages }) => {
					if (dashboardGridItems !== undefined) {
						dashboard.dashboardGridItems = dashboardGridItems;
					}
					if (dashboardPages !== undefined) {
						dashboard.dashboardPages = dashboardPages;
					}
				},
				augmentDashboard: async ({ components, scripts }) => {
					if (components !== undefined) {
						dashboardAugments.components = components;
					}
					if (scripts !== undefined) {
						dashboardAugments.scripts = scripts;
					}
				},
			});
		}

		if (typeof hooks['studiocms:frontend'] === 'function') {
			await hooks['studiocms:frontend']({
				logger,
				setFrontend: async ({ frontendNavigationLinks }) => {
					if (frontendNavigationLinks !== undefined) {
						frontend.frontendNavigationLinks = frontendNavigationLinks;
					}
				},
			});
		}

		if (typeof hooks['studiocms:image-service'] === 'function') {
			await hooks['studiocms:image-service']({
				logger,
				setImageService: async ({ imageService: imgService }) => {
					if (imgService !== undefined) {
						imageService.imageService = imgService;
					}
				},
			});
		}

		if (typeof hooks['studiocms:rendering'] === 'function') {
			await hooks['studiocms:rendering']({
				logger,
				setRendering: async ({ pageTypes, augments }) => {
					if (pageTypes !== undefined) {
						rendering.pageTypes = pageTypes;
					}
					if (augments !== undefined) {
						rendering.augments = augments;
					}
				},
			});
		}

		if (typeof hooks['studiocms:sitemap'] === 'function') {
			await hooks['studiocms:sitemap']({
				logger,
				setSitemap: async ({ sitemaps, triggerSitemap }) => {
					if (sitemaps !== undefined) {
						sitemap.sitemaps = sitemaps;
					}
					if (triggerSitemap !== undefined) {
						sitemap.triggerSitemap = triggerSitemap;
					}
				},
			});
		}
		return {
			authService,
			dashboard,
			dashboardAugments,
			frontend,
			imageService,
			rendering,
			sitemap,
		};
	}

	/**
	 * Retrieves information about the current plugin.
	 *
	 * @returns An object containing the plugin's identifier, name, and dependencies.
	 */
	public getPluginInfo(): Pick<StudioCMSPlugin, 'identifier' | 'name' | 'requires'> {
		return {
			identifier: this.plugin.identifier,
			name: this.plugin.name,
			requires: this.plugin.requires,
		};
	}

	/**
	 * Checks if the plugin has any StudioCMS-specific hooks defined.
	 *
	 * @returns A boolean indicating whether the plugin defines any of the StudioCMS hooks.
	 */
	private hasStudioCMSHooks(): boolean {
		if (!this.plugin.hooks) return false;
		const hookKeys = [
			'studiocms:auth',
			'studiocms:dashboard',
			'studiocms:frontend',
			'studiocms:image-service',
			'studiocms:rendering',
			'studiocms:sitemap',
		] as const;
		return hookKeys.some((key) => typeof this.plugin.hooks[key] === 'function');
	}

	/**
	 * Asynchronously retrieves the results of configured plugin hooks.
	 *
	 * @returns An object containing the presence and results of the 'studiocms:astro:config' and 'studiocms:config:setup' hooks.
	 * - `astroConfig`: Indicates if the 'studiocms:astro:config' hook exists and provides its execution results.
	 * - `studiocmsConfig`: Indicates if the hooks exists and provides its execution results.
	 */
	public async getHookResults(): Promise<PluginHookResults> {
		return {
			astroConfig: {
				hasHook: typeof this.plugin.hooks['studiocms:astro-config'] === 'function',
				hookResults: await this.runAstroConfigHook(),
			},
			studiocmsConfig: {
				hasHook: this.hasStudioCMSHooks(),
				hookResults: await this.runStudioCMSConfigHook(),
			},
		};
	}

	/**
	 * Asynchronously retrieves the rendering configuration results from the plugin's StudioCMS config hook.
	 *
	 * @returns A promise that resolves to the rendering configuration results defined by the plugin.
	 */
	private async getRenderingHookResults(): Promise<Partial<SetRendering>> {
		const hookResults = await this.runStudioCMSConfigHook();
		return hookResults.rendering;
	}

	/**
	 * Asynchronously retrieves the page types defined by the plugin.
	 *
	 * @returns A promise that resolves to an array of page types defined in the plugin's rendering configuration.
	 */
	private async getPluginPageTypes(): Promise<NonNullable<SetRendering['pageTypes']>> {
		const hookResults = await this.getRenderingHookResults();
		return hookResults.pageTypes || [];
	}

	/**
	 * Asynchronously retrieves the PluginRenderer for a given page type identifier.
	 *
	 * @param identifier - The unique identifier of the page type whose renderer is to be retrieved.
	 * @returns A promise that resolves to the PluginRenderer if found, or null if not found or not defined.
	 */
	public async getPluginRenderer(identifier: string): Promise<PluginRenderer | null> {
		// Get the page types
		const pageTypes = await this.getPluginPageTypes();

		// Find the page type with the matching identifier
		const pageType = pageTypes.find((pt) => pt.identifier === identifier);

		// If no page type or renderer component is found, return null
		if (!pageType?.rendererComponent) return null;

		try {
			// Dynamically import the renderer module
			const rendererModule = await import(pageType.rendererComponent);

			// Return null if not found
			if (!rendererModule.default) return null;

			// Return the default export as PluginRenderer
			return rendererModule.default as PluginRenderer;
		} catch (error) {
			throw new Error(
				`Failed to import renderer for pageType "${identifier}" from "${pageType.rendererComponent}" in plugin "${this.plugin.identifier}": ${String(error)}`
			);
		}
	}

	/**
	 * Asynchronously retrieves any renderer augments defined by the plugin.
	 *
	 * @returns A promise that resolves to the renderer augments if found, or null if not defined.
	 */
	public async getPluginRendererAugments(): Promise<SetRendering['augments'] | null> {
		// Get the rendering configuration results
		const results = await this.getRenderingHookResults();
		const augments = results.augments;

		// If no augments are defined, return null
		if (augments == null) return null;

		return augments;
	}
}

/**
 * Mocks the Astro locals for testing purposes.
 *
 * @returns An object representing the mocked Astro locals.
 */
export const MockAstroLocals = (): APIContext['locals'] => {
	const date = new Date();
	return {
		StudioCMS: {
			siteConfig: {
				id: '',
				data: {
					title: 'Test Site',
					description: 'A test site for StudioCMS',
					defaultOgImage: 'https://example.com/default-og-image.png',
					diffPerPage: 10,
					enableDiffs: false,
					enableMailer: false,
					gridItems: [],
					loginPageBackground: 'studiocms-curves',
					loginPageCustomImage: null,
					siteIcon: null,
					_config_version: '1.0.0',
				},
			},
			defaultLang: 'en',
			latestVersion: {
				lastCacheUpdate: date,
				version: '0.0.0-test',
			},
			SCMSGenerator: 'StudioCMS v0.0.0-test',
			SCMSUiGenerator: 'StudioCMS UI v0.0.0-test',
			// biome-ignore lint/suspicious/noExplicitAny: The routeMap is mocked as any for testing purposes
			routeMap: {} as any,
		},
	};
};

declare module 'virtual:studiocms/route-config' {
	export const routeConfig: import('./src/handlers/frontend/types.ts').ProcessedRouteConfig;
	export default routeConfig;
}

declare module 'studiocms:storage-manager/module' {
	const module: typeof import('./src/handlers/storage-manager/core/no-op-storage-manager.ts').default;
	export default module;
}

declare module 'studiocms:storage-manager/name' {
	export const storageManagerName: string;
	export const isDefaultManager: boolean;
	export default storageManagerName;
}

declare module 'studiocms:client-scripts/StorageFileBrowser' {}

declare module 'studiocms:debug-info' {
	export const debugInfo: string;
	export default debugInfo;
}

declare module 'studiocms:dashboard/augments/components' {
	export const componentKeys: string[];
}

declare module 'studiocms:dashboard/augments/scripts' {}

declare module 'studiocms:components/dashboard-grid-items' {
	export const dashboardGridItems: import('./src/schemas/plugins/shared.ts').GridItemUsable[];
	export default dashboardGridItems;
}

declare module 'studiocms:plugins/dashboard-pages/user' {
	const dashboardPages: import('./src/schemas/index').FinalDashboardPage[];
	export default dashboardPages;
}

declare module 'studiocms:plugins/dashboard-pages/admin' {
	const dashboardPages: import('./src/schemas/index').FinalDashboardPage[];
	export default dashboardPages;
}

declare module 'studiocms:plugins/endpoints' {
	export const apiEndpoints: {
		identifier: string;
		onCreate: import('./src/plugins.ts').PluginAPIRoute<'onCreate'> | null;
		onEdit: import('./src/plugins.ts').PluginAPIRoute<'onEdit'> | null;
		onDelete: import('./src/plugins.ts').PluginAPIRoute<'onDelete'> | null;
	}[];

	export const settingsEndpoints: {
		identifier: string;
		onSave: import('astro').APIRoute | null;
	}[];
}

declare module 'studiocms:plugins/renderers' {
	export const pluginRenderers: {
		pageType: string;
		safePageType: string;
	}[];
}

declare module 'studiocms:plugins/augments' {
	export const renderAugments: import('./src/types.js').RenderAugment[];
	export const renderPostProcessorAugments: import('./src/types.js').PostProcessorRenderAugment[];
	export const renderAugmentsList: import('./src/types.js').AugmentListItem[];
}

declare module 'studiocms:plugins/post-processors' {
	export const renderPostProcessors: import('./src/types.js').PluginPostProcessor[];
}

declare module 'studiocms:plugins/list' {
	export const pluginList: {
		identifier: string;
		name: string;
	}[];
}

declare module 'studiocms:mailer' {
	type Mod = typeof import('./src/virtuals/services/mailer.ts');
	export const Mailer: Mod['Mailer'];
	export type MailOptions = import('./src/virtuals/services/mailer.ts').MailOptions;
	export type MailerResponse = import('./src/virtuals/services/mailer.ts').MailerResponse;
}

declare module 'studiocms:template-engine' {
	export type EngineContext = import('./src/virtuals/template-engine/index').EngineContext;
	export type TemplateEngineError = import('./src/virtuals/template-engine/index').TemplateEngineError;
	export type Templates = import('./src/virtuals/template-engine/index').Templates;
	export type AllTemplates = import('./src/virtuals/template-engine/index').AllTemplates;
	export type TemplateEngineService = import('./src/virtuals/template-engine/index').TemplateEngineService;
	export type TemplateKeys = import('./src/virtuals/template-engine/index').TemplateKeys;

	export const templateEngine: typeof import('./src/virtuals/template-engine/index').templateEngine;
	export default templateEngine;
}

declare module 'studiocms:notifier' {
	type Mod = typeof import('./src/virtuals/services/notifier.ts');
	export const Notifications: Mod['Notifications'];

	export type UserNotification = import('./src/virtuals/services/notifier.ts').UserNotification;
	export type EditorNotification = import('./src/virtuals/services/notifier.ts').EditorNotification;
	export type AdminNotification = import('./src/virtuals/services/notifier.ts').AdminNotification;
	export const notificationTypes: typeof import('./src/virtuals/services/notifier.ts').notificationTypes;
	export const notificationTitleStrings: typeof import('./src/virtuals/services/notifier.ts').notificationTitleStrings;
}

declare module 'studiocms:notifier/client' {
	export type UserNotificationOptions =
		import('./src/virtuals/services/notifier-client.ts').UserNotificationOptions;
	export const getEnabledNotificationCheckboxes: typeof import('./src/virtuals/services/notifier-client.ts').getEnabledNotificationCheckboxes;
	export const formatNotificationOptions: typeof import('./src/virtuals/services/notifier-client.ts').formatNotificationOptions;
}

declare module 'studiocms:config' {
	export const config: import('./src/schemas/index.js').StudioCMSConfig;
	export default config;

	export const dashboardConfig: import('./src/schemas/index.js').StudioCMSConfig['features']['dashboardConfig'];
	export const authConfig: import('./src/schemas/index.js').StudioCMSConfig['features']['authConfig'];
	export const developerConfig: import('./src/schemas/index.js').StudioCMSConfig['features']['developerConfig'];
	export const sdk: import('./src/schemas/index.js').StudioCMSConfig['features']['sdk'];
	export const db: import('./src/schemas/index.js').StudioCMSConfig['db'];
}

declare module 'studiocms:version' {
	export const mod: string;
	export default mod;
}

declare module 'studiocms:ui/version' {
	export const mod: string;
	export default mod;
}

declare module 'studiocms:changelog' {
	export const mod: string;
	export default mod;
}

declare module 'studiocms:components' {
	export const FormattedDate: typeof import('./frontend/components/FormattedDate.astro').default;
	export const Generator: typeof import('./frontend/components/Generator.astro').default;
}

declare module 'virtual:studiocms/components/Editors' {
	export const editorKeys: string[];
}

declare module 'studiocms:i18n/config' {
	export const config: import('./src/schemas/config/index').StudioCMSConfig['locale']['i18n'];
	export default config;
}

declare module 'studiocms:i18n/virtual' {
	export const availableTranslationFileKeys: typeof import('./src/virtuals/i18n/v-files.ts').availableTranslationFileKeys;
	export const availableTranslations: typeof import('./src/virtuals/i18n/v-files.ts').availableTranslations;
	export const currentFlags: typeof import('./src/virtuals/i18n/v-files.ts').currentFlags;
}

declare module 'studiocms:i18n' {
	export type UiLanguageKeys = import('./src/virtuals/i18n/server.ts').UiLanguageKeys;
	export type UiTranslations = import('./src/virtuals/i18n/server.ts').UiTranslations;
	export const staticPaths: typeof import('./src/virtuals/i18n/server.ts').staticPaths;
	export const getLangFromUrl: typeof import('./src/virtuals/i18n/server.ts').getLangFromUrl;
	export const useTranslations: typeof import('./src/virtuals/i18n/server.ts').useTranslations;
	export const useTranslatedPath: typeof import('./src/virtuals/i18n/server.ts').useTranslatedPath;
	export const getCurrentURLPath: typeof import('./src/virtuals/i18n/server.ts').getCurrentURLPath;
	export const switchLanguage: typeof import('./src/virtuals/i18n/server.ts').switchLanguage;
	export const defaultLang: typeof import('./src/virtuals/i18n/server.ts').defaultLang;
	export const LanguageSelector: typeof import('./frontend/components/LanguageSelector.astro').default;
	export const generateComponentTranslationMap: typeof import('./src/virtuals/i18n/server.ts').generateComponentTranslationMap;
}

declare module 'studiocms:i18n/client' {
	export type UiTranslationKey = import('./src/virtuals/i18n/client.ts').UiTranslationKey;

	export const registry: typeof import('./src/virtuals/i18n/client.ts').registry;
	export const $localeSettings: typeof import('./src/virtuals/i18n/client.ts').$localeSettings;
	export const $locale: typeof import('./src/virtuals/i18n/client.ts').$locale;
	export const format: typeof import('./src/virtuals/i18n/client.ts').format;
	export const $i18n: typeof import('./src/virtuals/i18n/client.ts').$i18n;
	export const baseTranslation: typeof import('./src/virtuals/i18n/client.ts').baseTranslation;
	export const documentUpdater: typeof import('./src/virtuals/i18n/client.ts').documentUpdater;
	export const makeTranslation: typeof import('./src/virtuals/i18n/client.ts').makeTranslation;
	export const updateElmLabel: typeof import('./src/virtuals/i18n/client.ts').updateElmLabel;
	export const defaultLang: typeof import('./src/virtuals/i18n/client.ts').defaultLang;
	export const uiTranslationsAvailable: typeof import('./src/virtuals/i18n/client.ts').uiTranslationsAvailable;
	export const pageHeaderUpdater: typeof import('./src/virtuals/i18n/client.ts').pageHeaderUpdater;
	export const updateSelectElmLabel: typeof import('./src/virtuals/i18n/client.ts').updateSelectElmLabel;
	export const updateElmPlaceholder: typeof import('./src/virtuals/i18n/client.ts').updateElmPlaceholder;
	export const updateToggleElmLabel: typeof import('./src/virtuals/i18n/client.ts').updateToggleElmLabel;
	export const updateTabLabel: typeof import('./src/virtuals/i18n/client.ts').updateTabLabel;
	export const updateTrueFalseSelectOptions: typeof import('./src/virtuals/i18n/client.ts').updateTrueFalseSelectOptions;
	export const updateSelectOptions: typeof import('./src/virtuals/i18n/client.ts').updateSelectOptions;
}

declare module 'studiocms:i18n/plugin-translations' {
	const pluginTranslations: import('./src/schemas/plugins/i18n.ts').PluginTranslationCollection;
	export default pluginTranslations;
}

declare module 'studiocms:i18n/augment-translations' {
	const augmentTranslations: import('./src/schemas/plugins/i18n.ts').PluginAugmentsTranslationCollection;
	export default augmentTranslations;
}

declare module 'studiocms:i18n/plugins' {
	export declare class PluginTranslations extends HTMLElement {
		currentLang: string | undefined;
		constructor();
		connectedCallback(): void;
	}
	export const $pluginI18n: typeof import('./src/virtuals/i18n/plugin.ts').$pluginI18n;
	export const $augmentI18n: typeof import('./src/virtuals/i18n/plugin.ts').$augmentI18n;
}

declare module 'studiocms:imageHandler/components' {
	export const CustomImage: typeof import('./frontend/components/CustomImage.astro').default;
}

declare module 'studiocms:lib' {
	export const headDefaults: typeof import('./src/virtuals/lib/headDefaults.js').headDefaults;
	export const getSluggedRoute: typeof import('./src/virtuals/lib/routeMap.js').getSluggedRoute;
	export const getEditRoute: typeof import('./src/virtuals/lib/routeMap.js').getEditRoute;
	export const getDeleteRoute: typeof import('./src/virtuals/lib/routeMap.js').getDeleteRoute;
	export const makeNonDashboardRoute: typeof import('./src/virtuals/lib/routeMap.js').makeNonDashboardRoute;
	export const makeDashboardRoute: typeof import('./src/virtuals/lib/routeMap.js').makeDashboardRoute;
	export const StudioCMSRoutes: typeof import('./src/virtuals/lib/routeMap.js').StudioCMSRoutes;
	export const urlGenFactory: typeof import('./src/virtuals/lib/urlGen.js').default;
}

declare module 'studiocms:plugins' {
	const mod: import('./src/plugins.js').SafePluginListType;
	export default mod;
}

declare module 'studiocms:plugin-helpers' {
	export type SettingsField = import('./src/plugins.js').SettingsField;
	export type SafePluginListType = import('./src/plugins.js').SafePluginListType;
	export type StudioCMSPlugin = import('./src/plugins.js').StudioCMSPlugin;
	export type AvailableDashboardPages = import('./src/plugins.js').AvailableDashboardPages;
	export type FinalDashboardPage = import('./src/plugins.ts').FinalDashboardPage;
	export type DashboardPage = import('./src/plugins.js').DashboardPage;

	export const getPluginDashboardPages: typeof import('./src/virtuals/plugins/index.js').getPluginDashboardPages;
	export const frontendNavigation: typeof import('./src/virtuals/plugins/index.js').frontendNavigation;
}

declare module 'studiocms:component-registry' {
	/**
	 * List of component keys that are registered in the component registry.
	 */
	export const componentKeys: string[];

	/**
	 * List of component properties that are registered in the component registry.
	 *
	 * Each entry in the array is an object with a `name` and `props` property.
	 * The `props` property is an array of objects representing the properties of the component.
	 */
	export const componentProps: import('@withstudiocms/component-registry/types').ComponentRegistryEntry[];
}

declare module 'studiocms:component-registry/runtime' {
	/**
	 * Represents an entry in the component registry.
	 *
	 * Extends the `AstroComponentProps` interface to include additional metadata.
	 *
	 * @property safeName - A readonly string representing a safe, unique identifier for the component.
	 */
	export type ComponentRegistryEntry =
		import('@withstudiocms/component-registry/runtime').ComponentRegistryEntry;

	/**
	 * @returns A promise that resolves to an object containing the imported components.
	 */
	export const getRendererComponents: typeof import('@withstudiocms/component-registry/runtime').getRendererComponents;

	/**
	 * Returns the component registry entries.
	 *
	 * @returns {ComponentRegistryEntry[]} An object mapping safe component names to their registry entries.
	 */
	export const getRegistryComponents: typeof import('@withstudiocms/component-registry/runtime').getRegistryComponents;

	/**
	 * List of component properties that are registered in the component registry.
	 *
	 * Each entry in the array is an object with a `name` and `props` property.
	 * The `props` property is an array of objects representing the properties of the component.
	 */
	export const componentProps: import('@withstudiocms/component-registry/runtime').ComponentRegistryEntry[];

	/**
	 * Converts all underscores in a given string to hyphens.
	 *
	 * @param str - The input string containing underscores to be converted.
	 * @returns A new string with all underscores replaced by hyphens.
	 */
	export const convertUnderscoresToHyphens: typeof import('@withstudiocms/component-registry/runtime').convertUnderscoresToHyphens;
	/**
	 * Converts all hyphens in a given string to underscores.
	 *
	 * @param str - The input string containing hyphens to be converted.
	 * @returns A new string with all hyphens replaced by underscores.
	 */
	export const convertHyphensToUnderscores: typeof import('@withstudiocms/component-registry/runtime').convertHyphensToUnderscores;

	export const setupRendererComponentProxy: typeof import('@withstudiocms/component-registry/runtime').setupRendererComponentProxy;

	export const createRenderer: typeof import('@withstudiocms/component-registry/runtime').createRenderer;
}

declare module 'studiocms:runtime' {
	type Mod = import('./src/virtuals/runtime').Mod;
	const mod: Mod;
	export = mod;
}

declare module 'studiocms:sdk' {
	type Mod = typeof import('./src/virtuals/services/sdk.js');
	
	export type SDKCoreLive = import('./src/virtuals/services/sdk.js').SDKCoreLive;

	/**
	 * The new Effect-TS based SDK implementation that replaces the deprecated SDK.
	 * This unified SDK merges the normal and cached SDK functionalities.
	 *
	 * @example
	 * ```ts
	 * import { Effect } from 'studiocms/effect';
	 * import { SDKCore } from 'studiocms:sdk';
	 *
	 * const db = Effect.gen(function* () {
	 *   const sdk = yield* SDKCore;
	 *
	 *   return sdk.db;
	 * }).pipe(Effect.provide(SDKCore.Default));
	 * ```
	 */
	export const SDKCore: Mod['SDKCore'];

	/**
	 * The main StudioCMS SDK Core Layer.
	 *
	 * @remarks
	 * This layer initializes the database client, builds the SDK context, and then creates the StudioCMS SDK Core.
	 */
	export const SDKCoreLayer: Mod['SDKCoreLayer'];

	/**
	 * VanillaJS Version of the SDKCore. Most internal functions will still contain Effects, you can use `runSDK` from the 'studiocms:sdk' to run these as normal async functions
	 *
	 * @example
	 * ```ts
	 * import { SDKCoreJs, runSDK } from 'studiocms:sdk';
	 *
	 * const pages = await runSDK(SDKCoreJs.GET.pages());
	 * ```
	 */
	export const SDKCoreJs: Mod['SDKCoreJs'];
}

declare module 'studiocms:auth/utils/validImages' {
	export const validImages: typeof import('./frontend/validImages/index').validImages;
}

declare module 'studiocms:auth/scripts/three' {
	/**
	 * This module should be imported within a script tag.
	 * @example <script>import "studiocms:auth/scripts/three";</script>
	 */

	// biome-ignore lint/suspicious/noExplicitAny: This is a valid use case for explicit any
	const defaultExport: any;
	export default defaultExport;
}

declare module 'studiocms:auth/lib' {
	type Mod = import('./src/virtuals/auth/index.js').Mod;
	const mod: Mod;
	export = mod;
}

declare module 'studiocms:auth/lib/types' {
	/**
	 * Represents a table of OAuth accounts.
	 *
	 * @interface OAuthAccountsTable
	 * @property {string} provider - The name of the OAuth provider (e.g., Google, Facebook).
	 * @property {string} providerUserId - The unique identifier for the user provided by the OAuth provider.
	 * @property {string} userId - The unique identifier for the user within the application.
	 */
	export type OAuthAccountsTable = import('./src/virtuals/auth/types.js').OAuthAccountsTable;
	/**
	 * Interface representing a table of user permissions.
	 *
	 * @interface PermissionsTable
	 * @property {string} user - The username of the individual.
	 * @property {string} rank - The rank or role assigned to the user.
	 */
	export type PermissionsTable = import('./src/virtuals/auth/types.js').PermissionsTable;
	/**
	 * Represents the session data for a user.
	 *
	 * @property {boolean} isLoggedIn - Indicates whether the user is logged in.
	 * @property {UserTable | null} user - The user data, or null if no user is logged in.
	 * @property {'owner' | 'admin' | 'editor' | 'visitor' | 'unknown'} permissionLevel - The permission level of the user.
	 */
	export type UserSessionData = import('./src/virtuals/auth/types.js').UserSessionData;
	/**
	 * Represents a user session which includes user information and session details.
	 *
	 * @property {UserTable} user - The user data.
	 * @property {SessionTable} session - The session data.
	 */
	export type UserSession = import('./src/virtuals/auth/types.js').UserSession;
	/**
	 * Represents the result of validating a session token.
	 *
	 * This type can either be a valid `UserSession` or an object indicating an invalid session with both `session` and `user` properties set to `null`.
	 */
	export type SessionValidationResult = import('./src/virtuals/auth/types.js').SessionValidationResult;
	/**
	 * Represents an individual refillable token bucket.
	 *
	 * @interface RefillBucket
	 * @property {number} count - The current token count in the bucket.
	 * @property {number} refillAt - The time at which the bucket was last refilled.
	 */
	export type RefillBucket = import('./src/virtuals/auth/types.js').RefillBucket;
	/**
	 * Represents a bucket with an expiration mechanism.
	 *
	 * @interface ExpiringBucket
	 * @property {number} count - The current token count in the bucket.
	 * @property {number} createdAt - The timestamp when the bucket was created.
	 */
	export type ExpiringBucket = import('./src/virtuals/auth/types.js').ExpiringBucket;
	/**
	 * Interface representing a throttling counter.
	 *
	 * @interface ThrottlingCounter
	 * @property {number} timeout - The duration (in milliseconds) for which the throttling is applied.
	 * @property {number} updatedAt - The timestamp (in milliseconds since epoch) when the throttling counter was last updated.
	 */
	export type ThrottlingCounter = import('./src/virtuals/auth/types.js').ThrottlingCounter;
}

declare module 'virtual:studiocms/plugins/renderers' {}

declare module 'studiocms:template-editor/script' {}

declare module 'studiocms:renderer' {
	export const StudioCMSRenderer: typeof import('./frontend/components/Renderer.astro').default;
}

declare module 'virtual:studiocms/sitemaps' {
	export const sitemaps: string[];
}

declare module 'studiocms:plugins/imageService' {
	export const imageServiceKeys: {
		identifier: string;
		safe: string;
	}[];
}

declare module 'studiocms-dashboard:web-vitals' {
	export const getWebVitals: typeof import('./src/plugins/analytics/assets/webVital.ts').getWebVitals;
}

declare module 'studiocms:plugins/auth/providers' {
	export type OAuthButtons = {
		enabled: boolean;
		safeName: string;
		label: string;
		image: string;
	}[];

	/**
	 * An array of objects representing OAuth provider buttons.
	 *
	 * Each object in the array contains:
	 * - `enabled`: Indicates if the OAuth button is active.
	 * - `safeName`: A safe, unique identifier for the OAuth provider.
	 * - `label`: The display label for the OAuth button.
	 * - `image`: The URL or path to the provider's logo image.
	 */
	export const oAuthButtons: OAuthButtons;

	export type OAuthProviders = {
		safeName: string;
		enabled: boolean;
		initSession: import('astro').APIRoute | null;
		initCallback: import('astro').APIRoute | null;
	}[];

	/**
	 * An array of OAuth provider configurations.
	 *
	 * Each object in the array represents a single OAuth provider and contains:
	 * - `safeName`: A string representing a safe, unique identifier for the provider.
	 * - `enabled`: A boolean indicating whether the provider is enabled.
	 * - `initSession`: An Astro API route handler for initiating the OAuth session.
	 * - `initCallback`: An Astro API route handler for handling the OAuth callback.
	 */
	export const oAuthProviders: OAuthProviders;
}

declare module 'virtual:studiocms/db-studio/connection' {
	/**
	 * Creates a database connection from the provided configuration.
	 *
	 * @param configFile - The path to the database configuration file.
	 * @param config - The database configuration object.
	 *
	 * @returns The desired database connection for the configured dialect
	 */
	export const createConnectionFromConfig: typeof import('./src/toolbar/db-viewer/studio/connection.ts').createConnectionFromConfig;
}

interface StudioCMSSecurityLocals {
	userSessionData: import('./src/virtuals/auth/types.ts').UserSessionData;
	emailVerificationEnabled: boolean;
	userPermissionLevel: {
		isVisitor: boolean;
		isEditor: boolean;
		isAdmin: boolean;
		isOwner: boolean;
	};
}

interface StudioCMSPluginLocals {
	editorCSRFToken: string;
}

interface StudioCMSLocals {
	SCMSGenerator: string;
	SCMSUiGenerator: string;
	siteConfig: import('@withstudiocms/sdk/types').DynamicConfigEntry<
		import('@withstudiocms/sdk/types').StudioCMSSiteConfig
	>;
	routeMap: typeof import('./src/virtuals/lib/routeMap.ts').StudioCMSRoutes;
	defaultLang: import('./src/virtuals/i18n/config.ts').UiTranslationKey;
	latestVersion: {
		version: string;
		lastCacheUpdate: Date;
	};
	security?: StudioCMSSecurityLocals;
	plugins?: StudioCMSPluginLocals;
}

declare namespace App {
	interface Locals {
		StudioCMS: StudioCMSLocals;
	}
}

import type { AstroConfigHook } from './astro-config';
import type { AuthHook } from './auth';
import type { DashboardHook } from './dashboard';
import type { FrontendHook } from './frontend';
import type { ImageServiceHook } from './image-service';
import type { RenderingHook } from './rendering';
import type { SitemapHook } from './sitemap';
import type { StorageManagerHook } from './storage-manager';

export * from './astro-config';
export * from './auth';
export * from './dashboard';
export * from './frontend';
export * from './image-service';
export * from './rendering';
export * from './sitemap';
export * from './storage-manager';

/**
 * Core plugin hooks.
 */
export interface StudioCMSPluginHooks {
	'studiocms:astro-config'?: AstroConfigHook;
	'studiocms:auth'?: AuthHook;
	'studiocms:dashboard'?: DashboardHook;
	'studiocms:frontend'?: FrontendHook;
	'studiocms:rendering'?: RenderingHook;
	'studiocms:image-service'?: ImageServiceHook;
	'studiocms:sitemap'?: SitemapHook;
}

/**
 * Storage manager plugin hooks.
 */
export interface StudioCMSStorageManagerPluginHooks extends StudioCMSPluginHooks {
	'studiocms:storage-manager'?: StorageManagerHook;
}

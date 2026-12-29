/**
 * Constants for configuration entries.
 */
export const SiteConfigId: string = 'SCMS_SITE_CONFIG_1';

/**
 * Version of the site configuration.
 */
export const SiteConfigVersion = '1.0.0';

/**
 * Constants for mailer configuration entries.
 */
export const MailerConfigId: string = 'SCMS_MAILER_CONFIG_1';

/**
 * Version of the mailer configuration.
 */
export const MailerConfigVersion = '1.0.0';

/**
 * Constants for notification settings configuration entries.
 */
export const NotificationSettingsId: string = 'SCMS_NOTIFICATION_SETTINGS_1';

/**
 * Version of the notification settings configuration.
 */
export const NotificationSettingsVersion = '1.0.0';

/**
 * Constants for template configuration entries.
 */
export const TemplateConfigId: string = 'SCMS_EMAIL_TEMPLATES_1';

/**
 * Version of the template configuration.
 */
export const TemplateConfigVersion = '1.0.0';

/**
 * Cache tags used throughout the SDK.
 */
export const cacheTags = {
	dynamicConfig: ['dynamic-config'],
	npmPackage: ['npm-package'],
	plugins: ['plugins'],
	folder: ['folder'],
	folderTree: ['folder-tree'],
	folderList: ['folder-list'],
	pages: ['pages'],
	pageFolderTree: ['page-folder-tree'],
	middleware: ['middleware'],
	taxonomy: ['taxonomy'],
	tags: ['tags'],
	categories: ['categories'],
};

/**
 * Functions to generate cache keys for various SDK operations.
 */
export const cacheKeyGetters = {
	dynamicConfig: (id: string) => `dynamic-config:${id}`,
	npmPackage: (name: string, version: string) => `npm-package:${name.replace('/', '-')}:${version}`,
	plugins: (name: string) => `plugins:${name}`,
	folder: (folderId: string) => `folder:${folderId}`,
	folderTree: () => 'folder-tree',
	folderList: () => 'folder-list',
	page: (pageId: string) => `page:${pageId}`,
	pageFolderTree: () => 'page-folder-tree',
	middleware: () => 'middleware',
	tags: () => 'tags',
	categories: () => 'categories',
	categoryById: (categoryId: number) => `category:${categoryId}`,
	categoryBySlug: (slug: string) => `category-slug:${slug}`,
	tagById: (tagId: number) => `tag:${tagId}`,
	tagBySlug: (slug: string) => `tag-slug:${slug}`,
};

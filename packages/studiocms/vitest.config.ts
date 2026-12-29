import { fileURLToPath } from 'node:url';
import { convertToSafeString, rendererComponentFilter } from '@withstudiocms/internal_helpers';
import { addVirtualImports } from '@withstudiocms/internal_helpers/astro-integration';
import createPathResolver from '@withstudiocms/internal_helpers/pathResolver';
import type { AstroIntegration } from 'astro';
import { getViteConfig } from 'astro/config';
import { Schema } from 'effect';
import { defineProject, mergeConfig } from 'vitest/config';
import { configShared } from '../../vitest.shared.js';
import { type StudioCMSOptions, StudioCMSOptionsSchema } from './src/schemas/config/index.js';
import { TestStudioCmsUiInstance } from './src/test-ui-instance.js';
import {
	availableTranslationFileKeys,
	availableTranslations,
	currentFlags,
} from './src/virtuals/i18n/v-files.js';
import { buildVirtualConfig } from './src/virtuals/utils';

const { resolve, resolveModuleSpecifier } = createPathResolver(import.meta.url);
const packageRoot = fileURLToPath(new URL('.', import.meta.url));

const CMSConfig: StudioCMSOptions = {
	dbStartPage: false,
};

const testConfig = Schema.decodeSync(StudioCMSOptionsSchema)(CMSConfig);

const pluginRenderers: {
	pageType: string;
	safePageType: string;
	content: string;
}[] = [
	{
		pageType: 'mock/render',
		safePageType: convertToSafeString('mock/render'),
		content: rendererComponentFilter(
			resolve('./test/fixtures/renderer.astro'),
			convertToSafeString('mock/render')
		),
	},
];

const testIntegration: AstroIntegration = {
	name: 'test-integration',
	hooks: {
		'astro:config:setup': (params) => {
			addVirtualImports(params, {
				name: 'test-integration',
				imports: {
					'studiocms:version': `export default '0.0.0-test';`,
					'studiocms:i18n/config': `export default ${JSON.stringify({ ...testConfig.locale.i18n })}`,
					'studiocms:i18n': `export * from ${resolveModuleSpecifier('./src/virtuals/i18n/server.ts')};`,
					'studiocms:i18n/client': `export * from ${resolveModuleSpecifier('./src/virtuals/i18n/client.ts')};`,
					'studiocms:i18n/virtual': `
						export const availableTranslationFileKeys = ${JSON.stringify(availableTranslationFileKeys)};
						export const availableTranslations = ${JSON.stringify(availableTranslations)};
						export const currentFlags = ${JSON.stringify(currentFlags)};
					`,
					'studiocms:config': buildVirtualConfig(testConfig),
					'studiocms:plugins/imageService': `export const imageServiceKeys = ${JSON.stringify([])}`,
					'virtual:studiocms/plugins/renderers': `${pluginRenderers ? pluginRenderers.map(({ content }) => content).join('\n') : ''}`,
					'studiocms:plugins/renderers': `export const pluginRenderers = ${JSON.stringify(pluginRenderers.map(({ pageType, safePageType }) => ({ pageType, safePageType })) || [])};`,
					'studiocms:plugins/post-processors': 'export const renderPostProcessors = [];',
					'studiocms:component-registry/runtime':
						// Test-only identity renderer: mirrors API shape but skips sanitization on purpose.
						'export const createRenderer = (result, sanitize, preRenderer) => (content) => content;',
					'studiocms:auth/scripts/three': `export const hello = 'world';`,
					'studiocms:auth/utils/validImages': `export * from ${resolveModuleSpecifier('./src/virtuals/auth/validImages/index.ts')};`,
					'studiocms:lib': `export * from ${resolveModuleSpecifier('./src/virtuals/lib/routeMap.ts')};`,
					'studiocms:plugins/auth/providers': `export const oAuthButtons = ${JSON.stringify([
						{
							enabled: true,
							safeName: 'github',
							label: 'GitHub',
							image: 'github.png',
						},
						{
							enabled: false,
							safeName: 'discord',
							label: 'Discord',
							image: 'discord.png',
						},
					])};`,
					'virtual:studiocms/sitemaps': `export const sitemaps = ['./sitemap-blog.xml', './sitemap-shop.xml'];`,
					'studiocms:components': `export { default as Generator } from ${resolveModuleSpecifier('./test/fixtures/Generator.astro')};`,
					'studiocms:plugins/augments':
						'export const renderAugments = []; export const renderPostProcessorAugments = [];',
				},
			});
		},
	},
};

export default defineProject(
	getViteConfig(
		mergeConfig(configShared, {
			root: packageRoot,
			test: {
				name: 'studiocms',
				include: ['test/**/*.test.ts'],
			},
		}),
		{
			image: {
				remotePatterns: [
					{
						protocol: 'https',
					},
					{
						protocol: 'http',
					},
				],
			},
			integrations: [testIntegration, TestStudioCmsUiInstance()],
		}
	)
);

import { fileURLToPath } from 'node:url';
import { addVirtualImports } from '@withstudiocms/internal_helpers/astro-integration';
import type { AstroIntegration } from 'astro';
import { getViteConfig } from 'astro/config';
import { defineProject, mergeConfig } from 'vitest/config';
import { configShared } from '../../../vitest.shared.js';
import { internalMarkDocIntegration } from './src/index.js';

const packageRoot = fileURLToPath(new URL('.', import.meta.url));

const testIntegration: AstroIntegration = {
	name: 'test-integration',
	hooks: {
		'astro:config:setup': (params) => {
			addVirtualImports(params, {
				name: 'test-integration',
				imports: {
					'studiocms:component-registry/runtime':
						// Test-only identity renderer: mirrors API shape but skips sanitization on purpose.
						'export const createRenderer = (result, sanitize, preRenderer) => (content) => content;',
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
				name: '@studiocms/markdoc',
				include: ['test/**/*.test.ts'],
			},
			define: {
				'import.meta.env.PROD': false,
			},
		}),
		{
			integrations: [testIntegration, internalMarkDocIntegration('@studiocms/markdoc')],
		}
	)
);

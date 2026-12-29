import { fileURLToPath } from 'node:url';
import { defineProject, mergeConfig } from 'vitest/config';
import { configShared } from '../../../vitest.shared.js';

const packageRoot = fileURLToPath(new URL('.', import.meta.url));

export default mergeConfig(
	configShared,
	defineProject({
		root: packageRoot,
		test: {
			name: '@withstudiocms/component-registry',
			include: ['test/**/*.test.ts'],
		},
	})
);

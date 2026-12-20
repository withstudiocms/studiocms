import { fileURLToPath } from 'node:url';
import { defineProject, mergeConfig } from 'vitest/config';
import { configShared } from '../../../vitest.shared.js';

const packageRoot = fileURLToPath(new URL('.', import.meta.url));

export default mergeConfig(
	configShared,
	defineProject({
		root: packageRoot,
		test: {
			name: '@withstudiocms/config-utils',
			include: ['test/**/*.test.ts'],
			exclude: ['test/fixtures/**', 'test/test-utils.ts'],
		},
	})
);

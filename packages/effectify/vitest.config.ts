import { fileURLToPath } from 'node:url';
import { defineProject, mergeConfig } from 'vitest/config';
import { configShared } from '../../vitest.shared.js';

const packageRoot = fileURLToPath(new URL('.', import.meta.url));

export default mergeConfig(
	configShared,
	defineProject({
		root: packageRoot,
		test: {
			name: 'effectify',
			include: ['test/**/*.test.ts'],
		},
	})
);

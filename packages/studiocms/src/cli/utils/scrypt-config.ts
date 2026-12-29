import { styleText } from 'node:util';
import { makePasswordModConfig } from '@withstudiocms/auth-kit/config';
import type { ScryptConfigOptions } from '@withstudiocms/auth-kit/utils/scrypt';

/**
 * Retrieves the Scrypt configuration options based on the CMS encryption key.
 * If the CMS_ENCRYPTION_KEY environment variable is not set, a fallback key is used.
 */
export function getScryptConfig(): ScryptConfigOptions {
	let { CMS_ENCRYPTION_KEY } = process.env;

	if (!CMS_ENCRYPTION_KEY) {
		console.warn(
			`${styleText(['yellow', 'bold'], 'Warning:')} ${styleText(
				'yellow',
				'CMS_ENCRYPTION_KEY is not set... '
			)}${styleText('gray', 'Some commands may be disabled.')}`
		);
		CMS_ENCRYPTION_KEY = '+URKVIiIM1kmG6g9Znb10g=='; // Fallback key for type safety, do not use in production
	}
	const { scrypt } = makePasswordModConfig({ CMS_ENCRYPTION_KEY });
	return scrypt;
}

import * as mod from 'virtual:studiocms/components/Editors';
import { prefixError } from '@withstudiocms/component-registry/errors';
import { convertToSafeString } from '@withstudiocms/internal_helpers/utils';
import { StudioCMSError } from '#errors';

export { convertToSafeString };

/**
 * Imports components by their keys from the 'studiocms:markdown-remark/user-components' module.
 *
 * @param keys - An array of strings representing the keys of the components to import.
 * @returns A promise that resolves to an object containing the imported components.
 * @throws {MarkdownRemarkError} If any component fails to import, an error is thrown with a prefixed message.
 */
export async function importEditorKeys(keys: string[]) {
	// biome-ignore lint/suspicious/noExplicitAny: This is a valid use case for explicit any.
	const predefinedComponents: Record<string, any> = {};

	for (const key of keys) {
		try {
			predefinedComponents[convertToSafeString(key)] =
				mod[convertToSafeString(key) as keyof typeof mod];
		} catch (e) {
			if (e instanceof Error) {
				const newErr = prefixError(
					e,
					`Failed to import component "${key}" from Virtual Module "virtual:studiocms/components/Editors"`
				);
				console.error(newErr);
				throw new StudioCMSError({
					message: newErr.message,
					cause: newErr.stack,
				}).toAstroError();
			}
			const newErr = prefixError(
				new Error('Unknown error'),
				`Failed to import component "${key}" from Virtual Module "virtual:studiocms/components/Editors"`
			);
			console.error(newErr);
			throw new StudioCMSError({
				message: newErr.message,
				cause: newErr.stack,
			}).toAstroError();
		}
	}

	return predefinedComponents;
}

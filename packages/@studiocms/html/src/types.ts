import { Schema } from 'effect';
import { SanitizeOptionsSchema } from 'studiocms/schemas';

/**
 * Schema definition for HTML configuration in StudioCMS.
 */
export const HTMLSchema = Schema.Struct({
	sanitize: SanitizeOptionsSchema,
}).annotate({
	description: 'The configuration for HTML content in StudioCMS.',
	title: 'HTML Configuration',
	identifier: 'HTMLSchemaBase',
});

/**
 * Type definition for the HTML configuration options in StudioCMS.
 */
export type HTMLSchemaOptions = typeof HTMLSchema.Encoded;

/**
 * Type definition for the HTML configuration structure in StudioCMS.
 */
export type HTMLSchemaConfig = typeof HTMLSchema.Type;

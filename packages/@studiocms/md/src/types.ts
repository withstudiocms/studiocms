import { Effect, Schema } from 'effect';
import { SanitizeOptionsSchema } from 'studiocms/schemas';

/**
 * A boolean schema that only accepts the value false. This schema is used to validate options that should only allow false as a valid value, such as disabling certain features or styles in Markdown configurations.
 */
const FalseOnlyBoolean = Schema.declare((input: unknown): input is false => input === false, {
	title: 'FalseOnlyBoolean',
	description: 'A boolean schema that only accepts the value false.',
	identifier: 'FalseOnlyBoolean',
	jsonSchema: {
		type: 'boolean',
		enum: [false],
	},
});

/**
 * Schema for StudioCMS specific Markdown options, including callouts, auto-linking of headings, and Discord subtext.
 */
export const StudioCMSMarkdownOptionsSchema = Schema.Struct({
	sanitize: SanitizeOptionsSchema,
	callouts: Schema.Union([FalseOnlyBoolean, Schema.Literals(['github', 'obsidian', 'vitepress'])])
		.annotate({
			description:
				'Callouts style for Markdown content, can be set to "github", "obsidian", "vitepress", or false.',
		})
		.pipe(
			Schema.withDecodingDefault(Effect.succeed('obsidian')),
			Schema.withConstructorDefault(Effect.succeed('obsidian' as const))
		),
	autoLinkHeadings: Schema.Boolean.pipe(
		Schema.withDecodingDefault(Effect.succeed(true)),
		Schema.withConstructorDefault(Effect.succeed(true))
	).annotate({
		description: 'Optionally enables automatic linking of headings, defaults to true.',
	}),
	discordSubtext: Schema.Boolean.pipe(
		Schema.withDecodingDefault(Effect.succeed(true)),
		Schema.withConstructorDefault(Effect.succeed(true))
	).annotate({
		description: 'Optionally enables Discord subtext, defaults to true.',
	}),
}).annotate({
	description:
		'Schema for Markdown options specific to the StudioCMS flavor, including callouts, auto-linking of headings, and Discord subtext.',
	title: 'StudioCMSMarkdownOptionsSchema',
	identifier: 'StudioCMSMarkdownOptionsSchema',
});

/**
 * Union schema for Markdown options, allowing for either Astro or StudioCMS specific configurations. This schema is used to validate the options provided for Markdown support in StudioCMS.
 */
export const MarkdownOptionsSchema = StudioCMSMarkdownOptionsSchema.annotate({
	title: 'MarkdownOptionsSchema',
	identifier: 'MarkdownOptionsSchema',
	description:
		'Union schema for Markdown options, allowing for either Astro or StudioCMS specific configurations. This schema is used to validate the options provided for Markdown support in StudioCMS.',
});

/**
 * Type representing the options for configuring Markdown support in StudioCMS when using the Astro flavor. This type is derived from the `AstroMarkdownOptionsSchema` and includes properties specific to the Astro configuration of Markdown support.
 */
export type StudioCMSMarkdownOptions = typeof StudioCMSMarkdownOptionsSchema.Encoded;

/**
 * Type representing the options for configuring Markdown support in StudioCMS. This type is derived from the `MarkdownOptionsSchema` and can represent either Astro or StudioCMS specific configurations.
 */
export type MarkdownSchemaOptions = typeof MarkdownOptionsSchema.Encoded;

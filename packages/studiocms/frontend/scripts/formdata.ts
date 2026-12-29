import { Effect, Schema, SchemaGetter, SchemaIssue } from 'effect';
import { OptionalWithDefaults } from '#schemas/custom';

/** Schema that accepts browser FormData values. */
export const FormDataSchema = Schema.declare(
	(input: unknown): input is FormData => input instanceof FormData,
	{
		title: 'FormData',
		description: 'Schema for validating FormData instances',
		identifier: 'FormData',
	}
);

/** Converts FormData to a string record, rejecting file-valued entries. */
export const ObjectFromFormData = FormDataSchema.pipe(
	Schema.decodeTo(Schema.Record(Schema.String, Schema.String), {
		decode: SchemaGetter.transformEffect((input) =>
			Effect.gen(function* () {
				const record: Record<string, string> = {};
				for (const [key, value] of input.entries()) {
					if (typeof value !== 'string') {
						return yield* Effect.fail(
							new SchemaIssue.InvalidValue(
								{ message: 'FormData keys and values must be strings' },
								input
							)
						);
					}
					record[key] = value;
				}
				return record;
			})
		),
		encode: SchemaGetter.transform((input) => {
			const formData = new FormData();
			for (const [key, value] of Object.entries(input)) {
				formData.append(key, value);
			}
			return formData;
		}),
	})
);

/** Validates URL-friendly page slugs. */
export const SlugSchema = Schema.String.check(
	Schema.makeFilter((input) =>
		/^[a-z0-9]+(?:[-/][a-z0-9]+)*$/.test(input)
			? undefined
			: 'Slug must be lowercase and can only contain letters, numbers, hyphens, and slashes (no leading/trailing hyphens or slashes)'
	)
);

/** Converts the form value "null" to a null parent-folder value. */
export const ParentFolderSchema = Schema.Union([Schema.String, Schema.Null]).pipe(
	Schema.decodeTo(Schema.Union([Schema.String, Schema.Null]), {
		decode: SchemaGetter.transform((input) => (input === 'null' ? null : input)),
		encode: SchemaGetter.passthrough(),
	})
);

/** Accepts a single value or a JSON-encoded array and normalizes it to an array. */
export const StringOrStringArrayToStringArraySchema = Schema.Union([
	Schema.String,
	Schema.Array(Schema.String),
]).pipe(
	Schema.decodeTo(Schema.Array(Schema.String), {
		decode: SchemaGetter.transform((input) => {
			if (typeof input !== 'string') return input;

			const isStringifiedArray = /^\s*\[\s*("[^"]*"\s*,\s*)*("[^"]*"\s*)?\]\s*$/.test(input);
			if (isStringifiedArray) {
				try {
					const parsed: unknown = JSON.parse(input);
					if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
						return parsed;
					}
				} catch {}
			}
			return [input];
		}),
		encode: SchemaGetter.transform<string | readonly string[], readonly string[]>((input) => input),
	})
);

/** Converts the string "true" or "false" to a boolean value. */
const BooleanFromStringSchema = Schema.Literals(['true', 'false']).pipe(
	Schema.decodeTo(Schema.Boolean, {
		decode: SchemaGetter.transform((input) => input === 'true'),
		encode: SchemaGetter.transform((input) => (input ? 'true' : 'false')),
	})
);

/** Fields for creating a page. */
const CreatePageDataFields = {
	title: Schema.String,
	slug: SlugSchema,
	description: Schema.optional(Schema.String),
	package: Schema.String,
	showOnNav: Schema.optional(BooleanFromStringSchema),
	heroImage: Schema.optional(Schema.String),
	parentFolder: OptionalWithDefaults(ParentFolderSchema, null),
	draft: Schema.optional(BooleanFromStringSchema),
	showAuthor: Schema.optional(BooleanFromStringSchema),
	showContributors: Schema.optional(BooleanFromStringSchema),
	categories: OptionalWithDefaults(StringOrStringArrayToStringArraySchema, []),
	tags: OptionalWithDefaults(StringOrStringArrayToStringArraySchema, []),
	augments: Schema.optional(Schema.Array(Schema.String)),
};

/** Form keys for creating a page. */
const CreatePageDataFormKeys = {
	title: 'page-title',
	slug: 'page-slug',
	description: 'page-description',
	package: 'page-type',
	showOnNav: 'show-in-nav',
	heroImage: 'page-hero-image',
	parentFolder: 'parent-folder',
	draft: 'draft',
	showAuthor: 'show-author',
	showContributors: 'show-contributors',
	categories: 'categories',
	tags: 'tags',
	augments: 'augments',
} as const;

/** Schema for creating a page from form data object. */
export const CreatePageDataFromFormDataObjectSchema = Schema.Struct(CreatePageDataFields).pipe(
	Schema.encodeKeys(CreatePageDataFormKeys)
);

/** Schema for editing a page from form data object. */
export const EditPageDataFromFormDataObjectSchema = Schema.Struct({
	...CreatePageDataFields,
	id: Schema.String,
	content: Schema.String,
	contentId: Schema.String,
	pluginFields: Schema.Record(Schema.String, Schema.NullOr(Schema.String)),
}).pipe(
	Schema.encodeKeys({
		...CreatePageDataFormKeys,
		id: 'page-id',
		content: 'page-content',
		contentId: 'page-content-id',
	})
);

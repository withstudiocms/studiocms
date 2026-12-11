import * as allure from 'allure-js-commons';
import { Schema } from 'effect';
import { SchemaError } from 'effect/Schema';
import { describe, expect, test } from 'vitest';
import {
	createHead,
	FunctionSchema,
	type HeadConfig,
	HeadConfigSchema,
	type HeadUserConfig,
	hasTag,
	mergeHead,
	SyncFunctionSchema,
	sortHead,
} from '../src/schemas';
import { parentSuiteName, sharedTags } from './test-utils.js';

const localSuiteName = 'Custom Schema Tests';

describe(parentSuiteName, () => {
	[
		{
			name: 'should validate and decode a function with correct input and output types',
			argsSchema: Schema.Struct({
				username: Schema.String,
				password: Schema.String,
			}),
			returnSchema: Schema.Boolean,
			rawFunction: async (data: { username: string; password: string }) =>
				data.username === 'admin' && data.password === '123',
			data: { username: 'admin', password: '123' },
			validate: async (result: any) => {
				expect(result).toBe(true);
			},
		},
		{
			name: 'should fail when decoding a non-function value',
			argsSchema: Schema.Struct({ value: Schema.String }),
			returnSchema: Schema.String,
			rawFunction: 'not a function' as any,
			data: null,
			validate: async (error: any) => {
				expect(error).toBeInstanceOf(SchemaError);
			},
		},
		{
			name: 'should validate function arguments at runtime',
			argsSchema: Schema.Struct({ count: Schema.Number }),
			returnSchema: Schema.Number,
			rawFunction: async (data: { count: number }) => data.count * 2,
			data: { count: 5 },
			validate: async (result: any) => {
				expect(result).toBe(10);
			},
		},
		{
			name: 'should validate function return values',
			argsSchema: Schema.Struct({ value: Schema.String }),
			returnSchema: Schema.Number,
			rawFunction: async (_data: { value: string }) => 42,
			data: { value: 'test' },
			validate: async (result: any) => {
				expect(result).toBe(42);
			},
		},
	].forEach(({ name, argsSchema, returnSchema, rawFunction, data, validate }) => {
		test(`FunctionSchema decode: ${name}`, async () => {
			await allure.parentSuite(parentSuiteName);
			await allure.suite(localSuiteName);
			await allure.subSuite('FunctionSchema');
			await allure.tags(...sharedTags);

			await allure.step('Create FunctionSchema', async () => {
				const functionSchema = FunctionSchema(argsSchema as any, returnSchema as any);
				await allure.step('Decode raw function', async () => {
					try {
						const decoded = Schema.decodeSync(functionSchema)(rawFunction);
						const result = await decoded(data);
						await validate(result);
					} catch (error) {
						await validate(error);
					}
				});
			});
		});
	});

	[
		{
			name: 'should encode a typed function back to raw form',
			argsSchema: Schema.Struct({
				name: Schema.String,
				age: Schema.Number,
			}),
			returnSchema: Schema.String,
			typedFunction: async (data: { name: string; age: number }) =>
				`${data.name} is ${data.age} years old`,
			data: { name: 'Alice', age: 30 },
			validate: async (result: any) => {
				expect(result).toBe('Alice is 30 years old');
			},
		},
		{
			name: 'should fail when encoding a non-function value',
			argsSchema: Schema.Struct({ value: Schema.String }),
			returnSchema: Schema.String,
			typedFunction: null as any,
			data: null,
			validate: async (error: any) => {
				expect(error).toBeInstanceOf(SchemaError);
			},
		},
	].forEach(({ name, argsSchema, returnSchema, typedFunction, data, validate }) => {
		test(`FunctionSchema encode: ${name}`, async () => {
			await allure.parentSuite(parentSuiteName);
			await allure.suite(localSuiteName);
			await allure.subSuite('FunctionSchema');
			await allure.tags(...sharedTags);

			await allure.step('Create FunctionSchema', async () => {
				const functionSchema = FunctionSchema(argsSchema as any, returnSchema as any);
				await allure.step('Encode typed function', async () => {
					try {
						const encoded = Schema.encodeSync(functionSchema)(typedFunction);
						const result = await encoded(data);
						await validate(result);
					} catch (error) {
						await validate(error);
					}
				});
			});
		});
	});

	test('Function schemas - encode and decode transformed arguments and returns', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('FunctionSchema');
		await allure.tags(...sharedTags);

		const asyncSchema = FunctionSchema(Schema.NumberFromString, Schema.NumberFromString);
		const rawAsync = async (value: string) => String(Number(value) + 1);
		const decodedAsync = Schema.decodeSync(asyncSchema)(rawAsync);
		expect(await decodedAsync(41)).toBe(42);
		expect(Schema.toFormatter(asyncSchema)(decodedAsync)).toBe('[AsyncFunction: anonymous]');

		const typedAsync = async (value: number) => value + 2;
		const encodedAsync = Schema.encodeSync(asyncSchema)(typedAsync);
		expect(await encodedAsync('40')).toBe('42');

		const syncSchema = SyncFunctionSchema(Schema.NumberFromString, Schema.NumberFromString);
		const rawSync = (value: string) => String(Number(value) + 1);
		const decodedSync = Schema.decodeSync(syncSchema)(rawSync);
		expect(decodedSync(41)).toBe(42);
		expect(Schema.toFormatter(syncSchema)(decodedSync)).toBe('[Function: anonymous]');

		const typedSync = (value: number) => value + 2;
		const encodedSync = Schema.encodeSync(syncSchema)(typedSync);
		expect(encodedSync('40')).toBe('42');
	});

	[
		{
			name: 'should handle nested object schemas',
			argsSchema: Schema.Struct({
				user: Schema.Struct({
					id: Schema.Number,
					profile: Schema.Struct({
						name: Schema.String,
					}),
				}),
			}),
			returnSchema: Schema.String,
			rawFunction: async (data: any) => data.user.profile.name,
			data: {
				user: { id: 1, profile: { name: 'Bob' } },
			},
			validate: async (result: any) => {
				expect(result).toBe('Bob');
			},
		},
		{
			name: 'should handle array schemas',
			argsSchema: Schema.Struct({
				items: Schema.Array(Schema.Number),
			}),
			returnSchema: Schema.Number,
			rawFunction: async (data: { readonly items: readonly number[] }) =>
				data.items.reduce((sum, n) => sum + n, 0),
			data: { items: [1, 2, 3, 4, 5] },
			validate: async (result: any) => {
				expect(result).toBe(15);
			},
		},
		{
			name: 'should handle optional fields',
			argsSchema: Schema.Struct({
				required: Schema.String,
				optional: Schema.optional(Schema.Number),
			}),
			returnSchema: Schema.String,
			rawFunction: async (data: { required: string; optional?: number }) =>
				`${data.required}: ${data.optional ?? 'none'}`,
			data: { required: 'test', optional: 42 },
			validate: async (result: any) => {
				expect(result).toBe('test: 42');
			},
		},
		{
			name: 'should handle optional fields when optional is missing',
			argsSchema: Schema.Struct({
				required: Schema.String,
				optional: Schema.optional(Schema.Number),
			}),
			returnSchema: Schema.String,
			rawFunction: async (data: { required: string; optional?: number }) =>
				`${data.required}: ${data.optional ?? 'none'}`,
			data: { required: 'test' },
			validate: async (result: any) => {
				expect(result).toBe('test: none');
			},
		},
	].forEach(({ name, argsSchema, returnSchema, rawFunction, data, validate }) => {
		test(`FunctionSchema complex schemas: ${name}`, async () => {
			await allure.parentSuite(parentSuiteName);
			await allure.suite(localSuiteName);
			await allure.subSuite('FunctionSchema');
			await allure.tags(...sharedTags);

			await allure.step('Create FunctionSchema', async () => {
				const functionSchema = FunctionSchema(argsSchema as any, returnSchema as any);
				await allure.step('Decode raw function with complex schema', async () => {
					try {
						const decoded = Schema.decodeSync(functionSchema)(rawFunction as any);
						const result = await decoded(data);
						await validate(result);
					} catch (error) {
						await validate(error);
					}
				});
			});
		});
	});

	[
		{
			name: 'should validate and decode a synchronous function with correct input and output types',
			argsSchema: Schema.Struct({
				username: Schema.String,
				password: Schema.String,
			}),
			returnSchema: Schema.Boolean,
			rawFunction: (data: { username: string; password: string }) =>
				data.username === 'admin' && data.password === '123',
			data: { username: 'admin', password: '123' },
			validate: async (result: any) => {
				expect(result).toBe(true);
			},
		},
		{
			name: 'should fail when decoding a non-function value with SyncFunctionSchema',
			argsSchema: Schema.Struct({ value: Schema.String }),
			returnSchema: Schema.String,
			rawFunction: 'not a function' as any,
			data: null,
			validate: async (error: any) => {
				expect(error).toBeInstanceOf(Error);
			},
		},
		{
			name: 'should validate function arguments at runtime with SyncFunctionSchema',
			argsSchema: Schema.Struct({ count: Schema.Number }),
			returnSchema: Schema.Number,
			rawFunction: (data: { count: number }) => data.count * 2,
			data: { count: 5 },
			validate: async (result: any) => {
				expect(result).toBe(10);
			},
		},
		{
			name: 'should validate function return values with SyncFunctionSchema',
			argsSchema: Schema.Struct({ value: Schema.String }),
			returnSchema: Schema.Number,
			rawFunction: (_data: { value: string }) => 42,
			data: { value: 'test' },
			validate: async (result: any) => {
				expect(result).toBe(42);
			},
		},
		{
			name: 'should handle nested object schemas with SyncFunctionSchema',
			argsSchema: Schema.Struct({
				user: Schema.Struct({
					id: Schema.Number,
					profile: Schema.Struct({
						name: Schema.String,
					}),
				}),
			}),
			returnSchema: Schema.String,
			rawFunction: (data: any) => data.user.profile.name,
			data: {
				user: { id: 1, profile: { name: 'Bob' } },
			},
			validate: async (result: any) => {
				expect(result).toBe('Bob');
			},
		},
	].forEach(({ name, argsSchema, returnSchema, rawFunction, data, validate }) => {
		test(`SyncFunctionSchema decode: ${name}`, async () => {
			await allure.parentSuite(parentSuiteName);
			await allure.suite(localSuiteName);
			await allure.subSuite('SyncFunctionSchema');
			await allure.tags(...sharedTags);

			await allure.step('Create SyncFunctionSchema', async () => {
				const functionSchema = SyncFunctionSchema(argsSchema as any, returnSchema as any);
				await allure.step('Decode raw function', async () => {
					try {
						const decoded = Schema.decodeSync(functionSchema)(rawFunction);
						const result = await decoded(data);
						await validate(result);
					} catch (error) {
						await validate(error);
					}
				});
			});
		});
	});
	// HeadConfigSchema tests
	[
		{
			name: 'HeadConfigSchema - Validates correct config',
			tests: [
				{
					input: [
						{ tag: 'title', attrs: {}, content: 'My Title' },
						{ tag: 'meta', attrs: { name: 'description', content: 'desc' }, content: '' },
					],
					expect: {
						length: 2,
						firstTag: 'title',
						firstContent: 'My Title',
						secondTag: 'meta',
					},
				},
			],
		},
		{
			name: 'HeadConfigSchema - Applies defaults',
			tests: [
				{
					input: undefined,
					expect: {
						length: 0,
						firstTag: undefined,
						firstContent: undefined,
						secondTag: undefined,
					},
				},
				{
					input: [{ tag: 'title', attrs: {} }],
					expect: {
						length: 1,
						firstTag: 'title',
						firstContent: '',
						secondTag: undefined,
					},
				},
			],
		},
	].forEach(({ name, tests }) => {
		tests.forEach(({ input, expect: exp }) => {
			test(name, async () => {
				await allure.parentSuite(parentSuiteName);
				await allure.suite(localSuiteName);
				await allure.subSuite(name);
				await allure.tags(...sharedTags);

				await allure.parameter('input', JSON.stringify(input));
				await allure.parameter('expected', JSON.stringify(exp));

				const schema = Schema.decodeUnknownSync(HeadConfigSchema);

				await allure.step('Parsing input with HeadConfigSchema', async (ctx) => {
					const parsed = schema({ head: input }).head;
					await ctx.parameter('parsed', JSON.stringify(parsed));

					await ctx.parameter('parsed length', String(parsed.length));
					expect(parsed.length).toBe(exp.length);
					if (exp.firstTag) {
						await ctx.parameter('first tag', exp.firstTag);
						expect(parsed[0].tag).toBe(exp.firstTag);
					}
					if (exp.secondTag) {
						await ctx.parameter('second tag', exp.secondTag);
						expect(parsed[1].tag).toBe(exp.secondTag);
					}
					if (exp.firstContent !== undefined) {
						await ctx.parameter('first content', exp.firstContent);
						expect(parsed[0].content).toBe(exp.firstContent);
					}
				});
			});
		});
	});

	// createHead tests
	test('HeadConfigSchema - createHead merges and sorts head configs', async () => {
		const defaults: HeadUserConfig = [
			{ tag: 'meta', attrs: { charset: true }, content: '' },
			{ tag: 'title', attrs: {}, content: 'Default Title' },
			{ tag: 'meta', attrs: { name: 'description', content: 'desc1' }, content: '' },
		];
		const override: HeadConfig = [
			{ tag: 'title', attrs: {}, content: 'Override Title' },
			{ tag: 'meta', attrs: { name: 'description', content: 'desc2' }, content: '' },
			{ tag: 'meta', attrs: { name: 'viewport', content: 'width=device-width' }, content: '' },
		];

		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('HeadConfigSchema - createHead merges and sorts head configs');
		await allure.tags(...sharedTags);

		await allure.parameter('defaults', JSON.stringify(defaults));
		await allure.parameter('override', JSON.stringify(override));

		const result = createHead(defaults, override);

		await allure.step('Resulting head config', async (ctx) => {
			await ctx.parameter('result', JSON.stringify(result));
		});

		await allure.step(
			'Should have only one title and one description meta (from override)',
			async (ctx) => {
				const actualTitles = result.some(
					(t) => t.tag === 'title' && t.content === 'Override Title'
				);
				await ctx.parameter('has override title', String(actualTitles));
				expect(actualTitles).toBe(true);

				const actualDescriptions = result.some(
					(t) => t.tag === 'meta' && t.attrs.name === 'description' && t.attrs.content === 'desc2'
				);
				await ctx.parameter('has override description', String(actualDescriptions));
				expect(actualDescriptions).toBe(true);
			}
		);

		await allure.step('Should retain charset meta from defaults', async (ctx) => {
			const idxViewport = result.findIndex((t) => t.attrs.name === 'viewport');
			const idxCharset = result.findIndex((t) => t.attrs.charset === true);
			const idxTitle = result.findIndex((t) => t.tag === 'title');

			await ctx.parameter('idxCharset', String(idxCharset));
			await ctx.parameter('idxViewport', String(idxViewport));
			await ctx.parameter('idxTitle', String(idxTitle));

			await ctx.parameter('charset before title', String(idxCharset < idxTitle));
			await ctx.parameter('viewport before title', String(idxViewport < idxTitle));

			expect(idxViewport).toBeLessThan(idxTitle);
			expect(idxCharset).toBeLessThan(idxTitle);
		});
	});

	// hasTag tests
	test('HeadConfigSchema - hasTag detects existing title and meta', async () => {
		const head: HeadConfig = [
			{ tag: 'title', attrs: {}, content: 'A' },
			{ tag: 'meta', attrs: { name: 'description', content: 'desc' }, content: '' },
		];

		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('HeadConfigSchema - hasTag detects existing title and meta');
		await allure.tags(...sharedTags);

		await allure.parameter('head', JSON.stringify(head));

		await allure.step('Checking for existing tags', async (ctx) => {
			const hasTitle = hasTag(head, { tag: 'title', attrs: {}, content: 'A' });
			await ctx.parameter('has title', String(hasTitle));
			expect(hasTitle).toBe(true);

			const hasDescription = hasTag(head, {
				tag: 'meta',
				attrs: { name: 'description', content: 'desc' },
				content: '',
			});
			await ctx.parameter('has description meta', String(hasDescription));
			expect(hasDescription).toBe(true);

			const hasKeywords = hasTag(head, {
				tag: 'meta',
				attrs: { name: 'keywords', content: 'k' },
				content: '',
			});
			await ctx.parameter('has keywords meta', String(hasKeywords));
			expect(hasKeywords).toBe(false);
		});
	});

	// mergeHead tests
	test('HeadConfigSchema - mergeHead overwrites by new head', async () => {
		const oldHead: HeadConfig = [
			{ tag: 'title', attrs: {}, content: 'Old' },
			{ tag: 'meta', attrs: { name: 'description', content: 'desc1' }, content: '' },
		];
		const newHead: HeadConfig = [
			{ tag: 'title', attrs: {}, content: 'New' },
			{ tag: 'meta', attrs: { name: 'description', content: 'desc2' }, content: '' },
		];

		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('HeadConfigSchema - mergeHead overwrites by new head');
		await allure.tags(...sharedTags);

		await allure.parameter('oldHead', JSON.stringify(oldHead));
		await allure.parameter('newHead', JSON.stringify(newHead));

		const merged = mergeHead(oldHead, newHead);

		await allure.step('Merged head config', async (ctx) => {
			await ctx.parameter('merged', JSON.stringify(merged));
		});

		await allure.step('Should have new title and description, old removed', async (ctx) => {
			const hasNewTitle = merged.some((t) => t.tag === 'title' && t.content === 'New');
			await ctx.parameter('has new title', String(hasNewTitle));
			expect(hasNewTitle).toBe(true);

			const hasNewDesc = merged.some(
				(t) => t.tag === 'meta' && t.attrs.name === 'description' && t.attrs.content === 'desc2'
			);
			await ctx.parameter('has new description', String(hasNewDesc));
			expect(hasNewDesc).toBe(true);

			const hasOldTitle = merged.some((t) => t.tag === 'title' && t.content === 'Old');
			await ctx.parameter('has old title', String(hasOldTitle));
			expect(hasOldTitle).toBe(false);

			const hasOldDesc = merged.some(
				(t) => t.tag === 'meta' && t.attrs.name === 'description' && t.attrs.content === 'desc1'
			);
			await ctx.parameter('has old description', String(hasOldDesc));
			expect(hasOldDesc).toBe(false);
		});
	});

	// sortHead tests
	test('HeadConfigSchema - sortHead puts important tags first', async () => {
		const head: HeadConfig = [
			{ tag: 'meta', attrs: { name: 'description', content: 'desc' }, content: '' },
			{ tag: 'title', attrs: {}, content: 'Title' },
			{ tag: 'meta', attrs: { charset: true }, content: '' },
			{ tag: 'link', attrs: { rel: 'shortcut icon', href: '/favicon.ico' }, content: '' },
			{ tag: 'meta', attrs: { name: 'viewport', content: 'width=device-width' }, content: '' },
		];

		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('HeadConfigSchema - sortHead puts important tags first');
		await allure.tags(...sharedTags);

		await allure.parameter('head', JSON.stringify(head));

		const sorted = sortHead([...head] as HeadConfig);

		await allure.step('Sorted head config', async (ctx) => {
			await ctx.parameter('sorted', JSON.stringify(sorted));
		});

		await allure.step('Should have important tags in correct order', async (ctx) => {
			const idxCharset = sorted.findIndex((t) => t.attrs.charset === true);
			const idxViewport = sorted.findIndex((t) => t.attrs.name === 'viewport');
			const idxTitle = sorted.findIndex((t) => t.tag === 'title');
			const idxFavicon = sorted.findIndex((t) => t.tag === 'link');
			const idxDesc = sorted.findIndex((t) => t.attrs.name === 'description');

			await ctx.parameter('idxCharset', String(idxCharset));
			await ctx.parameter('idxViewport', String(idxViewport));
			await ctx.parameter('idxTitle', String(idxTitle));
			await ctx.parameter('idxFavicon', String(idxFavicon));
			await ctx.parameter('idxDesc', String(idxDesc));

			await ctx.parameter('charset before title', String(idxCharset < idxTitle));
			await ctx.parameter('viewport before title', String(idxViewport < idxTitle));
			await ctx.parameter('title before favicon', String(idxTitle < idxFavicon));
			await ctx.parameter('favicon before description', String(idxFavicon < idxDesc));

			expect(idxCharset).toBeLessThan(idxTitle);
			expect(idxViewport).toBeLessThan(idxTitle);
			expect(idxTitle).toBeLessThan(idxFavicon);
			expect(idxFavicon).toBeLessThan(idxDesc);
		});
	});
});

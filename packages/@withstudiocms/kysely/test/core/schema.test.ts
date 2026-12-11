import { Schema } from 'effect';
import { describe, expect, expectTypeOf } from 'vitest';
import {
	ColumnType,
	ColumnTypesId,
	Generated,
	GeneratedAlways,
	OptionalColumnType,
	Table,
} from '../../src/core/schema';
import { allureTester, parentSuiteName, sharedTags } from '../test-utils';

const localSuiteName = 'Schema Definitions';

describe(parentSuiteName, () => {
	const test = allureTester({
		suiteParentName: parentSuiteName,
		suiteName: localSuiteName,
	});

	test('ColumnTypesId symbol', async ({ setupAllure, step }) => {
		await setupAllure({
			subSuiteName: 'ColumnTypesId Symbol',
			tags: [...sharedTags, 'schema:ColumnTypesId'],
		});

		await step('should be a unique symbol', async (ctx) => {
			await ctx.parameter('symbolDescription', ColumnTypesId.toString());
			const anotherSymbol = Symbol.for('@withstudiocms/kysely/ColumnTypesId');
			expect(ColumnTypesId).toBe(anotherSymbol);
		});
	});

	[
		{
			select: Schema.String,
			insert: Schema.Number,
			update: Schema.Boolean,
		},
		{
			select: Schema.Number,
			insert: Schema.Number,
			update: Schema.Number,
		},
		{
			select: Schema.Boolean,
			insert: Schema.String,
			update: Schema.String,
		},
	].forEach(({ select, insert, update }) => {
		test(`ColumnType with Select: ${select}, Insert: ${insert}, Update: ${update}`, async ({
			setupAllure,
			step,
		}) => {
			await setupAllure({
				subSuiteName: 'ColumnType Variants',
				tags: [
					...sharedTags,
					`schema:ColumnType:Select:${select.toString()}:Insert:${insert.toString()}:Update:${update.toString()}`,
				],
			});

			await step(
				`should create ColumnType with Select: ${select}, Insert: ${insert}, Update: ${update}`,
				async () => {
					const testColumn = ColumnType(select, insert, update);

					expect(testColumn.Select).toBe(select);
					expect(testColumn.Insert).toBe(insert);
					expect(testColumn.Update).toBe(update);
				}
			);
		});
	});

	test('Generated columns are marked correctly', async ({ setupAllure, step }) => {
		await setupAllure({
			subSuiteName: 'Generated Columns',
			tags: [...sharedTags, 'schema:generatedColumns'],
		});

		await step('should mark schema types as generated', async () => {
			const generatedColumn = Generated(Schema.String);

			expect(generatedColumn.Select).toBe(Schema.String);
			// Insert should be UndefinedOr wrapper around the schema
			expect(Schema.isSchema(generatedColumn.Insert)).toBe(true);
			expect(generatedColumn.Update).toBe(Schema.String);
		});
	});

	test('GeneratedAlways columns are marked correctly', async ({ setupAllure, step }) => {
		await setupAllure({
			subSuiteName: 'GeneratedAlways Columns',
			tags: [...sharedTags, 'schema:generatedAlwaysColumns'],
		});

		await step('should mark schema types as generated always', async () => {
			const generatedAlwaysColumn = GeneratedAlways(Schema.Number);

			expect(generatedAlwaysColumn.Select).toBe(Schema.Number);
			expect(generatedAlwaysColumn.Insert).toBe(Schema.Never);
			expect(generatedAlwaysColumn.Update).toBe(Schema.Never);
		});
	});

	test('table codecs expose encoded column values', async ({ setupAllure, step }) => {
		await setupAllure({
			subSuiteName: 'Encoded Column Types',
			tags: [...sharedTags, 'schema:encodedColumnTypes'],
		});

		await step('preserves encoded values for select, insert and update', async () => {
			const column = ColumnType(Schema.DateFromString, Schema.Number, Schema.Boolean);
			const optional = OptionalColumnType(Schema.DateFromString, Schema.Number, Schema.Boolean);
			const generated = Generated(Schema.DateFromString);
			const generatedAlways = GeneratedAlways(Schema.DateFromString);
			const table = Table({
				id: Schema.String,
				label: Schema.optional(Schema.String),
				column,
				optional,
				generated,
				generatedAlways,
			});

			expectTypeOf<(typeof column)['Encoded']['__select__']>().toEqualTypeOf<string>();
			expectTypeOf<(typeof optional)['Encoded']['__insert__']>().toEqualTypeOf<
				number | undefined
			>();
			expectTypeOf<(typeof generated)['Encoded']['__insert__']>().toEqualTypeOf<
				string | undefined
			>();
			expectTypeOf<(typeof generatedAlways)['Encoded']['__update__']>().toEqualTypeOf<never>();
			expectTypeOf<(typeof table.Select)['Encoded']['id']>().toEqualTypeOf<string>();
			expectTypeOf<(typeof table.Select)['Encoded']['label']>().toEqualTypeOf<string | undefined>();
			expectTypeOf<(typeof table.Select)['Encoded']['column']>().toEqualTypeOf<string>();
			expectTypeOf<(typeof table.Insert)['Encoded']['optional']>().toEqualTypeOf<
				number | undefined
			>();
			expectTypeOf<(typeof table.Update)['Encoded']['optional']>().toEqualTypeOf<
				boolean | undefined
			>();

			const row: (typeof table.Select)['Encoded'] = {
				id: 'user-1',
				column: '2024-01-01T00:00:00.000Z',
				optional: '2024-01-01T00:00:00.000Z',
				generated: '2024-01-01T00:00:00.000Z',
				generatedAlways: '2024-01-01T00:00:00.000Z',
			};
			const decoded = Schema.decodeUnknownSync(table.Select)(row);
			expect(decoded.id).toBe('user-1');
			expect(decoded.column).toEqual(new Date(row.column));
		});
	});
});

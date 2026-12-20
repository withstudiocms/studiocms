import { z } from 'zod';
import { zodToEffect } from '../src/zod';

console.log('Zod Scratch Pad, Should log Effect schemas from zod schema inputs...\n');

[
	{
		schema: z.object({}),
	},
	{
		schema: z.object({
			abc: z.string(),
			def: z.optional(z.number()),
			ghi: z.array(z.boolean()),
		}),
	},
	{
		schema: z.union([
			z.object({
				type: z.literal('user'),
				data: z.tuple([
					z.string(),
					z.object({
						id: z.int().optional(),
						tags: z.array(z.string()),
					}),
				]),
			}),
			z.intersection(
				z.object({
					type: z.literal('admin'),
					permissions: z.record(z.string(), z.array(z.string())),
				}),
				z.object({
					createdAt: z.string(),
				})
			),
		]),
	},
].forEach(({ schema }, index) => {
	console.log(`Schema #${index}:`);
	console.log(zodToEffect.writeable(schema));
	console.log('');
});

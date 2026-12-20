import { Effect } from 'effect';
import { Merge, merge, mergeInto } from '../src/merge.js';

console.log('Merge Scratch Pad, demonstrating direct, custom, in-place, and service merges...\n');

const direct = await Effect.runPromise(
	merge((combine) =>
		combine(
			{
				app: { name: 'StudioCMS', enabled: false },
				features: ['content'],
			},
			{
				app: { enabled: true },
				features: ['effects'],
			}
		)
	)
);
//    ^ direct: MergeRecords<{ readonly app: { readonly name: "StudioCMS"; readonly enabled: false; }; readonly features: readonly ["content"]; }, { readonly app: { readonly enabled: true; }; readonly features: readonly ["effects"]; }, never>

const uniqueFeatures = await Effect.runPromise(
	merge(
		(combine) => combine({ features: ['content', 'effects'] }, { features: ['effects', 'i18n'] }),
		{ mergeArrays: (arrays) => [...new Set(arrays.flat())] }
	)
);
//    ^ uniqueFeatures: MergeRecords<{ readonly features: readonly ["content", "effects"]; }, { readonly features: readonly ["effects", "i18n"]; }, never>

const target = { settings: { theme: 'light', density: 'compact' } };

await Effect.runPromise(mergeInto(target, [{ settings: { theme: 'dark' } }, { enabled: true }]));

const fromService = await Effect.runPromise(
	Effect.gen(function* () {
		const service = yield* Merge;
		return yield* service.merge((combine) =>
			combine({ nested: { count: 1 } }, { nested: { count: 2, enabled: true } })
		);
	}).pipe(Effect.provide(Merge.Make()))
);
//    ^ fromService: MergeRecords<{ readonly nested: { readonly count: 1; }; }, { readonly nested: { readonly count: 2; readonly enabled: true; }; }, never>

console.log('Direct merge:', direct);
console.log('Custom array merge:', uniqueFeatures);
console.log('mergeInto target:', target);
console.log('Service merge:', fromService);

import { Effect } from 'effect';
import { Deepmerge, deepmerge } from '../src/deepmerge';

console.log('Deepmerge Scratch Pad, Should log simple and service merge results...\n');

const direct = await Effect.runPromise(
	deepmerge((merge) =>
		merge({ name: 'StudioCMS', features: ['content'] }, { features: ['effects'], enabled: true })
	)
);

const fromService = await Effect.runPromise(
	Effect.gen(function* () {
		const service = yield* Deepmerge;
		return yield* service.merge((merge) =>
			merge({ nested: { count: 1 } }, { nested: { count: 2, enabled: true } })
		);
	}).pipe(Effect.provide(Deepmerge.Make()))
);

console.log(direct);
console.log(fromService);

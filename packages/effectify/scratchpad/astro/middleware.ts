import type { APIContext, MiddlewareNext } from 'astro';
import { Effect } from 'effect';
import {
	buildMiddlewareSequence,
	defineMiddleware,
	defineMiddlewareRouter,
} from '../../src/astro/middleware';

console.log('Astro Middleware Scratch Pad\n');

const makeContext = (pathname: string) =>
	({
		url: new URL(`http://localhost${pathname}`),
		request: new Request(`http://localhost${pathname}`),
	}) as APIContext;

const directMiddleware = defineMiddleware((_context, next) =>
	Effect.gen(function* () {
		console.log('Direct middleware ran');
		return yield* Effect.promise(() => next());
	})
);

const directResult = await directMiddleware(
	makeContext('/direct'),
	async () => new Response('Direct response', { status: 200 })
);
console.log('Direct status:', directResult instanceof Response ? directResult.status : 'void');

const calls: string[] = [];
const router = defineMiddlewareRouter([
	{
		includePaths: '/api/*',
		priority: 20,
		handler: (context, next) =>
			Effect.gen(function* () {
				calls.push('second');
				console.log('Matched second:', context.url.pathname);
				return yield* Effect.promise(() => next());
			}),
	},
	{
		includePaths: '/api/*',
		priority: 10,
		handler: (context, next) =>
			Effect.gen(function* () {
				calls.push('first');
				console.log('Matched first:', context.url.pathname);
				return yield* Effect.promise(() => next());
			}),
	},
	{
		includePaths: '/api/private/*',
		excludePaths: '/api/private/blocked/*',
		priority: 5,
		handler: (_context, next) =>
			Effect.gen(function* () {
				calls.push('private-only');
				return yield* Effect.promise(() => next());
			}),
	},
]);

const next: MiddlewareNext = async () => new Response('Router response', { status: 200 });
const routerResult = await router(makeContext('/api/users'), next);
console.log('Router status:', routerResult instanceof Response ? routerResult.status : 'void');
console.log('Router order:', calls.join(' -> '));

calls.length = 0;
const fallbackResult = await buildMiddlewareSequence(makeContext('/admin'), next, [
	{ includePaths: '/api/*', handler: () => Effect.succeed(new Response('Not matched')) },
]);
console.log(
	'Fallback status:',
	fallbackResult instanceof Response ? fallbackResult.status : 'void'
);
console.log('Fallback calls:', calls.length);

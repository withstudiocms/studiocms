import type { APIContext, MiddlewareNext } from 'astro';
import { Effect, Schema } from 'effect';
import { defineDataMiddleware, setDataContext } from '../../src/astro/data-middleware';

console.log('Astro Data Middleware Scratch Pad\n');

const responseHeadersSchema = Schema.Struct({
	'x-user-id': Schema.String,
	'x-request-status': Schema.String,
});

const middleware = defineDataMiddleware(responseHeadersSchema, (context, data) =>
	Effect.sync(() => {
		console.log('Validated APIContext:', context.url.pathname);
		console.log('Validated headers:', data);
		return new Response('Data middleware succeeded', { status: 200 });
	})
);

const context = {
	url: new URL('http://localhost/api/profile'),
	request: new Request('http://localhost/api/profile'),
} as APIContext;

const successNext = (async () => {
	const response = new Response('Next response', { status: 200 });
	setDataContext({ response }, { key: 'x-user-id', value: 'user-123' });
	setDataContext({ response }, { key: 'x-request-status', value: 'ready' });
	return response;
}) as MiddlewareNext;

const successResult = await Effect.runPromise(middleware(context, successNext));
console.log('Success status:', successResult.status);
console.log('Next response preserved:', successResult.status === 200);

const invalidNext = (async () =>
	new Response('Missing required headers', { status: 200 })) as MiddlewareNext;

try {
	await Effect.runPromise(middleware(context, invalidNext));
} catch (error) {
	console.log('Invalid headers error:', (error as Error).message);
}

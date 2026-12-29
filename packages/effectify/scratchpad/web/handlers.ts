import { webHandlerToEffectHttpHandler } from '../../src/web/handlers';

// Example of converting a standard web handler to an Effect API and then to an Astro API route handler
const mockWebHandler = async (request: Request) => {
	console.log('Received request:', request);
	return new Response('Hello from mock web handler!', { status: 200 });
};

// Convert the mock web handler to an Effect API handler
const _EffectHttpHandler = webHandlerToEffectHttpHandler(mockWebHandler);
//  ^ const _EffectHttpHandler: Effect<HttpServerResponse, WebHandlerError, HttpServerRequest>

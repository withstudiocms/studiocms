import {
	AllResponse,
	createHtmlResponse,
	createJsonResponse,
	createRedirectResponse,
	createTextResponse,
	OptionsResponse,
} from '../../src/astro/response-helpers';

console.log('Astro Response Helpers Scratch Pad\n');

const allowedOrigins = ['https://example.com'];

const options = OptionsResponse({
	allowedMethods: ['GET', 'POST', 'OPTIONS'],
	allowedOrigins,
	headers: { 'X-Scratch': 'options' },
});
console.log('OPTIONS:', options.status, options.statusText, options.headers.get('Allow'));

const methodNotAllowed = AllResponse({
	allowedOrigins,
	headers: { 'X-Scratch': 'all' },
});
console.log('ALL:', methodNotAllowed.status, methodNotAllowed.statusText);

const json = createJsonResponse(
	{ message: 'Hello from JSON' },
	{
		status: 201,
		statusText: 'Created',
		allowedOrigins,
		headers: { 'X-Scratch': 'json' },
	}
);
console.log('JSON:', json.status, json.statusText, await json.json());

const text = createTextResponse('Hello from text', {
	status: 202,
	statusText: 'Accepted',
	allowedOrigins,
	headers: { 'X-Scratch': 'text' },
});
console.log('TEXT:', text.status, await text.text());

const html = createHtmlResponse('<h1>Hello from HTML</h1>', {
	allowedOrigins,
	headers: { 'X-Scratch': 'html' },
});
console.log('HTML:', html.status, html.headers.get('Content-Type'));

const redirect = createRedirectResponse('/dashboard', {
	allowedOrigins,
	headers: { 'X-Scratch': 'redirect' },
});
console.log('REDIRECT:', redirect.status, redirect.headers.get('Location'));

import { HttpRouter } from 'effect/http';
import { layer, makeHtmlComponent } from '../../src/web/scalar';

console.log('Scalar Scratch Pad\n');

const inlineHtml = makeHtmlComponent({
	sources: [
		{
			title: 'Inline API',
			default: true,
			content: '{"openapi":"3.1.0","info":{"title":"Scratch API","version":"1.0.0"}}',
		},
		{
			title: 'Remote API',
			url: 'https://example.com/openapi.json',
		},
	],
	scalar: {
		theme: 'moon',
		layout: 'modern',
		showSidebar: true,
		darkMode: true,
	},
});

console.log('Inline component contains app:', inlineHtml.includes('<div id="app"></div>'));
console.log('Inline component contains Scalar:', inlineHtml.includes('Scalar.createApiReference'));

const starlightHtml = makeHtmlComponent({
	sources: [{ title: 'Starlight API', content: '{"openapi":"3.1.0"}' }],
	starlight: true,
});
console.log('Starlight wrapper:', starlightHtml.startsWith('<div class="not-content">'));

const app = HttpRouter.toWebHandler(
	layer({
		title: '<StudioCMS API Docs>',
		description: 'API reference & examples',
		path: '/reference',
		customHeader: {
			title: {
				link: '/',
				text: 'StudioCMS',
				img: '/logo.svg',
			},
			nav: [{ link: 'https://studiocms.dev', text: 'StudioCMS' }],
		},
		scalar: { theme: 'deepSpace', defaultOpenAllTags: true },
		sources: [{ title: 'Live API', content: '{"openapi":"3.1.0"}' }],
	})
);

try {
	const response = await app.handler(new Request('http://localhost/reference'));
	const html = await response.text();

	console.log('Router status:', response.status);
	console.log('Router content type:', response.headers.get('content-type'));
	console.log('Router contains escaped title:', html.includes('&lt;StudioCMS API Docs&gt;'));
	console.log('Router contains custom header:', html.includes('StudioCMS'));
} finally {
	await app.dispose();
}

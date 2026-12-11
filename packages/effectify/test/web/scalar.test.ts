import * as allure from 'allure-js-commons';
import { HttpRouter } from 'effect/http';
import { describe, expect, test } from 'vitest';
import { makeHtmlComponent, layer as scalarLayer } from '../../src/web/scalar.js';
import { parentSuiteName, sharedTags } from '../test-utils.js';

const localSuiteName = 'Scalar Documentation Tests';
const sources = [
	{
		title: 'Inline API',
		content: '{"openapi":"3.1.0"}',
	},
	{
		title: 'Remote API',
		url: 'https://example.com/openapi.json',
	},
];

describe(parentSuiteName, () => {
	test('makeHtmlComponent - serializes sources and Scalar options', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('makeHtmlComponent');
		await allure.tags(...sharedTags);

		const html = makeHtmlComponent({ sources, scalar: { theme: 'moon', showSidebar: false } });

		expect(html).toContain("Scalar.createApiReference('#app'");
		expect(html).toContain('"title":"Inline API"');
		expect(html).toContain('"content":"{\\"openapi\\":\\"3.1.0\\"}"');
		expect(html).toContain('"url":"https://example.com/openapi.json"');
		expect(html).toContain('"theme":"moon"');
		expect(html).toContain('"showSidebar":false');
	});

	test('makeHtmlComponent - wraps the app for Starlight', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('makeHtmlComponent');
		await allure.tags(...sharedTags);

		const html = makeHtmlComponent({ sources: [sources[0]], starlight: true });

		expect(html).toMatch(/^<div class="not-content">/);
		expect(html).toContain('<div id="app"></div>');
		expect(html).toMatch(/<\/div>$/);
	});

	test('layer - serves Scalar HTML with escaped document metadata', async () => {
		await allure.parentSuite(parentSuiteName);
		await allure.suite(localSuiteName);
		await allure.subSuite('layer');
		await allure.tags(...sharedTags);

		const app = HttpRouter.toWebHandler(
			scalarLayer({
				title: '<API Docs>',
				description: 'Docs & reference',
				path: '/reference',
				sources: [sources[0]],
			})
		);

		try {
			const response = await app.handler(new Request('http://localhost/reference'));
			const html = await response.text();

			expect(response.status).toBe(200);
			expect(response.headers.get('content-type')).toContain('text/html');
			expect(html).toContain('<title>&lt;API Docs&gt;</title>');
			expect(html).toContain('<meta name="description" content="Docs &amp; reference"/>');
			expect(html).toContain('Scalar.createApiReference');
		} finally {
			await app.dispose();
		}
	});
});

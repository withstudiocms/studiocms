/** biome-ignore-all lint/suspicious/noExplicitAny: allowed in tests */
import { describe, expect, vi } from 'vitest';
import { GET, template } from '../../../src/integrations/dynamic-sitemap/sitemap-index.xml';
import { allureTester } from '../../fixtures/allureTester';
import { parentSuiteName, sharedTags } from '../../test-utils';

const { mockSitemaps } = vi.hoisted(() => ({ mockSitemaps: [] as string[] }));

vi.mock('virtual:studiocms/sitemaps', () => ({ sitemaps: mockSitemaps }));

const localSuiteName = 'Dynamic Sitemap - sitemap-index.xml';

describe(parentSuiteName, () => {
	const test = allureTester({
		suiteName: localSuiteName,
		suiteParentName: parentSuiteName,
	});

	test('sitemap-index.xml template generates valid XML', async ({ setupAllure, step }) => {
		const tags = [...sharedTags, 'integration:dynamicSitemap', 'dynamicSitemap:sitemapIndex'];

		const entries = [
			{ location: 'https://example.com/sitemap1.xml' },
			{ location: 'https://example.com/sitemap2.xml' },
		];

		await setupAllure({
			subSuiteName: 'template tests',
			tags: [...tags],
			parameters: {
				entries: JSON.stringify(entries),
			},
		});

		const result = template(entries);

		await step('Validate XML structure', () => {
			expect(result).toContain('<?xml version="1.0" encoding="UTF-8"?>');
			expect(result).toContain(
				'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
			);
			expect(result).toContain('<sitemap><loc>https://example.com/sitemap1.xml</loc></sitemap>');
			expect(result).toContain('<sitemap><loc>https://example.com/sitemap2.xml</loc></sitemap>');
			expect(result.trim().endsWith('</sitemapindex>')).toBe(true);
		});
	});

	test('sitemap-index.xml template generates correct XML for a single entry', async ({
		setupAllure,
		step,
	}) => {
		const tags = [...sharedTags, 'integration:dynamicSitemap', 'dynamicSitemap:sitemapIndex'];

		const entries = [{ location: 'https://example.com/sitemap1.xml' }];

		await setupAllure({
			subSuiteName: 'template tests',
			tags: [...tags],
			parameters: {
				entries: JSON.stringify(entries),
			},
		});

		const result = template(entries);

		await step('Validate XML structure for single entry', () => {
			expect(result).toContain('<?xml version="1.0" encoding="UTF-8"?>');
			expect(result).toContain(
				'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
			);
			expect(result).toContain('<sitemap><loc>https://example.com/sitemap1.xml</loc></sitemap>');
			expect(result.match(/<sitemap>/g)?.length).toBe(1);
			expect(result.trim().endsWith('</sitemapindex>')).toBe(true);
		});
	});

	test('sitemap-index.xml template generates correct XML for empty entries', async ({
		setupAllure,
		step,
	}) => {
		const tags = [...sharedTags, 'integration:dynamicSitemap', 'dynamicSitemap:sitemapIndex'];

		const entries: { location: string }[] = [];

		await setupAllure({
			subSuiteName: 'template tests',
			tags: [...tags],
			parameters: {
				entries: JSON.stringify(entries),
			},
		});

		const result = template(entries);

		await step('Validate XML structure for empty entries', () => {
			expect(result).toContain('<?xml version="1.0" encoding="UTF-8"?>');
			expect(result).toContain(
				'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
			);
			expect(result).not.toContain('<sitemap><loc>');
			expect(result.trim().endsWith('</sitemapindex>')).toBe(true);
		});
	});

	test('sitemap-index.xml GET returns correct XML response with dynamic URLs', async ({
		setupAllure,
	}) => {
		const tags = [...sharedTags, 'integration:dynamicSitemap', 'dynamicSitemap:sitemapIndex'];

		await setupAllure({
			subSuiteName: 'GET tests',
			tags: [...tags],
		});

		mockSitemaps.splice(0, mockSitemaps.length, '/sitemap1.xml', '/sitemap2.xml');

		const mockContext = {
			url: 'https://example.com/base/',
		} as any;

		const response = await GET(mockContext);
		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('application/xml');
		const text = await response.text();
		expect(text).toContain(`<?xml version="1.0" encoding="UTF-8"?>`);
		expect(text).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
	});

	test('sitemap-index.xml GET returns empty sitemapindex if no sitemaps', async ({
		setupAllure,
	}) => {
		const tags = [...sharedTags, 'integration:dynamicSitemap', 'dynamicSitemap:sitemapIndex'];

		await setupAllure({
			subSuiteName: 'GET tests',
			tags: [...tags],
		});

		mockSitemaps.length = 0;

		const mockContext = {
			url: 'https://example.com/base/',
		} as any;

		const response = await GET(mockContext);
		const text = await response.text();
		expect(text).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
		expect(text).not.toContain('<sitemap><loc>');
	});
});

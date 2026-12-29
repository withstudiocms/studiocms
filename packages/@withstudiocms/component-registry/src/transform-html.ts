import { type Transformer, transform } from 'ultrahtml';
import type { SanitizeOptions } from 'ultrahtml/transformers/sanitize';
import sanitize from 'ultrahtml/transformers/sanitize';
import swap from 'ultrahtml/transformers/swap';
import type { ComponentType } from './types';
import { dedent } from './utils';

/**
 * List of 'on' HTML event attributes that should be dropped during sanitization.
 */
const onAttributes = [
	'click',
	'dblclick',
	'mouseup',
	'mousedown',
	'mouseenter',
	'mouseleave',
	'mouseover',
	'mouseout',
	'contextmenu',
	'keydown',
	'keyup',
	'load',
	'error',
	'scroll',
	'focus',
	'blur',
];

/**
 * Default sanitization options used when transforming HTML.
 */
export const defaultSanitizeOptions: SanitizeOptions = {
	dropElements: [
		'script',
		'iframe',
		'frame',
		'frameset',
		'object',
		'embed',
		'applet',
		'noscript',
		'noembed',
		'noframes',
	],
	dropAttributes: Object.fromEntries(onAttributes.map((attr) => [`on${attr}`, ['*']])),
	allowComponents: true,
	allowCustomElements: true,
};

/**
 * Transforms the provided HTML string by applying sanitization and component swapping.
 *
 * @param html - The HTML string to be transformed.
 * @param components - A record of components to be swapped within the HTML. The keys are component names and the values are the corresponding component implementations.
 * @param sanitizeOpts - Optional sanitization options to be applied to the HTML.
 * @returns A promise that resolves to the transformed HTML string.
 */
export async function transformHTML(
	html: string,
	components: ComponentType,
	sanitizeOpts: SanitizeOptions = {},
	transformers?: Transformer[]
): Promise<string> {
	const allTransformers = [
		// We enable allowComponents and allowCustomElements to ensure that custom components are not stripped out during sanitization.
		// This is important because the swap transformer relies on these elements being present to perform the component swapping.
		// Users can still control other aspects of sanitization via the sanitizeOpts parameter.
		sanitize({
			...defaultSanitizeOptions,
			...sanitizeOpts,
			allowComponents: true,
			allowCustomElements: true,
		}),
		swap(components),
		...(transformers ?? []),
	];
	return await transform(dedent(html), allTransformers);
}

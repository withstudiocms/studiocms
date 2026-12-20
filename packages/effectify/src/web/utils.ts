import { dual } from 'effect/Function';

/**
 * Appends a search parameter to a given URL.
 *
 * This function is curried and can be used in two ways:
 * - By providing the parameter name and value first, then the URL.
 * - By providing the URL, parameter name, and value together.
 *
 * @param url - The URL object to which the search parameter will be appended.
 * @param name - The name of the search parameter.
 * @param value - The value of the search parameter.
 * @returns The updated URL object with the new search parameter appended.
 */
export const appendSearchParamsToUrl = dual<
	(name: string, value: string) => (url: URL) => URL,
	(url: URL, name: string, value: string) => URL
>(3, (url, name, value) => {
	url.searchParams.append(name, value);
	return url;
});

/**
 * Converts a title string into a URL-friendly slug.
 *
 * @param title - The title to convert.
 * @returns The slugified version of the title.
 */
export const titleToSlug = (title: string): string =>
	title
		.toLowerCase()
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, '') // Remove special characters
		.replace(/\s+/g, '-') // Replace spaces with hyphens
		.replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
		.replace(/^-|-$/g, ''); // Remove leading/trailing hyphens '-')

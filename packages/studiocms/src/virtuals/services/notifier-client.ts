/**
 * The list of available notification options for the user.
 */
export const notificationOptions = [
	'account_updated',
	'page_updated',
	'page_deleted',
	'new_page',
	'folder_updated',
	'folder_deleted',
	'new_folder',
	'user_updated',
	'user_deleted',
	'new_user',
	'new_tag',
	'update_tag',
	'delete_tag',
	'new_category',
	'update_category',
	'delete_category',
] as const;

/**
 * The type representing the user's selected notification options.
 */
export type UserNotificationOptions = (typeof notificationOptions)[number];

/**
 * Retrieves the enabled notification checkboxes from the form data.
 *
 * @param formData - The form data containing the user's notification preferences.
 * @returns An array of enabled notification options.
 */
export function getEnabledNotificationCheckboxes(formData: FormData): UserNotificationOptions[] {
	const data = Object.fromEntries(formData.entries());
	return notificationOptions.filter((option) => data[option] === 'on');
}

/**
 * Formats the user's selected notification options as a comma-separated string.
 *
 * @param options - The array of selected notification options.
 * @returns A string representation of the selected notification options.
 */
export function formatNotificationOptions(options: UserNotificationOptions[]): string {
	return options.join(', ');
}

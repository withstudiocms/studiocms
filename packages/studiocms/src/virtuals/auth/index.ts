import { type AdminNotification, Notifications } from 'studiocms:notifier';
import { Effect } from 'effect';

export * from './verify-email';

/**
 * Sends an administrative notification of the specified type with the given message.
 *
 * This effect retrieves the default notification provider and uses it to send
 * an admin notification. The operation is performed within the Effect context.
 *
 * @param type - The type of admin notification to send.
 * @param message - The message content of the notification.
 * @yields The result of sending the admin notification.
 */
export const notifyAdmin = Effect.fn((type: AdminNotification, message: string) =>
	Notifications.pipe(Effect.flatMap((notifier) => notifier.sendAdminNotification(type, message)))
);

/**
 * The module type for the auth virtual, including the notifyAdmin function and VerifyEmail related exports.
 */
export type Mod = {
	/**
	 * Sends an administrative notification of the specified type with the given message.
	 *
	 * This effect retrieves the default notification provider and uses it to send
	 * an admin notification. The operation is performed within the Effect context.
	 *
	 * @param type - The type of admin notification to send.
	 * @param message - The message content of the notification.
	 * @yields The result of sending the admin notification.
	 */
	notifyAdmin: typeof notifyAdmin;

	/**
	 * Custom error class for handling email verification errors.
	 */
	VerifyEmailError: typeof import('./verify-email').VerifyEmailError;

	/**
	 * Interface defining the contract for the verify email service.
	 */
	VerifyEmailService: import('./verify-email').VerifyEmailService;

	/**
	 * VerifyEmail service class.
	 */
	VerifyEmail: typeof import('./verify-email').VerifyEmail;
};

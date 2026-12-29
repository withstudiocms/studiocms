import { site } from 'astro:config/server';
import { StudioCMSRoutes } from 'studiocms:lib';
import { Mailer } from 'studiocms:mailer';
import templateEngine from 'studiocms:template-engine';
import type { CombinedUserData, UserSessionData } from '@withstudiocms/auth-kit/types';
import type { DeleteResult } from '@withstudiocms/kysely/kysely';
import { StudioCMSSDK } from '@withstudiocms/sdk';
import type { StudioCMSSDKError } from '@withstudiocms/sdk/errors.js';
import type { tsEmailVerificationTokensSelect } from '@withstudiocms/sdk/types';
import { Context, Data, Effect, Layer } from 'effect';
import type { SMTPError } from 'effectify/smtp';
import { CMSNotificationSettingsId } from '../../consts';
import type { MailerErrorResponse, MailerSuccessResponse } from '../services/mailer';
import type { DBClientInitializationError, SDKInitializationError } from '../services/sdk';
import type { TemplateEngineError } from '../template-engine';

/**
 * Custom error class for handling email verification errors.
 */
export class VerifyEmailError extends Data.TaggedError('VerifyEmailError')<{
	message: string;
	cause?: unknown;
}> {}

/**
 * Interface defining the contract for the verify email service.
 */
export interface VerifyEmailService {
	/**
	 * Retrieves the notification settings from the database.
	 * If the settings are not found, it returns a default settings object.
	 *
	 * @returns The notification settings.
	 */
	isEmailVerificationEnabled: () => Effect.Effect<boolean | undefined, StudioCMSSDKError, never>;
	/**
	 * Retrieves an email verification request by its ID.
	 *
	 * @param id - The unique identifier of the email verification request.
	 * @returns A promise that resolves to the email verification request.
	 */
	getEmailVerificationRequest: (
		id: string
	) => Effect.Effect<tsEmailVerificationTokensSelect | undefined, StudioCMSSDKError, never>;
	/**
	 * Deletes an email verification request by its ID.
	 *
	 * @param id - The unique identifier of the email verification request to be deleted.
	 * @returns A promise that resolves when the email verification request is successfully deleted.
	 */
	deleteEmailVerificationRequest: (
		id: string
	) => Effect.Effect<DeleteResult, StudioCMSSDKError, never>;
	/**
	 * Creates an email verification request for a given user.
	 *
	 * This function first deletes any existing email verification requests for the user,
	 * and then creates a new email verification request using the studioCMS SDK.
	 *
	 * @param userId - The unique identifier of the user for whom the email verification request is being created.
	 * @returns A promise that resolves to the result of the email verification request creation.
	 */
	createEmailVerificationRequest: (
		userId: string
	) => Effect.Effect<tsEmailVerificationTokensSelect, StudioCMSSDKError, never>;
	/**
	 * Sends a verification email to the user with the given userId.
	 *
	 * @param userId - The ID of the user to send the verification email to.
	 * @param isOAuth - Optional. Indicates if the user is authenticated via OAuth. Defaults to false.
	 *
	 * @returns A promise that resolves to the response of the mail sending operation.
	 *
	 * @throws Will throw an error if the user is not found, if the verification token creation fails, or if the user does not have an email.
	 */
	sendVerificationEmail: (
		userId: string,
		isOAuth?: boolean
	) => Effect.Effect<
		MailerSuccessResponse | MailerErrorResponse | undefined,
		| StudioCMSSDKError
		| SMTPError
		| VerifyEmailError
		| TemplateEngineError
		| DBClientInitializationError
		| SDKInitializationError,
		never
	>;
	/**
	 * Checks if the user's email is verified based on various conditions.
	 *
	 * @param user - The user data which includes email verification status and permissions.
	 * @returns A promise that resolves to a boolean indicating whether the user's email is verified.
	 *
	 * The function performs the following checks:
	 * 1. If the user is undefined, returns false.
	 * 2. If the mailer is not enabled, returns true.
	 * 3. If email verification is not required in settings, returns true.
	 * 4. If OAuth bypass verification is enabled and the user has OAuth data, returns true.
	 * 5. Based on the user's rank:
	 *    - 'owner': Always returns true.
	 *    - 'admin': Returns the user's email verification status if admin verification is required, otherwise returns true.
	 *    - 'editor': Returns the user's email verification status if editor verification is required, otherwise returns true.
	 *    - Default: Returns the user's email verification status.
	 */
	isEmailVerified: (
		user: CombinedUserData | UserSessionData | null | undefined
	) => Effect.Effect<boolean, StudioCMSSDKError, never>;
}

/**
 * Factory function to create an instance of the verify email service.
 */
const makeVerifyEmailService = Effect.gen(function* () {
	const [MailService, sdk] = yield* Effect.all([Mailer, StudioCMSSDK]);

	/**
	 * @private
	 */
	const getMailerStatus = () => MailService.isEnabled;

	const getSettings = () =>
		Effect.gen(function* () {
			const { data: settings } = yield* sdk.notificationSettings.site.get();

			if (!settings) {
				return {
					id: CMSNotificationSettingsId,
					emailVerification: false,
					requireAdminVerification: false,
					requireEditorVerification: false,
					oAuthBypassVerification: false,
				};
			}

			return settings;
		});

	/**
	 * Checks if email verification is enabled in the StudioCMS configuration.
	 *
	 * This function retrieves the notification settings from the database and
	 * returns the value of the `emailVerification` property. If the settings
	 * are not available, it defaults to `false`.
	 *
	 */
	const isEmailVerificationEnabled = () =>
		Effect.gen(function* () {
			const mailer = yield* getMailerStatus();
			const settings = yield* getSettings();
			if (!mailer) return false;
			return settings.emailVerification;
		});

	const getEmailVerificationRequest = (id: string) => sdk.AUTH.verifyEmail.get(id);

	const deleteEmailVerificationRequest = (id: string) => sdk.AUTH.verifyEmail.delete(id);

	const createEmailVerificationRequest = (userId: string) =>
		Effect.gen(function* () {
			yield* deleteEmailVerificationRequest(userId);
			return yield* sdk.AUTH.verifyEmail.create(userId);
		});

	/**
	 * @private
	 */
	const generateUrl = (base: string, path: string, params?: Record<string, string>) =>
		Effect.try({
			try: () => {
				const url = new URL(path, base);
				for (const [key, value] of Object.entries(params || {})) {
					url.searchParams.append(key, value);
				}
				return url;
			},
			catch: (cause) => new VerifyEmailError({ message: `URL generation error: ${cause}` }),
		});

	const sendVerificationEmail = (userId: string, isOAuth = false) =>
		Effect.gen(function* () {
			const mailer = yield* getMailerStatus();
			const settings = yield* getSettings();

			const user = yield* sdk.GET.users.byId(userId);
			const siteConfig = yield* sdk.GET.siteConfig();

			if (!siteConfig) {
				return yield* new VerifyEmailError({ message: 'Site configuration not found' });
			}

			const { data: config } = siteConfig;

			if (!mailer || (isOAuth && settings.oAuthBypassVerification)) {
				return;
			}

			if (!user) {
				return yield* new VerifyEmailError({ message: 'User not found' });
			}

			const verificationToken = yield* createEmailVerificationRequest(userId);
			if (!verificationToken) {
				return yield* new VerifyEmailError({
					message: 'Failed to create verification token',
				});
			}

			const email = user.email;
			if (!email) {
				return yield* new VerifyEmailError({ message: 'User does not have an email' });
			}

			const verifyLink = yield* generateUrl(
				site as string,
				StudioCMSRoutes.endpointLinks.verifyEmail,
				{ token: verificationToken.id, userId }
			);

			const engine = yield* templateEngine;
			const { title: siteTitle, description, siteIcon } = config;
			const verifyEmailTemplate = yield* engine.render('verifyEmail', {
				site: { title: siteTitle, description, icon: siteIcon ?? undefined },
				data: { link: verifyLink.toString() },
			});

			const mailResponse = yield* MailService.sendMail({
				to: email,
				subject: `Email Verification | ${config?.title || 'StudioCMS'}`,
				html: verifyEmailTemplate,
			});

			return mailResponse;
		});

	const isEmailVerified = (user: CombinedUserData | UserSessionData | undefined | null) =>
		Effect.gen(function* () {
			if (!user) return false;

			const mailer = yield* getMailerStatus();
			const settings = yield* getSettings();

			const {
				emailVerification,
				oAuthBypassVerification,
				requireAdminVerification,
				requireEditorVerification,
			} = settings;

			if (!mailer || !emailVerification) {
				return true;
			}

			let userToCheck: CombinedUserData | undefined = 'id' in user ? user : undefined;

			if ('user' in user) {
				const tUser = user.user;

				if (!tUser) {
					return false;
				}

				const possibleUser = yield* sdk.GET.users.byId(tUser.id);

				if (!possibleUser) {
					return false;
				}

				userToCheck = possibleUser;
			}

			if ('id' in user) {
				userToCheck = user;
			}

			if (!userToCheck) {
				return false;
			}

			if (oAuthBypassVerification && userToCheck.oAuthData && userToCheck.oAuthData.length > 0) {
				return true;
			}

			switch (userToCheck.permissionsData?.rank) {
				case 'owner':
					return true;
				case 'admin': {
					if (requireAdminVerification) {
						return userToCheck.emailVerified;
					}
					return true;
				}
				case 'editor': {
					if (requireEditorVerification) {
						return userToCheck.emailVerified;
					}
					return true;
				}
				default:
					return userToCheck.emailVerified;
			}
		});

	return {
		isEmailVerificationEnabled,
		getEmailVerificationRequest,
		deleteEmailVerificationRequest,
		createEmailVerificationRequest,
		sendVerificationEmail,
		isEmailVerified,
	} as VerifyEmailService;
});

/**
 * VerifyEmail service class.
 */
export class VerifyEmail extends Context.Service<VerifyEmail, VerifyEmailService>()('VerifyEmail') {
	/**
	 * Factory method to create a Layer for the VerifyEmail service.
	 */
	static Make = () => Layer.effect(this, makeVerifyEmailService);
}

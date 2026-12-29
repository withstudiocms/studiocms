import { Mailer } from 'studiocms:mailer';
import { mailerLive } from 'studiocms:runtime';
import { StudioCMSDashboardApiSpec } from '@withstudiocms/api-spec';
import { DashboardAPIError } from '@withstudiocms/api-spec/dashboard';
import type { MailerSmtpConfigPayload } from '@withstudiocms/api-spec/dashboard/schemas';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import type { DynamicHttpApiHandlerParams } from 'effectify/web/http-api';
import {
	isAuthorized,
	isDashboardApiEnabled,
	isDashboardInDemoMode,
	sdkCatchErrors,
	verifyEmailCatchErrors,
} from './_shared';

/**
 * Validates the SMTP port in the payload.
 */
const validatePayloadPort = (
	payload: typeof MailerSmtpConfigPayload.Type
): Effect.Effect<void, DashboardAPIError, never> => {
	if (payload.port <= 0 || payload.port > 65535) {
		return Effect.fail(
			new DashboardAPIError({
				error: 'Invalid port number',
			})
		);
	}
	return Effect.void;
};

/**
 * Handles the mailer setup and update effects.
 */
const mailerEffect =
	(type: 'setup' | 'update') =>
	({
		payload,
	}: DynamicHttpApiHandlerParams<{
		payloadSchema: typeof MailerSmtpConfigPayload.Type;
	}>) =>
		Effect.all([
			Mailer,
			isDashboardApiEnabled,
			isDashboardInDemoMode,
			isAuthorized('isOwner'),
			validatePayloadPort(payload),
		]).pipe(
			Effect.flatMap(([mailer]) =>
				type === 'setup'
					? mailer.createMailerConfigTable(payload).pipe(
							Effect.catch(
								() => new DashboardAPIError({ error: 'Failed to create mailer config' })
							),
							Effect.andThen(Effect.void)
						)
					: mailer.updateMailerConfigTable(payload).pipe(
							Effect.flatMap((result) => {
								if ('error' in result) {
									return Effect.fail(
										new DashboardAPIError({ error: 'Failed to update mailer config' })
									);
								}
								return Effect.void;
							})
						)
			),
			Effect.andThen(
				Effect.succeed({
					message:
						type === 'setup'
							? 'Mailer configuration set up successfully'
							: 'Mailer configuration updated successfully',
				})
			),
			Effect.provide(mailerLive),
			Effect.catchTags({
				...verifyEmailCatchErrors,
				...sdkCatchErrors,
			})
		);

/**
 * Validates the test email address.
 */
const isValidTestEmail = (email: string): Effect.Effect<string, DashboardAPIError, never> => {
	const trimmedEmail = email.trim();
	return typeof email === 'string' &&
		trimmedEmail !== '' &&
		/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
		? Effect.succeed(trimmedEmail)
		: Effect.fail(new DashboardAPIError({ error: 'Invalid email address' }));
};

/**
 * Mailer API handlers.
 */
export const mailerHandlers = HttpApiBuilder.group(
	StudioCMSDashboardApiSpec,
	'mailer',
	(handlers) =>
		handlers
			.handle('setupMailerConfig', mailerEffect('setup'))
			.handle('updateMailerConfig', mailerEffect('update'))
			.handle('testEmailService', ({ payload: { test_email } }) =>
				Effect.all([
					Mailer,
					isDashboardApiEnabled,
					isDashboardInDemoMode,
					isAuthorized('isOwner'),
				]).pipe(
					Effect.flatMap(([mailer]) =>
						isValidTestEmail(test_email).pipe(
							Effect.flatMap((validatedEmail) =>
								mailer
									.sendMail({
										to: validatedEmail,
										subject: 'StudioCMS Test Email',
										text: 'This is a test email from StudioCMS.',
									})
									.pipe(
										Effect.flatMap((res) =>
											'error' in res
												? Effect.fail(new DashboardAPIError({ error: 'Failed to send test email' }))
												: Effect.succeed({ message: 'Test email sent successfully' })
										)
									)
							)
						)
					),
					Effect.provide(mailerLive),
					Effect.catchTags({
						...verifyEmailCatchErrors,
						...sdkCatchErrors,
					})
				)
			)
);

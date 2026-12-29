import { styleText } from 'node:util';
import { StudioCMSPermissions, StudioCMSUsersTable } from '@withstudiocms/api-spec/tables';
import { PasswordService } from '@withstudiocms/auth-kit/modules/password';
import { CheckIfUnsafe } from '@withstudiocms/auth-kit/utils/unsafeCheck';
import { StudioCMSColorwayError, StudioCMSColorwayInfo } from '@withstudiocms/cli-kit/colors';
import { Effect, Schema } from 'effect';
import { log, note, password, select, text } from 'effectify/clack';
import { CliContext } from '../../utils/context';
import { getCliDbClient } from '../../utils/get-cli-db-client';
import type { EffectStepFn } from '../../utils/steps';
import { validateInputOrRePrompt } from '../../utils/validate-input';

/**
 * Enum for user field options that can be modified.
 */
export enum UserFieldOption {
	password = 'password',
	username = 'username',
	name = 'name',
}

/**
 * Step function to modify an existing user.
 */
export const modifyUsers: EffectStepFn = Effect.fn(function* (_debug, dryRun) {
	const effectContext = yield* Effect.context<never>();

	const [unsafeCheck, dbClient, Password, context] = yield* Effect.all([
		CheckIfUnsafe,
		getCliDbClient,
		PasswordService,
		CliContext,
	]);

	/**
	 * Get the current users from the database.
	 */
	const _getCurrentUsers = dbClient.withDecoder({
		decoder: Schema.Array(StudioCMSUsersTable.Select),
		callbackFn: (client) =>
			client((db) =>
				db.selectFrom('StudioCMSUsersTable').selectAll().orderBy('name', 'asc').execute()
			),
	});

	/**
	 * Get the current permissions from the database.
	 */
	const _getCurrentPermissions = dbClient.withDecoder({
		decoder: Schema.Array(StudioCMSPermissions.Select),
		callbackFn: (client) =>
			client((db) => db.selectFrom('StudioCMSPermissions').selectAll().execute()),
	});

	const _updateUser = dbClient.withCodec({
		decoder: StudioCMSUsersTable.Select,
		encoder: Schema.Struct({
			key: Schema.Union([
				Schema.Literal('name'),
				Schema.Literal('username'),
				Schema.Literal('password'),
			]),
			value: Schema.String,
			id: Schema.String,
		}),
		callbackFn: (db, { key, value, id }) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx
						.updateTable('StudioCMSUsersTable')
						.set({ [key]: value })
						.where('id', '=', id)
						.executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSUsersTable')
						.selectAll()
						.where('id', '=', id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	const currentUsers = yield* _getCurrentUsers();

	// Assemble user options for selection
	const allUsers: { value: string; label: string; hint?: string }[] = yield* Effect.all({
		permissions: _getCurrentPermissions(),
	}).pipe(
		Effect.map(({ permissions }) =>
			currentUsers.map((user) => ({
				value: user.id,
				label: user.username,
				hint: permissions.find((perm) => perm.user === user.id)?.rank,
			}))
		)
	);

	if (allUsers.length === 0) {
		yield* note('There are no users in the database.', 'No Users Available');
		return yield* context.exit(0);
	}

	const userSelection = yield* select({
		message: 'Select a user to modify',
		options: allUsers,
	});

	if (typeof userSelection === 'symbol') {
		return yield* context.pCancel(userSelection);
	}

	yield* note(`User ID Selected: ${userSelection}`);

	const usernamePrompt = validateInputOrRePrompt({
		prompt: text({
			message: 'Enter the new username',
			placeholder: 'johndoe',
			validate: (user) => {
				const u = user?.trim();
				const isUser = currentUsers.find(({ username }) => username === u);
				if (isUser) return 'Username is already in use, please try another one';
				return undefined;
			},
		}),
		checkEffect: (username) =>
			unsafeCheck.username(username).pipe(
				Effect.map((result) => {
					// checkEffect expects true for valid input, otherwise a string error message
					// we invert the logic here since the checker returns true for commonly used usernames
					if (result !== true) {
						return true;
					}
					return 'Username is a commonly used username. (i.e. admin, user, test)';
				}),
				Effect.catch(() =>
					Effect.succeed('Username is a commonly used username. (i.e. admin, user, test)')
				)
			),
	});

	const passwordPrompt = validateInputOrRePrompt({
		prompt: password({
			message: 'Enter the new password',
		}),
		checkEffect: (pass) =>
			Password.verifyPasswordStrength(pass).pipe(
				Effect.catch(() => Effect.succeed('Password does not meet strength requirements'))
			),
	});

	const action = yield* select({
		message: 'Which user field would you like to update?',
		options: [
			{ value: UserFieldOption.password, label: 'Password' },
			{ value: UserFieldOption.username, label: 'Username' },
			{ value: UserFieldOption.name, label: 'Display Name' },
		],
	});

	switch (action) {
		case UserFieldOption.name: {
			const newDisplayName = yield* text({
				message: 'Enter new display name',
				placeholder: currentUsers.find((u) => u.id === userSelection)?.name || 'John Doe',
				validate: (v) => (v?.trim().length === 0 ? 'Display name cannot be empty' : undefined),
			});

			if (typeof newDisplayName === 'symbol') {
				return yield* context.pCancel(newDisplayName);
			}

			if (dryRun) {
				context.tasks.push({
					title: `${StudioCMSColorwayInfo(styleText('bold', '--dry-run'))} ${styleText('dim', 'Skipping user modification')}`,
					task: async (message) => {
						message('Modifying user... (skipped)');
					},
				});
			} else {
				context.tasks.push({
					title: styleText('dim', 'Modifying user...'),
					task: async (message) =>
						await Effect.runPromiseWith(effectContext)(
							_updateUser({
								key: 'name',
								value: newDisplayName,
								id: userSelection,
							}).pipe(
								Effect.catch((cause) =>
									log
										.error(StudioCMSColorwayError(`Error: ${cause.message || cause}`))
										.pipe(Effect.andThen(context.exit(1)))
								),
								Effect.andThen(Effect.succeed(message('User modified successfully')))
							)
						),
				});
			}
			break;
		}
		case UserFieldOption.username: {
			const newUsername = yield* usernamePrompt;

			if (typeof newUsername === 'symbol') {
				return yield* context.pCancel(newUsername);
			}

			if (dryRun) {
				context.tasks.push({
					title: `${StudioCMSColorwayInfo(styleText('bold', '--dry-run'))} ${styleText('dim', 'Skipping user modification')}`,
					task: async (message) => {
						message('Modifying user... (skipped)');
					},
				});
			} else {
				context.tasks.push({
					title: styleText('dim', 'Modifying user...'),
					task: async (message) =>
						await Effect.runPromiseWith(effectContext)(
							_updateUser({
								key: 'username',
								value: newUsername,
								id: userSelection,
							}).pipe(
								Effect.catch((cause) =>
									log
										.error(StudioCMSColorwayError(`Error: ${cause.message || cause}`))
										.pipe(Effect.andThen(context.exit(1)))
								),
								Effect.andThen(Effect.succeed(message('User modified successfully')))
							)
						),
				});
			}
			break;
		}
		case UserFieldOption.password: {
			const newPassword = yield* passwordPrompt;

			if (typeof newPassword === 'symbol') {
				return yield* context.pCancel(newPassword);
			}

			if (dryRun) {
				context.tasks.push({
					title: `${StudioCMSColorwayInfo(styleText('bold', '--dry-run'))} ${styleText('dim', 'Skipping user modification')}`,
					task: async (message) => {
						message('Modifying user... (skipped)');
					},
				});
			} else {
				context.tasks.push({
					title: styleText('dim', 'Modifying user...'),
					task: async (message) =>
						await Effect.runPromiseWith(effectContext)(
							Password.hashPassword(newPassword).pipe(
								Effect.flatMap((hashedPassword) =>
									_updateUser({
										key: 'password',
										value: hashedPassword,
										id: userSelection,
									})
								),
								Effect.catch((cause) =>
									log
										.error(StudioCMSColorwayError(`Error: ${cause.message || cause}`))
										.pipe(Effect.andThen(context.exit(1)))
								),
								Effect.andThen(Effect.succeed(message('User modified successfully')))
							)
						),
				});
			}

			break;
		}
		default:
			return yield* context.pCancel(action);
	}
});

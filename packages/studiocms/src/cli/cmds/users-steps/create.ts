import { styleText } from 'node:util';
import { StudioCMSPermissions, StudioCMSUsersTable } from '@withstudiocms/api-spec/tables';
import { PasswordService } from '@withstudiocms/auth-kit/modules/password';
import { getAvatarUrl } from '@withstudiocms/auth-kit/utils/libravatar';
import { CheckIfUnsafe } from '@withstudiocms/auth-kit/utils/unsafeCheck';
import { StudioCMSColorwayError, StudioCMSColorwayInfo } from '@withstudiocms/cli-kit/colors';
import { Effect, Schema } from 'effect';
import { group, log, password, select, text } from 'effectify/clack';
import { isValidEmail } from '../../../schemas';
import { StudioCMSCliError } from '../../errors';
import { CliContext } from '../../utils/context';
import { getCliDbClient } from '../../utils/get-cli-db-client';
import type { EffectStepFn } from '../../utils/steps';
import { validateInputOrRePrompt } from '../../utils/validate-input';

/**
 * Step function to create a new user.
 */
export const createUsers: EffectStepFn = Effect.fn(function* (_debug, dryRun) {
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
	 * Create a new user in the database.
	 */
	const _createUser = dbClient.withCodec({
		encoder: StudioCMSUsersTable.Insert,
		decoder: StudioCMSUsersTable.Select,
		callbackFn: (db, user) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSUsersTable').values(user).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSUsersTable')
						.selectAll()
						.where('id', '=', user.id)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Create a new permission rank for a user in the database.
	 */
	const _createRank = dbClient.withCodec({
		decoder: StudioCMSPermissions.Select,
		encoder: StudioCMSPermissions.Insert,
		callbackFn: (db, permission) =>
			db((client) =>
				client.transaction().execute(async (trx) => {
					await trx.insertInto('StudioCMSPermissions').values(permission).executeTakeFirstOrThrow();

					return await trx
						.selectFrom('StudioCMSPermissions')
						.selectAll()
						.where('user', '=', permission.user)
						.executeTakeFirstOrThrow();
				})
			),
	});

	/**
	 * Type for a user to be inserted into the database.
	 */
	type InsertUser = Parameters<typeof _createUser>[0];

	/**
	 * Type for a permission rank to be inserted into the database.
	 */
	type InsertPermission = Parameters<typeof _createRank>[0];

	/**
	 * Current DB users.
	 */
	const currentUsers = yield* _getCurrentUsers();

	const usernamePrompt = validateInputOrRePrompt({
		prompt: text({
			message: 'Username',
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
					// If the result is true, the username is invalid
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
			message: 'Password',
		}),
		checkEffect: (pass) =>
			Password.verifyPasswordStrength(pass).pipe(
				Effect.catch(() => Effect.succeed('Password does not meet strength requirements'))
			),
	});

	const inputData = yield* group(
		{
			username: async () => await Effect.runPromiseWith(effectContext)(usernamePrompt),
			name: async () =>
				await Effect.runPromiseWith(effectContext)(
					text({
						message: 'Display Name',
						placeholder: 'John Doe',
					})
				),
			email: async () =>
				await Effect.runPromiseWith(effectContext)(
					text({
						message: 'E-Mail Address',
						placeholder: 'john@doe.tld',
						validate: (email) => {
							const e = email?.trim().toLowerCase();
							if (!e) return 'Email is required';
							const response = isValidEmail(e);
							if (!response.success) return response.error.message;
							if (currentUsers.find((user) => user.email === e)) {
								return 'There is already a user with that email.';
							}
							return undefined;
						},
					})
				),
			newPassword: async () => await Effect.runPromiseWith(effectContext)(passwordPrompt),
			confirmPassword: async () =>
				await Effect.runPromiseWith(effectContext)(password({ message: 'Confirm Password' })),
			rank: async () =>
				await Effect.runPromiseWith(effectContext)(
					select<'owner' | 'admin' | 'editor' | 'visitor'>({
						message: 'What Role should this user have?',
						options: [
							{ value: 'visitor', label: 'Visitor' },
							{ value: 'editor', label: 'Editor' },
							{ value: 'admin', label: 'Admin' },
							{ value: 'owner', label: 'Owner' },
						],
					})
				),
		},
		{
			onCancel: async () => await Effect.runPromiseWith(effectContext)(context.pOnCancel()),
		}
	);

	const { confirmPassword, email, name, newPassword, rank, username } = inputData;

	if (newPassword !== confirmPassword) {
		yield* log.error(styleText('red', 'Passwords do not match, exiting...'));
		return yield* context.exit(1);
	}

	const newUserId = crypto.randomUUID();

	const [hashedPassword, avatar] = yield* Effect.all([
		Password.hashPassword(newPassword),
		Effect.tryPromise({
			try: () => getAvatarUrl({ email, https: true, size: 400, default: 'retro' }),
			catch: (cause) => new StudioCMSCliError({ message: 'Failed to fetch avatar URL', cause }),
		}),
	]);

	const NOW = new Date().toISOString();

	// Create new user object
	const newUser: InsertUser = {
		id: newUserId,
		name,
		username,
		email,
		avatar,
		password: hashedPassword,
		createdAt: NOW,
		updatedAt: NOW,
		emailVerified: false,
	};

	// Create new permission rank object
	const newRank: InsertPermission = {
		user: newUserId,
		rank,
	};

	const todo = Effect.all([_createUser(newUser), _createRank(newRank)]);

	if (dryRun) {
		// Dry run: skip user creation
		context.tasks.push({
			title: `${StudioCMSColorwayInfo(styleText('bold', '--dry-run'))} ${styleText('dim', 'Skipping user creation')}`,
			task: async (message) => {
				message('Creating user... (skipped)');
			},
		});
	} else {
		// Create user in database
		context.tasks.push({
			title: styleText('dim', 'Creating user...'),
			task: async (message) =>
				await Effect.runPromiseWith(effectContext)(
					todo.pipe(
						Effect.flatMap(([insertedUser, insertedRank]) =>
							!insertedUser || !insertedRank
								? Effect.succeed(message('Failed to create user or assign permissions')).pipe(
										Effect.andThen(context.exit(1))
									)
								: Effect.succeed(message(styleText('green', 'User created successfully!')))
						),
						Effect.catch((cause) =>
							log
								.error(StudioCMSColorwayError(`Error: ${cause.message || cause}`))
								.pipe(Effect.andThen(context.exit(1)))
						)
					)
				),
		});
	}
});

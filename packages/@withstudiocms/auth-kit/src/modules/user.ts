import type { APIContext, AstroGlobal } from 'astro';
import { Context, Effect, Layer } from 'effect';
import type { ScryptError } from 'effectify/scrypt';
import {
	type CheckIfUnsafeError,
	type SessionError,
	UserError,
	useSessionError,
	useUserError,
	useUserErrorPromise,
} from '../errors';
import {
	type AvailablePermissionRanks,
	type CombinedUserData,
	type UserConfig,
	type UserData,
	type UserDataInsert,
	UserPermissionLevel,
	type UserSessionData,
} from '../types';
import libravatar from '../utils/libravatar';
import { CheckIfUnsafe } from '../utils/unsafeCheck';
import {
	getDefaultUserSession,
	getLevel,
	parseRequiredPerms,
	verifyUsernameCharacters,
	verifyUsernameLength,
	verifyUsernameSafe,
} from '../utils/user';
import { PasswordService } from './password';
import { SessionService } from './session';

/**
 * User module interface defining methods for user management and authentication.
 */
export interface UserModule {
	verifyUsernameInput: (
		username: string
	) => Effect.Effect<string | true, CheckIfUnsafeError | UserError, never>;
	createUserAvatar: (email: string) => Effect.Effect<string, UserError, never>;
	createLocalUser: (
		name: string,
		username: string,
		email: string,
		password: string
	) => Effect.Effect<UserData, UserError | ScryptError, never>;
	createOAuthUser: (
		data: UserDataInsert,
		oAuthFields: {
			provider: string;
			providerUserId: string;
		}
	) => Effect.Effect<UserData, UserError, never>;
	updateUserPassword: (
		userId: string,
		password: string
	) => Effect.Effect<UserData, UserError | ScryptError, never>;
	getUserPasswordHash: (userId: string) => Effect.Effect<string, UserError, never>;
	getUserFromEmail: (
		email: string
	) => Effect.Effect<CombinedUserData | null | undefined, UserError, never>;
	getUserData: (
		context: APIContext | AstroGlobal
	) => Effect.Effect<UserSessionData, SessionError | UserError, never>;
	getUserPermissionLevel: (
		userData: UserSessionData | CombinedUserData | null
	) => Effect.Effect<UserPermissionLevel, UserError, never>;
	isUserAllowed: (
		userData: UserSessionData | CombinedUserData | null,
		requiredPerms: 'unknown' | 'visitor' | 'editor' | 'admin' | 'owner'
	) => Effect.Effect<boolean, UserError, never>;
}

const makeUserServiceEffect = Effect.fn(
	'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect'
)(function* ({ session, userTools }: UserConfig) {
	const [passwordService, sessionService] = yield* Effect.all([PasswordService, SessionService]);

	if (!userTools) {
		return yield* new UserError({ cause: 'User tools are not available' });
	}

	const notifier = userTools.notifier;

	const verifyUsernameInput = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.verifyUsernameInput'
	)(function* (username: string) {
		const [testLength, usernameChars, safeCheck] = yield* Effect.all([
			verifyUsernameLength(username),
			verifyUsernameCharacters(username),
			verifyUsernameSafe(username),
		]);

		if (testLength) return testLength;
		if (usernameChars) return usernameChars;
		if (safeCheck) return safeCheck;

		return true;
	}, Effect.provide(CheckIfUnsafe.Make()));

	const createUserAvatar = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.createUserAvatar'
	)((email: string) =>
		useUserErrorPromise(async () =>
			libravatar.getAvatarUrl({ email, https: true, size: 400, default: 'retro' })
		)
	);

	const createLocalUser = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.createLocalUser'
	)(function* (name: string, username: string, email: string, password: string) {
		const [passwordHash, avatar, id] = yield* Effect.all([
			passwordService.hashPassword(password),
			createUserAvatar(email),
			useUserError(() => userTools.idGenerator()),
		]);

		const createdAt = new Date().toISOString();

		const createdUser = yield* useUserErrorPromise(() =>
			userTools.createLocalUser({
				id,
				name,
				username,
				email,
				createdAt,
				avatar,
				updatedAt: createdAt,
				password: passwordHash,
				emailVerified: false,
				notifications: null,
				url: null,
			})
		);

		if (notifier) {
			yield* useUserErrorPromise(() => notifier.admin('new_user', createdUser.username));
		}

		return createdUser;
	});

	const createOAuthUser = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.createOAuthUser'
	)(function* (data: UserDataInsert, oAuthFields: { provider: string; providerUserId: string }) {
		const createdUser = yield* useUserErrorPromise(() => userTools.createLocalUser(data));

		yield* useUserErrorPromise(() =>
			userTools.createOAuthUser({
				userId: createdUser.id,
				...oAuthFields,
			})
		);

		if (notifier) {
			yield* useUserErrorPromise(() => notifier.admin('new_user', createdUser.username));
		}

		return createdUser;
	});

	const updateUserPassword = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.updateUserPassword'
	)(function* (userId: string, password: string) {
		const newHash = yield* passwordService.hashPassword(password);
		const data = yield* useUserErrorPromise(() => userTools.getUserById(userId));
		if (!data) {
			return yield* new UserError({ cause: 'User not found' });
		}
		const { avatar, email, emailVerified, name, notifications, id, username, url } = data;
		return yield* useUserErrorPromise(() =>
			userTools.updateLocalUser(userId, {
				avatar,
				email,
				emailVerified,
				name,
				notifications,
				id,
				updatedAt: new Date().toISOString(),
				username,
				url,
				password: newHash,
			})
		);
	});

	const getUserPasswordHash = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.getUserPasswordHash'
	)(function* (userId: string) {
		const user = yield* useUserErrorPromise(() => userTools.getUserById(userId));

		if (!user) return yield* new UserError({ cause: 'User not found' });
		if (!user.password) return yield* new UserError({ cause: 'User has no password' });

		return user.password;
	});

	const getUserFromEmail = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.getUserFromEmail'
	)((email: string) => useUserErrorPromise(() => userTools.getUserByEmail(email)));

	const getUserData = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.getUserData'
	)(function* (context: APIContext | AstroGlobal) {
		const sessionToken = yield* useSessionError(
			() => context.cookies.get(session.cookieName)?.value
		);

		if (!sessionToken) {
			return yield* getDefaultUserSession();
		}

		const { session: ses, user } = yield* sessionService.validateSessionToken(sessionToken);

		if (!ses || !user) {
			yield* sessionService.deleteSessionTokenCookie(context);
			return yield* getDefaultUserSession();
		}

		const rankToPermissionLevel: Record<string, UserSessionData['permissionLevel']> = {
			owner: 'owner',
			admin: 'admin',
			editor: 'editor',
			visitor: 'visitor',
		};

		const result = yield* useUserErrorPromise(() => userTools.getCurrentPermissions(user.id));
		const permissionLevel =
			(result && rankToPermissionLevel[result.rank]) ||
			('unknown' as UserSessionData['permissionLevel']);

		const out: UserSessionData = {
			isLoggedIn: true,
			user,
			permissionLevel,
		};
		return out;
	});

	const getUserPermissionLevel = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.getUserPermissionLevel'
	)(function* (userData: UserSessionData | CombinedUserData | null) {
		const level = yield* getLevel(userData);

		switch (level) {
			case 'owner':
				return UserPermissionLevel.owner;
			case 'admin':
				return UserPermissionLevel.admin;
			case 'editor':
				return UserPermissionLevel.editor;
			case 'visitor':
				return UserPermissionLevel.visitor;
			default:
				return UserPermissionLevel.unknown;
		}
	});

	const isUserAllowed = Effect.fn(
		'@withstudiocms/auth-kit/src/modules/user.makeUserServiceEffect.isUserAllowed'
	)(function* (
		userData: UserSessionData | CombinedUserData | null,
		requiredPerms: AvailablePermissionRanks
	) {
		const [userLevel, neededLevel] = yield* Effect.all([
			getUserPermissionLevel(userData),
			parseRequiredPerms(requiredPerms),
		]);
		return userLevel >= neededLevel;
	});

	return {
		verifyUsernameInput,
		createUserAvatar,
		createLocalUser,
		createOAuthUser,
		updateUserPassword,
		getUserPasswordHash,
		getUserFromEmail,
		getUserData,
		getUserPermissionLevel,
		isUserAllowed,
	};
});

/**
 * User service class providing access to user module methods.
 */
export class UserService extends Context.Service<UserService, UserModule>()(
	'@withstudiocms/auth-kit/src/modules/user.UserService'
) {
	static Make = (
		config: UserConfig
	): Layer.Layer<UserService, UserError, PasswordService | SessionService> =>
		Layer.effect(this, makeUserServiceEffect(config));
}

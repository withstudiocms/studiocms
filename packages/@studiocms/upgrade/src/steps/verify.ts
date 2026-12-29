import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { styleText } from 'node:util';
import type { IPackageJson } from '@withstudiocms/cli-kit/package-json';
import { Effect } from 'effect';
import { log, note } from 'effectify/clack';
import semverCoerce from 'semver/functions/coerce.js';
import { CLIError, type Context, type EffectStepFn } from '../context';
import { getRegistry, isOnline, verifyVersions } from './_utils/npm';

/**
 * Safely parses a JSON string and returns the resulting object.
 * If parsing fails, returns an empty object.
 *
 * @param value - The JSON string to parse.
 * @returns The parsed object or an empty object if parsing fails.
 */
function safeJSONParse<R>(value: string): R {
	try {
		return JSON.parse(value) as R;
	} catch {}
	return {} as R;
}

/**
 * Determines if a package is a StudioCMS package based on its name.
 *
 * @param name - The name of the package.
 * @param _version - The version of the package (not used in this function).
 *
 * @returns `true` if the package is a StudioCMS package, `false` otherwise.
 */
function isStudioCMSorAstroPackage(name: string, _version: string) {
	return (
		name === 'studiocms' ||
		name.startsWith('@studiocms/') ||
		name === 'astro' ||
		name.startsWith('@astrojs/')
	);
}

/**
 * Determines if a package is allowed for upgrade based on its name.
 *
 * @param name - The name of the package.
 * @param _version - The version of the package (not used in this function).
 *
 * @returns `true` if the package is allowed for upgrade, `false` otherwise.
 */
function isAllowedPackage(name: string, _version: string) {
	return name !== '@studiocms/upgrade';
}

/**
 * Determines if the provided version string is a valid semver version.
 *
 * @param _name - The name of the package (not used in this function).
 * @param version - The version string to validate.
 *
 * @returns `true` if the version is valid, `false` otherwise.
 */
function isValidVersion(_name: string, version: string) {
	return semverCoerce(version, { loose: true }) !== null;
}

/**
 * Determines if a package is supported for upgrade based on its name and version.
 *
 * @param name - The name of the package.
 * @param version - The current version of the package.
 *
 * @returns `true` if the package is supported for upgrade, `false` otherwise.
 */
function isSupportedPackage(name: string, version: string): boolean {
	for (const validator of [isStudioCMSorAstroPackage, isAllowedPackage, isValidVersion]) {
		if (!validator(name, version)) return false;
	}
	return true;
}

/**
 * Collects package information from the provided dependencies and devDependencies,
 * and populates the context's packages array with relevant package info.
 *
 * @param ctx - The context object containing version and packages array.
 * @param dependencies - An object representing the dependencies from package.json.
 * @param devDependencies - An object representing the devDependencies from package.json.
 */
export function collectPackageInfo(
	ctx: Pick<Context, 'version' | 'packages'>,
	dependencies: Record<string, string> = {},
	devDependencies: Record<string, string> = {}
) {
	for (const [name, currentVersion] of Object.entries(dependencies)) {
		if (!isSupportedPackage(name, currentVersion)) continue;
		ctx.packages.push({
			name,
			currentVersion,
			targetVersion: ctx.version,
		});
	}
	for (const [name, currentVersion] of Object.entries(devDependencies)) {
		if (!isSupportedPackage(name, currentVersion)) continue;
		ctx.packages.push({
			name,
			currentVersion,
			targetVersion: ctx.version,
			isDevDependency: true,
		});
	}
}

/**
 * Effect to verify if the current project is a StudioCMS project.
 *
 * @param context - The context containing the current working directory.
 *
 * @returns An Effect that resolves to `true` if it's a StudioCMS project, `false` otherwise.
 */
const verifyStudioCMSProject = Effect.fn('verifyStudioCMSProject')(function* (context: Context) {
	const packageJson = new URL('./package.json', context.cwd);

	if (!existsSync(packageJson)) {
		return false;
	}

	const contents = yield* Effect.tryPromise({
		try: () => readFile(packageJson, { encoding: 'utf-8' }),
		catch: (error) => new CLIError({ cause: `Failed to read package.json: ${String(error)}` }),
	}).pipe(
		Effect.catchTag('CLIError', (err) =>
			Effect.andThen(
				Effect.logError(err),
				Effect.fail(new CLIError({ cause: 'Cannot proceed without reading package.json' }))
			)
		)
	);

	const { dependencies = {}, devDependencies = {} } = safeJSONParse<IPackageJson>(contents);

	if (!contents.includes('studiocms')) {
		return false;
	}

	if (dependencies.studiocms === undefined && devDependencies.studiocms === undefined) {
		return false;
	}

	// Side-effect! Persist dependency info to the shared context
	collectPackageInfo(context, dependencies, devDependencies);

	return true;
});

const isNotUndefined =
	(error: string) =>
	<T>(value: T | undefined): Effect.Effect<T, CLIError, never> =>
		value !== undefined ? Effect.succeed(value) : Effect.fail(new CLIError({ cause: error }));

/**
 * Effect to verify the StudioCMS project and package versions.
 *
 * @param context - The context containing version and packages information.
 *
 * @returns An Effect that performs verification and may exit the process on failure.
 */
export const verify: EffectStepFn = Effect.fn('verify')((context: Context) =>
	getRegistry.pipe(
		Effect.flatMap(isOnline(context.dryRun)),
		Effect.flatMap(isNotUndefined('Registry is undefined')),
		Effect.flatMap((registry) =>
			verifyStudioCMSProject(context).pipe(
				Effect.flatMap((isStudioCMS) =>
					isStudioCMS
						? Effect.void
						: log
								.error('StudioCMS installation not found in the current directory.')
								.pipe(Effect.andThen(Effect.promise(() => context.exit(1))))
				),
				Effect.andThen(verifyVersions(context, registry))
			)
		),
		Effect.flatMap((ok) =>
			ok
				? Effect.void
				: log
						.error(
							`Version ${styleText('reset', context.version)} ${styleText('dim', 'could not be found!')}`
						)
						.pipe(
							Effect.andThen(note('https://github.com/withstudiocms/studiocms/releases', 'check')),
							Effect.andThen(Effect.promise(() => context.exit(1)))
						)
		),
		Effect.catchTag('ClackError', (error) =>
			Effect.fail(new CLIError({ cause: `Verification failed: ${String(error.cause)}` }))
		)
	)
);

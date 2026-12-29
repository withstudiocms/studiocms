import { exec } from '@withstudiocms/cli-kit/utils';
import { Effect } from 'effect';
import { detect as _detect } from 'package-manager-detector';
import maxSatisfying from 'semver/ranges/max-satisfying.js';
import type { PluginInfo } from '../cmds/add';
import { StudioCMSCliError } from '../errors';

/**
 * Detects the package manager used in the current project.
 * Wraps the detection in an Effect for error handling.
 */
const eDetect = Effect.tryPromise({
	try: () => _detect(),
	catch: (cause) =>
		new StudioCMSCliError({
			message: 'Failed to detect package manager',
			cause,
		}),
});

/**
 * Executes a command using the detected package manager.
 * Wraps the execution in an Effect for error handling.
 */
const eExec = (command: string, args?: string[] | undefined) =>
	Effect.tryPromise({
		try: () => exec(command, args),
		catch: (cause) =>
			new StudioCMSCliError({
				message: `Failed to execute command: ${command}`,
				cause,
			}),
	});

// Users might lack access to the global npm registry, this function
// checks the user's project type and will return the proper npm registry
//
// This function is adapted from similar utilities in other projects
let _registry: string;

/**
 * Retrieves the npm registry URL for the current project.
 * Caches the result for subsequent calls.
 */
export const getRegistry = Effect.gen(function* () {
	if (_registry) return _registry;

	const fallback = 'https://registry.npmjs.org';
	const packageManager = (yield* eDetect)?.name || 'npm';

	try {
		const { stdout } = yield* eExec(packageManager, ['config', 'get', 'registry']);
		_registry = stdout.trim()?.replace(/\/$/, '') || fallback;

		try {
			const url = new URL(_registry);
			if (!url.host || !['http:', 'https:'].includes(url.protocol)) _registry = fallback;
		} catch {
			_registry = fallback;
		}
	} catch {
		_registry = fallback;
	}

	return _registry;
});

/**
 * Fetches all available versions for the given npm package from the registry.
 */
export const fetchPackageVersions = (packageName: string) =>
	Effect.gen(function* () {
		const registry = yield* getRegistry;
		const res = yield* Effect.tryPromise({
			try: () =>
				fetch(`${registry}/${packageName}`, {
					headers: { accept: 'application/vnd.npm.install-v1+json' },
				}),
			catch: (cause) =>
				new StudioCMSCliError({
					message: `Failed to fetch package info for ${packageName}`,
					cause,
				}),
		});
		if (res.status >= 200 && res.status < 300) {
			return yield* Effect.tryPromise({
				try: () => res.json().then((data) => Object.keys(data.versions)),
				catch: (cause) =>
					new StudioCMSCliError({
						message: `Failed to parse package info for ${packageName}`,
						cause,
					}),
			});
		}
		if (res.status === 404) {
			// 404 means the package doesn't exist, so we don't need an error message here
			return yield* new StudioCMSCliError({
				message: `Package ${packageName} not found in registry`,
			});
		}
		return yield* new StudioCMSCliError({
			message: `Failed to fetch ${registry}/${packageName} - GET ${res.status}`,
		});
	});

/**
 * Resolves package with a given range to a STABLE version
 * peerDependencies might specify a compatible prerelease,
 * but `studiocms add` should only ever install stable releases
 */
export const resolveRangeToInstallSpecifier = (name: string, range: string) =>
	Effect.gen(function* () {
		const versions = yield* fetchPackageVersions(name);

		if (versions instanceof Error || !Array.isArray(versions)) return name;

		const stableVersions = versions.filter((v) => !v.includes('-'));

		const maxStable = maxSatisfying(stableVersions, range) ?? maxSatisfying(versions, range);

		if (!maxStable) return name;

		return `${name}@^${maxStable}`;
	});

/**
 * Converts an array of plugins into their corresponding install specifiers.
 */
export const convertPluginsToInstallSpecifiers = (plugins: PluginInfo[]) =>
	Effect.gen(function* () {
		const ranges: Record<string, string> = {};

		for (const { dependencies } of plugins) {
			for (const [name, range] of dependencies) {
				ranges[name] = range;
			}
		}

		return yield* Effect.all(
			Object.entries(ranges).map(([name, range]) => resolveRangeToInstallSpecifier(name, range))
		);
	});

/**
 * Fetches the package.json for the given package and tag from the registry.
 */
export const fetchPackageJson = (scope: string | undefined, name: string, tag: string) =>
	Effect.gen(function* () {
		const packageName = `${scope ? `${scope}/` : ''}${name}`;

		const registry = yield* getRegistry;

		try {
			const res = yield* Effect.tryPromise({
				try: () => fetch(`${registry}/${packageName}/${tag}`),
				catch: (cause) =>
					new StudioCMSCliError({
						message: `Failed to fetch package info for ${packageName} with tag ${tag}`,
						cause,
					}),
			});
			if (res.status >= 200 && res.status < 300) {
				return yield* Effect.tryPromise({
					try: () => res.json(),
					catch: (cause) =>
						new StudioCMSCliError({
							message: `Failed to parse JSON for ${packageName} with tag ${tag}`,
							cause,
						}),
				});
			}
			if (res.status === 404) {
				// 404 means the package doesn't exist, so we don't need an error message here
				return new Error();
			}
			return new Error(`Failed to fetch ${registry}/${packageName}/${tag} - GET ${res.status}`);
		} catch (error) {
			return new Error(
				`Network error while fetching ${registry}/${packageName}/${tag}: ${(error as Error).message}`
			);
		}
	});

/**
 * Parses the given npm package name into its components: scope, name, and subpath.
 */
export const parseNpmName = (spec: string) =>
	Effect.try({
		try: () => {
			// not an npm package
			if (!spec || spec[0] === '.' || spec[0] === '/') return undefined;

			let scope: string | undefined;
			let name = '';

			const parts = spec.split('/');
			if (parts[0][0] === '@') {
				scope = parts[0];
				parts.shift(); // Remove scope from parts
			}
			name = parts.shift() || '';

			const subpath = parts.length ? `./${parts.join('/')}` : undefined;

			return {
				scope,
				name,
				subpath,
			};
		},
		catch: () => new StudioCMSCliError({ message: `Failed to parse npm name: ${spec}` }),
	}).pipe(Effect.catch(() => Effect.succeed(undefined)));

/**
 * Parses the given plugin name into its components: scope, name, tag, and subpath.
 */
export const parsePluginName = (spec: string) =>
	Effect.gen(function* () {
		const result = yield* parseNpmName(spec);
		if (!result) return;
		const { subpath } = result;
		let { scope, name } = result;
		let tag = 'latest';
		if (scope) {
			name = name.replace(`${scope}/`, '');
		}
		if (name.includes('@')) {
			const tagged = name.split('@');
			name = tagged[0];
			tag = tagged[1];
		}
		// Basic validation to ensure we have a non-empty name
		if (!name) return undefined;
		return { scope, name, tag, subpath };
	});

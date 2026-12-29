import dns from 'node:dns/promises';
import { exec } from '@withstudiocms/cli-kit/utils';
import { Effect } from 'effect';
import { detect as _detect, type DetectResult } from 'package-manager-detector';
import semverCoerce from 'semver/functions/coerce.js';
import semverDiff from 'semver/functions/diff.js';
import semverParse from 'semver/functions/parse.js';
import { CLIError, type Context, type PackageInfo } from '../../context';

/**
 * Effect to detect the package manager being used in the current project.
 *
 * @remarks
 * This effect attempts to detect the package manager using the `package-manager-detector` library.
 * If detection fails, it logs an error and returns `null` instead of throwing.
 */
const eDetect = Effect.tryPromise({
	try: () => _detect(),
	catch: (error) => new CLIError({ cause: `Failed to detect package manager: ${String(error)}` }),
}).pipe(
	Effect.catchTag(
		'CLIError',
		Effect.fn(function* (error) {
			yield* Effect.logError(String(error.cause));
			return yield* Effect.succeed<DetectResult | null>(null);
		})
	)
);

/**
 * Effect to execute a command using the detected package manager.
 *
 * @param command - The command to execute.
 * @param args - Optional arguments for the command.
 *
 * @returns An Effect that resolves with the command's output or fails with an error.
 */
const eExec = (command: string, args?: string[] | undefined) =>
	Effect.tryPromise(() => exec(command, args));

// Users might lack access to the global npm registry, this function
// checks the user's project type and will return the proper npm registry
//
// This function is adapted from similar utilities in other projects
let _registry: string;

/**
 * Effect to get the npm registry URL being used by the detected package manager.
 */
export const getRegistry = Effect.gen(function* () {
	if (_registry) return _registry;

	const fallback = 'https://registry.npmjs.org';
	const packageManager = (yield* eDetect)?.name || 'npm';

	_registry = yield* eExec(packageManager, ['config', 'get', 'registry']).pipe(
		Effect.map(({ stdout }) => stdout.trim()?.replace(/\/$/, '') || fallback),
		Effect.catch((error) =>
			Effect.logError(
				`Error fetching registry from ${packageManager}, defaulting to npm registry: ${String(
					error
				)}`
			).pipe(Effect.andThen(Effect.succeed(fallback)))
		)
	);

	yield* Effect.try({
		try: () => {
			const url = new URL(_registry);
			if (!url.host || !['http:', 'https:'].includes(url.protocol)) _registry = fallback;
		},
		catch: () => new CLIError({ cause: 'Invalid registry URL detected' }),
	}).pipe(
		Effect.catchTag('CLIError', (error) =>
			Effect.logError(`Error validating registry URL: ${String(error.cause)}`).pipe(
				Effect.andThen(
					Effect.sync(() => {
						_registry = fallback;
					})
				)
			)
		)
	);

	return _registry;
});

/**
 * Effect to check if the user is online by resolving the registry's hostname.
 *
 * @param dryRun - If true, always returns true without performing the check.
 *
 * @returns An Effect that resolves with a boolean indicating online status.
 */
export const isOnline = (dryRun: boolean) =>
	Effect.fn(
		(registry: string): Effect.Effect<string | undefined, CLIError, never> =>
			dryRun
				? Effect.succeed(registry)
				: Effect.tryPromise(() => {
						const { hostname } = new URL(registry);
						return dns.lookup(hostname).then(
							() => true,
							() => false
						);
					}).pipe(
						Effect.catch(
							(error) => new CLIError({ cause: `Error checking online status: ${String(error)}` })
						),
						Effect.flatMap((online) =>
							online
								? Effect.succeed(registry)
								: Effect.fail(new CLIError({ cause: 'Unable to connect to the internet.' }))
						)
					)
	);

/**
 * Effect to resolve the target version for a given package.
 *
 * @param packageInfo - The package information including name and current version.
 * @param registry - The npm registry URL to fetch package metadata from.
 */
const resolveTargetVersion = Effect.fn('resolveTargetVersion')(function* (
	packageInfo: PackageInfo,
	registry: string
) {
	// Fetch package metadata from the registry
	const packageMetadata = yield* Effect.tryPromise({
		try: () =>
			fetch(`${registry}/${packageInfo.name}`, {
				headers: { accept: 'application/vnd.npm.install-v1+json' },
			}),
		catch: (cause) => new CLIError({ cause }),
	});

	// Check for HTTP errors
	if (packageMetadata.status >= 400) {
		return yield* new CLIError({ cause: `Unable to resolve "${packageInfo.name}"` });
	}

	// Parse the JSON response
	const { 'dist-tags': distTags } = yield* Effect.tryPromise({
		try: () => packageMetadata.json(),
		catch: (cause) => new CLIError({ cause }),
	});

	// Determine the target version based on dist-tags
	let version = distTags[packageInfo.targetVersion];

	// If a specific version is provided, use it; otherwise, default to 'latest'
	if (version) {
		packageInfo.tag = packageInfo.targetVersion;
		packageInfo.targetVersion = version;
	} else {
		packageInfo.targetVersion = 'latest';
		version = distTags.latest;
	}

	// If the current version matches the target version, no update is needed
	if (packageInfo.currentVersion === version) {
		return;
	}

	// Determine if the update is a major version bump
	const prefix = packageInfo.targetVersion === 'latest' ? '^' : '';

	// Set the target version with the appropriate prefix
	packageInfo.targetVersion = `${prefix}${version}`;

	// biome-ignore lint/style/noNonNullAssertion: we know this is valid from isValidVersion check
	const fromVersion = semverCoerce(packageInfo.currentVersion)!;
	// biome-ignore lint/style/noNonNullAssertion: we know this is valid from isValidVersion check
	const toVersion = semverParse(version)!;
	const bump = semverDiff(fromVersion, toVersion);

	// If it's a major or premajor bump, attempt to set changelog URL
	if ((bump === 'major' && toVersion.prerelease.length === 0) || bump === 'premajor') {
		packageInfo.isMajor = true;
		if (packageInfo.name === 'studiocms') {
			// Replace dots with dashes for URL fragment
			const versionSafe = toVersion.version.replace(/\./g, '-');
			// URL for the StudioCMS upgrade guide
			const upgradeGuide = `https://docs.studiocms.dev/en/guides/upgrade/version-guides/${versionSafe}/`;
			const docsRes = yield* Effect.tryPromise({
				try: () => fetch(upgradeGuide),
				catch: (cause) => new CLIError({ cause }),
			});
			// OK if this request fails, it's probably a prerelease without a public migration guide.
			// In that case, we should fallback to the CHANGELOG check below.
			if (docsRes.status === 200) {
				packageInfo.changelogURL = upgradeGuide;
				packageInfo.changelogTitle = `Upgrade to StudioCMS v${toVersion.major}`;
				return;
			}
		}
		const latestMetadata = yield* Effect.tryPromise({
			try: () => fetch(`${registry}/${packageInfo.name}/latest`),
			catch: (cause) => new CLIError({ cause }),
		});
		if (latestMetadata.status >= 400) {
			return yield* new CLIError({ cause: `Unable to resolve "${packageInfo.name}"` });
		}
		const { repository } = yield* Effect.tryPromise({
			try: () => latestMetadata.json(),
			catch: (cause) => new CLIError({ cause }),
		});
		const branch = bump === 'premajor' ? 'next' : 'main';
		packageInfo.changelogURL = extractChangelogURLFromRepository(repository, version, branch);
		packageInfo.changelogTitle = 'CHANGELOG';
	} else {
		// Dependency updates should not include the specific dist-tag
		// since they are just for compatibility
		packageInfo.tag = undefined;
	}
});

/**
 * Extract the changelog URL from the repository information.
 *
 * @param repository - The repository information from the package metadata.
 * @param version - The target version for which to extract the changelog URL.
 * @param branch - The branch name where the changelog is located (default is 'main').
 *
 * @returns The constructed changelog URL.
 */
function extractChangelogURLFromRepository(
	repository: Record<string, string> | undefined,
	version: string,
	branch = 'main'
) {
	if (!repository?.url) {
		return undefined;
	}
	const directory = repository.directory || '';
	const baseUrl = repository.url.replace('git+', '').replace('.git', '');
	const dirPath = directory ? `${directory}/` : '';
	return `${baseUrl}/blob/${branch}/${dirPath}CHANGELOG.md#${version.replace(/\./g, '')}`;
}

/**
 * Effect to verify and resolve target versions for all packages in the context.
 *
 * @param ctx - The context containing version and packages information.
 * @param registry - The npm registry URL to fetch package metadata from.
 *
 * @returns An Effect that resolves to `true` if all packages have valid target versions, `false` otherwise.
 */
export const verifyVersions = Effect.fn('verifyVersions')(function* (
	ctx: Pick<Context, 'version' | 'packages' | 'exit'>,
	registry: string
) {
	// Tasks to resolve target versions
	const tasks: Effect.Effect<void, CLIError, never>[] = [];

	// For each package, resolve the target version
	for (const packageInfo of ctx.packages) {
		tasks.push(resolveTargetVersion(packageInfo, registry));
	}

	// Execute all tasks in parallel
	yield* Effect.all(tasks);

	// Check if all packages have a valid target version
	for (const packageInfo of ctx.packages) {
		if (!packageInfo.targetVersion) {
			return false;
		}
	}

	// All packages have valid target versions
	return true;
});

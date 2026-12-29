import { existsSync, promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { styleText } from 'node:util';
import { cancelled, success } from '@withstudiocms/cli-kit/messages';
import { exists, pathToFileURL, resolveRoot } from '@withstudiocms/cli-kit/utils';
import { Effect } from 'effect';
import { Command } from 'effect/cli';
import { intro, note, outro } from 'effectify/clack';
import { type ASTNode, builders, loadFile, type ProxifiedModule } from 'magicast';
import { getDefaultExportOptions } from 'magicast/helpers';
import { configPaths, PluginAliases } from '../../consts';
import { addCmdArgs } from '../args';
import { StudioCMSCliError } from '../errors';
import { CliContext } from '../utils/context';
import { npmInstaller } from '../utils/npm-installer';
import { npmUpdater } from '../utils/npm-updater';
import { npmValidator } from '../utils/npm-validator';

/**
 * The following interface represents the information about a StudioCMS plugin.
 */
export interface PluginInfo {
	id: string;
	packageName: string;
	importPath: string;
	pluginName: string;
	dependencies: [name: string, version: string][];
}

/**
 * The following enum represents the possible results of updating the StudioCMS config.
 */
// biome-ignore lint/style/useEnumInitializers: We want the natural number progression for UpdateResult
// biome-ignore lint/suspicious/noConstEnum: Using const enum for better runtime performance
export const enum UpdateResult {
	none,
	updated,
	cancelled,
	failure,
}

/**
 * The following are the stub contents for generating a new StudioCMS config file.
 */
export const STUBS = {
	STUDIOCMS_CONFIG: `import { defineStudioCMSConfig } from 'studiocms/config';\n\nexport default defineStudioCMSConfig({\n\tdbStartPage: false,\n});`,
};

/**
 * The following function converts a plugin name to a valid JavaScript identifier.
 */
export const toIdent = (name: string) => {
	const ident = name
		.trim()
		// Remove studiocms prefix and suffix (e.g., studiocms-plugin, studiocms.plugin)
		.replace(/[-_./]?studiocms?[-_.]?/g, '')
		// drop .js suffix
		.replace(/\.js/, '')
		// convert to camel case
		.replace(/[.\-_/]+([a-zA-Z])/g, (_, w) => w.toUpperCase())
		// drop invalid first characters
		.replace(/^[^a-zA-Z$_]+/, '')
		// drop version or tag
		.replace(/@.*$/, '');
	return `${ident[0].toLowerCase()}${ident.slice(1)}`;
};

/**
 * The following function creates a pretty error message for StudioCMS config update failures.
 */
export const createPrettyError = (err: Error) =>
	new Error(
		`StudioCMS could not update your studiocms.config.mjs file safely.
Reason: ${err.message}

You will need to add these plugin(s) manually.
Documentation: https://docs.studiocms.dev`,
		{ cause: err }
	);

/**
 * The following function resolves the path to the StudioCMS config file.
 */
export const resolveConfigPath = (root: URL) =>
	Effect.gen(function* () {
		for (const path of configPaths) {
			const url = yield* Effect.try({
				try: () => new URL(path, root),
				catch: (cause) =>
					new StudioCMSCliError({
						message: `Failed to resolve config path for ${path}`,
						cause,
					}),
			});
			if (exists(url)) return url;
		}
		yield* Effect.logError(
			`No StudioCMS config file found in ${root.toString()}. Searched for: ${configPaths.join(', ')}`
		);
		return undefined;
	});

/**
 * The following function appends a forward slash to a path if it doesn't already have one.
 */
export function appendForwardSlash(path: string) {
	return path.endsWith('/') ? path : `${path}/`;
}

/**
 * The following function resolves the StudioCMS config file or creates a new one if it doesn't exist.
 */
const resolveOrCreateConfig = (root: URL, debug: boolean | undefined) =>
	Effect.gen(function* () {
		const existingConfig = yield* resolveConfigPath(root);
		if (existingConfig) return existingConfig;

		if (debug) yield* Effect.logDebug('Unable to locate a config file, generating one for you.');
		const newConfigURL = new URL('./studiocms.config.mjs', root);
		yield* Effect.tryPromise({
			try: () =>
				fs.writeFile(fileURLToPath(newConfigURL), STUBS.STUDIOCMS_CONFIG, {
					encoding: 'utf-8',
				}),
			catch: (cause) =>
				new StudioCMSCliError({
					message: `Failed to create config file at ${newConfigURL.toString()}`,
					cause,
				}),
		});
		return newConfigURL;
	});

/**
 * The following function loads the StudioCMS config module and ensures the specified plugins are added.
 */
const loadConfigModule = (
	configURL: URL,
	validatedPlugins: PluginInfo[],
	debug: boolean | undefined
) =>
	Effect.gen(function* () {
		// biome-ignore lint/suspicious/noExplicitAny: this is a valid use case for explicit any
		let mod: ProxifiedModule<any> | undefined;

		mod = yield* Effect.tryPromise({
			try: () => loadFile(fileURLToPath(configURL)),
			catch: (cause) =>
				new StudioCMSCliError({
					message: `Failed to load config file at ${configURL.toString()}`,
					cause,
				}),
		});
		if (debug) yield* Effect.logDebug('Parsed StudioCMS Config');

		if (mod.exports.default.$type !== 'function-call') {
			// ensure config is wrapped with "defineStudioCMSConfig"
			mod.imports.$prepend({ imported: 'defineStudioCMSConfig', from: 'studiocms/config' });
			mod.exports.default = builders.functionCall('defineStudioCMSConfig', mod.exports.default);
		} else if (mod.exports.default.$args[0] == null) {
			// ensure first argument of "defineStudioCMSConfig" is not empty
			mod.exports.default.$args[0] = { dbStartPage: false };
		}

		if (debug) yield* Effect.logDebug('StudioCMS config ensured `defineStudioCMSConfig`');

		for (const plugin of validatedPlugins) {
			const config = getDefaultExportOptions(mod);
			const pluginId = toIdent(plugin.id);

			const existingImport = mod.imports.$items.find((imp) => imp.local === pluginId);

			if (existingImport && existingImport.from !== plugin.importPath) {
				yield* Effect.logWarning(
					`Skipping ${plugin.id}: "${pluginId}" is already imported from "${existingImport.from}".`
				);
				continue;
			}

			if (!existingImport) {
				mod.imports.$append({
					imported: 'default',
					local: pluginId,
					from: plugin.importPath,
				});
			}

			config.plugins ??= [];
			if (
				!config.plugins.$ast.elements.some(
					(el: ASTNode) =>
						el.type === 'CallExpression' &&
						el.callee.type === 'Identifier' &&
						el.callee.name === pluginId
				)
			) {
				config.plugins.push(builders.functionCall(pluginId));
			}
			if (debug) yield* Effect.logDebug(`StudioCMS config added plugin ${plugin.id}`);
		}

		return mod;
	});

/**
 * The following command adds StudioCMS plugin(s) to your project.
 */
export const addCmd = Command.make(
	'add',
	addCmdArgs,
	Effect.fn(function* ({ debug, plugin }) {
		const { cwd } = yield* CliContext;

		yield* intro('StudioCMS CLI Utilities (add)');

		const pluginNames = plugin.map((name) => {
			const aliasName = PluginAliases.get(name);
			if (!aliasName) return name;
			return aliasName;
		});

		const validatedPlugins = yield* npmValidator(pluginNames);
		const installResult: UpdateResult = yield* npmInstaller(validatedPlugins, debug);

		const rootPath = resolveRoot(cwd);
		const root = pathToFileURL(rootPath);
		// Append forward slash to compute relative paths
		root.href = appendForwardSlash(root.href);

		switch (installResult) {
			case UpdateResult.updated: {
				break;
			}
			case UpdateResult.cancelled: {
				yield* note(
					cancelled(
						`Dependencies ${styleText('bold', 'NOT')} installed.`,
						'Be sure to install them manually before continuing!'
					)
				);
				break;
			}
			case UpdateResult.failure: {
				throw createPrettyError(new Error('Unable to install dependencies'));
			}
			case UpdateResult.none:
				break;
		}

		const configURL = yield* resolveOrCreateConfig(root, debug);

		if (debug) yield* Effect.logDebug(`found config at ${configURL}`);

		const mod = yield* loadConfigModule(configURL, validatedPlugins, debug);

		let configResult: UpdateResult | undefined;

		if (mod) {
			configResult = yield* npmUpdater(configURL, mod, debug);
		}

		switch (configResult) {
			case UpdateResult.cancelled: {
				yield* outro(cancelled(`Your configuration has ${styleText('bold', 'NOT')} been updated.`));
				break;
			}
			case UpdateResult.none: {
				const pkgURL = new URL('./package.json', configURL);
				if (existsSync(fileURLToPath(pkgURL))) {
					const { dependencies = {}, devDependencies = {} } = yield* Effect.tryPromise(() =>
						fs.readFile(fileURLToPath(pkgURL)).then((res) => JSON.parse(res.toString()))
					);
					const deps = Object.keys(Object.assign(dependencies, devDependencies));
					const missingDeps = validatedPlugins.filter(
						(plugin) => !deps.includes(plugin.packageName)
					);
					if (missingDeps.length === 0) {
						yield* outro('Configuration up-to-date.');
						break;
					}
				}

				yield* outro('Configuration up-to-date.');
				break;
			}
			// NOTE: failure shouldn't happen in practice because `updateAstroConfig` doesn't return that.
			// Pipe this to the same handling as `UpdateResult.updated` for now.
			case UpdateResult.failure:
			case UpdateResult.updated:
			case undefined: {
				const list = validatedPlugins.map((plugin) => `  - ${plugin.pluginName}`).join('\n');

				yield* outro(
					success(
						`Added the following plugin${validatedPlugins.length === 1 ? '' : 's'} to your project:\n ${list}`
					)
				);
			}
		}
	})
).pipe(Command.withDescription('Add StudioCMS plugin(s) to your project'));

import fs, { glob } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/*
  This file updates the dependencies' versions in `templates/*` to match the workspace packages' versions.
  This should be run after `changeset version` so the release PR updates all the versions together.
*/

type PackageJson = {
	name?: string;
	version?: string;
	private?: boolean;
	workspaces?: string[];
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
};

const rootUrl = new URL('..', import.meta.url);
const rootPath = fileURLToPath(rootUrl);
const rootPackageJson = JSON.parse(
	await fs.readFile(new URL('./package.json', rootUrl), 'utf-8')
) as PackageJson;

if (!rootPackageJson.workspaces) {
	throw new Error('Root package.json does not contain a "workspaces" field.');
}

// get all workspace package name to versions
const packageToVersions = new Map<string, string>();

// Changeset detects workspace packages to publish via `workspaces` in package.json.
// Although this conflicts with the `pnpm-workspace.yaml` config, it's easier to configure what gets
// published through this field, so this file also respects this field when updating the versions.
const workspaceDirs = await globDirectories(rootPackageJson.workspaces, rootPath);
for (const workspaceDir of workspaceDirs) {
	const packageJsonPath = path.join(workspaceDir, './package.json');
	const packageJson = await readAndParsePackageJson(packageJsonPath);
	if (!packageJson) continue;

	if (packageJson.private === true) continue;

	if (!packageJson.name) {
		throw new Error(`${packageJsonPath} does not contain a "name" field.`);
	}
	if (!packageJson.version) {
		throw new Error(`${packageJsonPath} does not contain a "version" field.`);
	}

	packageToVersions.set(packageJson.name, packageJson.version);
}

// Update all templates' package.json
const templateDirs = await globDirectories('templates/*', rootPath);

for (const templateDir of templateDirs) {
	const packageJsonPath = path.join(templateDir, './package.json');
	const packageJson = await readAndParsePackageJson(packageJsonPath);
	if (!packageJson) continue;

	// Update dependencies
	if (packageJson.dependencies) {
		for (const depName of Object.keys(packageJson.dependencies)) {
			const version = packageToVersions.get(depName);
			if (version) packageJson.dependencies[depName] = `^${version}`;
		}
	}

	// Update devDependencies
	if (packageJson.devDependencies) {
		for (const depName of Object.keys(packageJson.devDependencies)) {
			const version = packageToVersions.get(depName);
			if (version) packageJson.devDependencies[depName] = `^${version}`;
		}
	}

	await fs.writeFile(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`);
}

async function readAndParsePackageJson(packageJsonPath: string): Promise<PackageJson | undefined> {
	try {
		return JSON.parse(await fs.readFile(packageJsonPath, 'utf-8')) as PackageJson;
	} catch {
		return undefined;
	}
}

async function globDirectories(
	patterns: string | readonly string[],
	cwd: string
): Promise<string[]> {
	const directories: string[] = [];
	for await (const entry of glob(patterns, { cwd })) {
		if ((await fs.stat(path.join(cwd, entry))).isDirectory()) directories.push(entry);
	}
	return directories;
}

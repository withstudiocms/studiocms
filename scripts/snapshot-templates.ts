import fs, { glob } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TemplateOptions } from '../packages/create-studiocms/src/types.js';

/*
  This file updates the snapshots templates in `templates/*` to match the current state of the templates.
  This should be run after updating or adding new templates to ensure the snapshots are up to date.
*/

type TemplatePackageJson = {
	studiocms_template?: TemplateOptions[number];
};

const rootUrl = new URL('..', import.meta.url);
const rootPath = fileURLToPath(rootUrl);

// Update all templates' package.json
const templateDirs = await globDirectories('templates/*', rootPath);

const templateSnapshots: TemplateOptions = [];

for (const templateDir of templateDirs) {
	const packageJsonPath = path.join(templateDir, './package.json');
	const packageJson = await readAndParsePackageJson(packageJsonPath);
	if (!packageJson) continue;

	// Update the template snapshot
	if (packageJson.studiocms_template) {
		templateSnapshots.push({
			value: packageJson.studiocms_template.value,
			label: packageJson.studiocms_template.label,
			hint: packageJson.studiocms_template.hint,
		});
	}
}

// Update the templates.json file in create-studiocms
const createStudiocmsTemplatesJsonPath = new URL(
	'../packages/create-studiocms/src/templates.json',
	import.meta.url
);
await fs.writeFile(
	createStudiocmsTemplatesJsonPath,
	`${JSON.stringify(templateSnapshots, null, 2)}\n`
);

async function readAndParsePackageJson(
	packageJsonPath: string
): Promise<TemplatePackageJson | undefined> {
	try {
		return JSON.parse(await fs.readFile(packageJsonPath, 'utf-8')) as TemplatePackageJson;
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

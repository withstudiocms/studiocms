import { Flag } from 'effect/cli';

export const cwd = Flag.String('cwd').pipe(
	Flag.withAlias('c'),
	Flag.withDefault(undefined),
	Flag.withDescription('Current working directory')
);

export const dryRun = Flag.Boolean('dry-run').pipe(
	Flag.withAlias('d'),
	Flag.withDefault(false),
	Flag.withDescription('Enable dry run mode')
);

export const doNotInitGit = Flag.Boolean('do-not-init-git').pipe(
	Flag.withDefault(undefined),
	Flag.withDescription('Do not initialize a git repository')
);

export const doNotInstall = Flag.Boolean('do-not-install').pipe(
	Flag.withDefault(undefined),
	Flag.withDescription('Do not install dependencies')
);

export const git = Flag.Boolean('git').pipe(
	Flag.withAlias('g'),
	Flag.withDefault(undefined),
	Flag.withDescription('Initialize a git repository')
);

export const install = Flag.Boolean('install').pipe(
	Flag.withAlias('i'),
	Flag.withDefault(undefined),
	Flag.withDescription('Install dependencies')
);

export const no = Flag.Boolean('no').pipe(
	Flag.withAlias('n'),
	Flag.withDefault(undefined),
	Flag.withDescription('Answer "no" to all prompts')
);

export const yes = Flag.Boolean('yes').pipe(
	Flag.withAlias('y'),
	Flag.withDefault(undefined),
	Flag.withDescription('Answer "yes" to all prompts')
);

export const projectName = Flag.String('project-name').pipe(
	Flag.withAlias('p'),
	Flag.withDefault(undefined),
	Flag.withDescription('Name of the project')
);

export const skipBanners = Flag.Boolean('skip-banners').pipe(
	Flag.withDefault(undefined),
	Flag.withAlias('quiet'),
	Flag.withDescription('Skip displaying banners')
);

export const template = Flag.String('template').pipe(
	Flag.withAlias('t'),
	Flag.withDefault(undefined),
	Flag.withDescription('Project template to use')
);

export const templateRef = Flag.String('template-ref').pipe(
	Flag.withAlias('r'),
	Flag.withDefault(undefined),
	Flag.withDescription('Reference for the project template')
);

export const debug = Flag.Boolean('debug').pipe(
	Flag.withDefault(undefined),
	Flag.withDescription('Enable debug mode')
);

/**
 * Combined CLI Command Configuration
 */
export const CommandConfig = {
	cwd,
	dryRun,
	doNotInitGit,
	git,
	install,
	no,
	yes,
	projectName,
	skipBanners,
	template,
	templateRef,
	debug,
	doNotInstall,
};

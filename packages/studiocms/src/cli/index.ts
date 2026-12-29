#!/usr/bin/env node

import { NodeCrypto, NodeRuntime, NodeServices } from '@effect/platform-node';
import { PasswordService } from '@withstudiocms/auth-kit/modules/password';
import { Scrypt } from '@withstudiocms/auth-kit/utils/scrypt';
import { CheckIfUnsafe } from '@withstudiocms/auth-kit/utils/unsafeCheck';
import dotenv from 'dotenv';
import { Effect, Layer } from 'effect';
import { Command } from 'effect/cli';
import { NodeVersionCheck, setMinimumNodeVersion } from 'effectify/nodeCheck';
import pkgJson from '../../package.json';
import { addCmd } from './cmds/add';
import { cryptoCmd } from './cmds/crypto';
import { debugCmd } from './cmds/debug';
import { initCmd } from './cmds/init';
import { migrateCmd } from './cmds/migrate';
import { usersCmd } from './cmds/users';
import { CliContext } from './utils/context';
import { getScryptConfig } from './utils/scrypt-config';

// Load environment variables from .env file
dotenv.config({ quiet: true });

/**
 * StudioCMS CLI entry point
 */
const command = Command.make('studiocms').pipe(
	Command.withDescription('StudioCMS CLI Utility Toolkit'),
	Command.withSubcommands([addCmd, cryptoCmd, debugCmd, initCmd, migrateCmd, usersCmd])
);

/**
 * Password service layer
 */
const passwordServiceLive = PasswordService.Make().pipe(
	Layer.provide(Scrypt.Make(getScryptConfig()))
);

/**
 * CLI dependencies layer
 */
const cliDeps = Layer.mergeAll(
	NodeServices.layer,
	CliContext.Make(),
	CheckIfUnsafe.Make(),
	passwordServiceLive,
	NodeCrypto.layerSignature
);

/**
 * Creates the CLI program that can be executed with the appropriate Node.js version check
 */
const cliLive = Command.run(command, {
	version: `v${pkgJson.version}`,
});

/**
 * Node.js version check effect
 */
const nodeCheck = setMinimumNodeVersion.pipe(
	Effect.provide(NodeVersionCheck.Make({ major: 22, minor: 20 }))
);

/**
 * Initialize and run the program
 */
const program = () =>
	nodeCheck.pipe(Effect.andThen(cliLive.pipe(Effect.provide(cliDeps))), NodeRuntime.runMain);

// Execute the program with the Node.js version check when this file is called
program();

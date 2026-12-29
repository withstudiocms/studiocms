import { Data, Effect } from 'effect';
import { type BaseDriver, getDriver } from '#toolbar/db-studio';

/**
 * Custom error class used for quick escaping from deep error handling in the Effect chain.
 */
export class DriverError extends Data.TaggedError('DriverError')<{ message: string }> {}

// Singleton instance of the database driver
let driver: BaseDriver | undefined;

/**
 * Retrieves the singleton instance of the database driver.
 * If the driver is not already initialized, it will attempt to get and initialize it.
 * Throws a DriverError if the driver cannot be obtained or initialized.
 */
export const getDriverInstance = Effect.fn(function* () {
	// Check if the driver is already initialized
	if (driver) {
		return driver;
	}

	/* Attempt to get the driver instance */
	const getDriverEffect = Effect.tryPromise({
		try: () => getDriver(),
		catch: () => new DriverError({ message: 'Failed to get driver instance' }),
	});

	/* Function to initialize the driver */
	const initDriver = Effect.fn(({ init }: BaseDriver) =>
		Effect.tryPromise({
			try: () => init(),
			catch: () => new DriverError({ message: 'Failed to initialize driver instance' }),
		})
	);

	// Get and initialize the driver instance
	driver = yield* getDriverEffect.pipe(Effect.tap(initDriver));

	// Check if the driver was successfully obtained and initialized
	if (!driver) {
		return yield* new DriverError({
			message: 'Driver instance is not available',
		});
	}

	// Return the successfully obtained and initialized driver instance
	return driver;
});

/**
 * Logger interface for logging messages at different levels.
 */
export interface Logger {
	info(message: string): void;
	warn(message: string): void;
	error(message: string): void;
}

/**
 * A simple console-based logger implementing the Logger interface.
 */
export class SimpleLogger implements Logger {
	info(message: string): void {
		console.info(message);
	}
	warn(message: string): void {
		console.warn(message);
	}
	error(message: string): void {
		console.error(message);
	}
}

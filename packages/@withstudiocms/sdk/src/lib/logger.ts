import { styleText } from 'node:util';
import { Config, Effect, Layer, Logger, type LogLevel, References } from 'effect';

/**
 * Strips the 'studiocms/' prefix from a label if it exists.
 */
export function stripNameFromLabel(label: string): string {
	const prefix = 'studiocms/';
	return label.startsWith(prefix) ? label.slice(prefix.length) : label;
}

/**
 * A cache that stores instances of `AstroIntegrationLogger` associated with their string keys.
 * This is used to avoid creating multiple logger instances for the same key.
 */
export const loggerCache = new Map<string, SDKLogger>();

/**
 * Logger level type definition.
 */
export type LoggerLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent'; // same as Pino

/**
 * Mapping of logger levels to numeric values for comparison and filtering.
 */
export const levels: Record<LoggerLevel, number> = {
	debug: 20,
	info: 30,
	warn: 40,
	error: 50,
	silent: 90,
};

/**
 * Options for configuring the logger instance.
 */
export interface LogOptions {
	level: LoggerLevel;
}

/**
 * Date and time format for log messages.
 */
const dateTimeFormat = new Intl.DateTimeFormat([], {
	hour: '2-digit',
	minute: '2-digit',
	second: '2-digit',
	hour12: false,
});

/**
 * Returns the prefix string for a given log level.
 */
function getLevelPrefix(level: LoggerLevel) {
	const levelLabel = level.toUpperCase();
	switch (level) {
		case 'error':
			return `[${levelLabel}]`;
		case 'warn':
			return `[${levelLabel}]`;
		case 'debug':
			return `[${levelLabel}]`;
		default:
			return '';
	}
}

/**
 * Returns the formatted event prefix for a log message, including timestamp, level, and label.
 */
export const getEventPrefix = (level: LoggerLevel, label?: string, date = new Date()) => {
	const timestamp = dateTimeFormat.format(date);
	const prefix = [];
	if (level === 'error' || level === 'warn' || level === 'debug') {
		prefix.push(styleText('bold', timestamp));
		prefix.push(getLevelPrefix(level));
	} else {
		prefix.push(timestamp);
	}
	if (label) {
		prefix.push(`[${label}]`);
	}
	if (level === 'error') {
		return styleText('red', prefix.join(' '));
	}
	if (level === 'warn') {
		return styleText('yellow', prefix.join(' '));
	}
	if (level === 'debug') {
		return styleText('blue', prefix.join(' '));
	}
	if (prefix.length === 1) {
		/* v8 ignore start */
		return styleText('dim', prefix[0]);
		/* v8 ignore stop */
	}
	return `${styleText('dim', prefix[0])} ${styleText('blue', prefix.splice(1).join(' '))}`;
};

/**
 * Styles the given text with the specified style.
 *
 * @param style - The style to apply ('bold', 'dim', 'red', 'yellow', 'blue').
 * @param text - The text to style.
 * @returns The styled text.
 */
export class SDKLogger {
	options: LogOptions;
	label: string;

	constructor(logging: LogOptions, label: string) {
		this.options = logging;
		this.label = label;
	}

	/**
	 * Creates a new logger instance with a new label, but the same log options.
	 */
	fork(label: string): SDKLogger {
		return new SDKLogger(this.options, label);
	}

	/**
	 * Logs an informational message.
	 *
	 * @param message - The message to log.
	 * @param date - Optional date for the log entry.
	 */
	info(message: string, date?: Date) {
		console.log(`${getEventPrefix('info', this.label, date)} ${message}`);
	}

	/**
	 * Logs a warning message.
	 *
	 * @param message - The message to log.
	 * @param date - Optional date for the log entry.
	 */
	warn(message: string, date?: Date) {
		console.warn(`${getEventPrefix('warn', this.label, date)} ⚠️ ${message}`);
	}

	/**
	 * Logs an error message.
	 *
	 * @param message - The message to log.
	 * @param date - Optional date for the log entry.
	 */
	error(message: string, date?: Date) {
		console.error(`${getEventPrefix('error', this.label, date)} ❌ ${message}`);
	}

	/**
	 * Logs a debug message.
	 *
	 * @param message - The message to log.
	 * @param date - Optional date for the log entry.
	 */
	debug(message: string, date?: Date) {
		console.debug(`${getEventPrefix('debug', this.label, date)} 🐛 ${message}`);
	}
}

/**
 * The default logger instance used by the SDK.
 */
const _logger = new SDKLogger({ level: 'info' }, 'studiocms:runtime');

/**
 * Creates a logger instance with a specific label for categorizing log messages.
 *
 * @param label - A string used to label the logger instance. This label is appended
 *                to the logger's namespace to help identify the source of log messages.
 *
 * @returns A logger function that processes log messages based on their log level.
 *          The logger supports the following log levels:
 *          - `LogLevel.Trace` and `LogLevel.Debug`: Logs messages as debug.
 *          - `LogLevel.Error` and `LogLevel.Fatal`: Logs messages as errors.
 *          - `LogLevel.Warning`: Logs messages as warnings.
 *          - `LogLevel.All`, `LogLevel.Info`, and `LogLevel.None`: Logs messages as info.
 *          - Any other log level defaults to logging messages as debug.
 * @internal
 */
export const makeLogger = Logger.make(({ logLevel, message: _message, fiber, date }) => {
	const label = 'sdk';
	const logger =
		loggerCache.get(label) ?? _logger.fork(`studiocms:runtime/${stripNameFromLabel(label)}`);
	loggerCache.set(label, logger);

	const span = fiber.cache.span;
	const spanPart = span?._tag === 'Span' ? ` :: ${span.name}` : '';
	const logMessage = Array.isArray(_message)
		? _message.map((part) => String(part)).join(' ')
		: String(_message);
	const message = `${logMessage}${spanPart}`;

	switch (logLevel) {
		case 'Trace':
		case 'Debug': {
			logger.debug(message, date);
			break;
		}
		case 'Error':
		case 'Fatal': {
			logger.error(message, date);
			break;
		}
		case 'Warn': {
			logger.warn(message, date);
			break;
		}
		case 'Info': {
			logger.info(message, date);
			break;
		}
		default: {
			logger.info(message, date);
		}
	}
});

/**
 * Parses a string representation of a log level into the corresponding `LogLevel` value.
 *
 * @param level - The string representation of the log level.
 * @returns The corresponding `LogLevel` value.
 */
const parseLogLevel = (level: string): LogLevel.LogLevel => {
	switch (level.trim().toLowerCase()) {
		case 'all':
			return 'All';
		case 'trace':
			return 'Trace';
		case 'debug':
			return 'Debug';
		case 'info':
			return 'Info';
		case 'warn':
		case 'warning':
			return 'Warn';
		case 'error':
			return 'Error';
		case 'fatal':
			return 'Fatal';
		case 'silent':
		case 'none':
			return 'None';
		default:
			return 'Info';
	}
};

/**
 * Sets the logger level based on the `STUDIOCMS_LOGLEVEL` environment variable,
 * defaulting to `Info` if the variable is not set or invalid.
 */
export const setLoggerLevel = Layer.effect(
	References.MinimumLogLevel,
	Config.withDefault(Config.String('STUDIOCMS_LOGLEVEL'), 'info').pipe(
		Effect.catchTag('ConfigError', () => Effect.succeed('info')),
		Effect.map(parseLogLevel)
	)
);

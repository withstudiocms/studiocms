import { Effect } from 'effect';
import nodemailer from 'nodemailer';
import { SMTPService, TransportConfig } from '../src/smtp';

console.log('SMTP Scratch Pad, Should log the preview URL of the sent email...\n');

const testAccount = await nodemailer.createTestAccount();

const testConfig = TransportConfig({
	transport: {
		host: testAccount.smtp.host,
		port: testAccount.smtp.port,
		secure: testAccount.smtp.secure,
		auth: {
			user: testAccount.user,
			pass: testAccount.pass,
		},
	},
});

const program = Effect.gen(function* () {
	const service = yield* SMTPService;

	const isVerified = yield* service.verifyTransport();

	const mailResult = yield* service.sendMail({
		from: testAccount.user,
		to: 'test@example.com',
		subject: 'Integration Test',
		text: 'End-to-end test email',
	});

	const previewUrl = nodemailer.getTestMessageUrl(mailResult);

	const version = yield* service.getVersionString();

	return {
		verified: isVerified,
		sent: !!mailResult.messageId,
		version,
		previewUrl,
	};
});

const runnable = Effect.provide(program, SMTPService.Make(testConfig));

const result = await Effect.runPromise(runnable);

const previewUrl = result.previewUrl;

console.log(`Preview URL: ${previewUrl}`);

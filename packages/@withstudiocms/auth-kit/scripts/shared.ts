import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { get } from 'node:https';
import { dirname } from 'node:path';

/**
 * Utility class to generate TypeScript files from remote list content.
 * Downloads the content from the specified URL, processes it, and writes
 * the resulting TypeScript code to the specified output path.
 */
export class ListGenerator {
	private sourceUrl: string;
	private outputPath: string;

	private extraStubCode: string | undefined;

	constructor(sourceUrl: string, outputPath: string) {
		this.sourceUrl = sourceUrl;
		this.outputPath = outputPath;
	}

	private async downloadContent(url: string): Promise<string> {
		return new Promise((resolve, reject) => {
			get(url, (response) => {
				if (response.statusCode !== 200) {
					reject(new Error(`HTTP ${response.statusCode}: ${response.statusMessage}`));
					return;
				}

				let data = '';
				response.on('data', (chunk) => {
					data += chunk;
				});

				response.on('end', () => {
					resolve(data);
				});
			}).on('error', (error) => {
				reject(error);
			});
		});
	}

	/**
	 * Appends extra stub code to be included in the generated TypeScript file.
	 * @param content - The stub code to append
	 *
	 * If you need to reference the exported list, you can do so within this stub code using the `list` variable.
	 */
	public appendStub(content: string) {
		this.extraStubCode = content;
	}

	private generateTypeScriptCode(content: string): string {
		const lines = content
			.split('\n')
			.map((line) => line.trim())
			.filter((line) => line && !line.startsWith('#')) // Remove empty lines and comments
			.sort(); // Sort alphabetically for consistency

		const timestamp = new Date().toISOString();

		return `// Generated on ${timestamp}
// Source: ${this.sourceUrl}

export const list = new Set<String>([${lines.map((line) => `  "${JSON.stringify(line)}"`).join(',\n')}]);
export default list;

${this.extraStubCode ?? ''}`;
	}

	/**
	 * Generates the TypeScript code for the list, including any extra stub code.
	 * @param content - The raw content of the list
	 * @returns The generated TypeScript code as a string
	 */
	public async generateList() {
		try {
			console.log('📥 Downloading list...');
			const content = await this.downloadContent(this.sourceUrl);

			console.log('🔄 Processing list...');
			const tsCode = this.generateTypeScriptCode(content);

			console.log(`💾 Writing to ${this.outputPath}...`);

			// check if file exists and create directory if needed
			const dir = dirname(this.outputPath);
			if (!existsSync(dir)) {
				mkdirSync(dir, { recursive: true });
			}

			writeFileSync(this.outputPath, tsCode, 'utf8');

			const lineCount = content
				.split('\n')
				.filter((line) => line.trim() && !line.startsWith('#')).length;
			console.log(`✅ Successfully updated ${this.outputPath} with ${lineCount} entries`);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			console.error(`❌ Error updating list for ${this.outputPath}:`, message);
			process.exit(1);
		}
	}
}

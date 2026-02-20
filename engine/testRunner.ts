import { exec } from 'child_process';
import util from 'util';
import fs from 'fs';
import path from 'path';

const execAsync = util.promisify(exec);

export interface RunnerResult {
    stdout: string;
    stderr: string;
}

export async function runTests(projectPath: string): Promise<RunnerResult> {
    try {
        const { stdout, stderr } = await execAsync(
            'npx vitest run --coverage --reporter=json',
            { cwd: projectPath }
        );
        return { stdout, stderr };
    } catch (error: any) {
        return {
            stdout: error.stdout || '',
            stderr: error.stderr || error.message || '',
        };
    }
}

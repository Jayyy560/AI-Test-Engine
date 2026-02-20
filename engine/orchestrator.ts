import * as fs from 'fs';
import * as path from 'path';
import AdmZip from 'adm-zip';
import { extractFunctions } from './analyzer';
import { generateTest } from './testGenerator';
import { runTests } from './testRunner';
import { parseResults } from './coverageService';
import { EngineResult } from './types';

function findSourceFiles(dir: string, fileList: string[] = []): string[] {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const filePath = path.join(dir, file);
        if (fs.statSync(filePath).isDirectory()) {
            if (['node_modules', 'dist', 'build', '__generated_tests__', '.git'].includes(file)) continue;
            findSourceFiles(filePath, fileList);
        } else {
            if (/\.(ts|js)$/.test(file) && !/\.(test|spec)\.(ts|js)$/.test(file)) {
                fileList.push(filePath);
            }
        }
    }
    return fileList;
}

function findPackageJsonDir(dir: string): string | null {
    const p = path.join(dir, 'package.json');
    if (fs.existsSync(p)) return dir;

    const dirs = fs.readdirSync(dir).filter(f => {
        const fullPath = path.join(dir, f);
        return fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory();
    });

    for (const d of dirs) {
        if (['node_modules', '__MACOSX'].includes(d)) continue;
        const found = findPackageJsonDir(path.join(dir, d));
        if (found) return found;
    }
    return null;
}

export async function runEngine(inputPath: string): Promise<EngineResult> {
    const tstamp = Date.now().toString();
    const workDir = path.join('/tmp', 'ai-test-engine', tstamp);
    fs.mkdirSync(workDir, { recursive: true });

    let actualProjectRoot = '';

    try {
        const stat = fs.statSync(inputPath);
        if (stat.isFile() && inputPath.endsWith('.zip')) {
            const zip = new AdmZip(inputPath);
            zip.extractAllTo(workDir, true);
        } else if (stat.isDirectory()) {
            // Just copy the whole folder to temp to avoid messing up the original
            fs.cpSync(inputPath, workDir, { recursive: true });
        } else {
            throw new Error('Invalid input path. Must be a directory or ZIP file.');
        }

        const pkgDir = findPackageJsonDir(workDir);
        if (!pkgDir) {
            throw new Error('package.json not found in the provided project.');
        }
        actualProjectRoot = pkgDir;

        const pkgJsonPath = path.join(actualProjectRoot, 'package.json');
        let pkgJson: any;
        try {
            pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
        } catch {
            throw new Error('Invalid package.json file.');
        }

        const isVitest = pkgJson.devDependencies?.vitest || pkgJson.dependencies?.vitest;
        if (!isVitest) {
            throw new Error('Vitest is not installed in the project. package.json must specify Vitest.');
        }

        // Since we copied to a fresh temp dir, we might need to npm install to make vitest and typescript work locally.
        // The instructions said "Extract the project... Run npx vitest"
        // So we'll run `npm install` just in case, unless node_modules happens to exist.
        if (!fs.existsSync(path.join(actualProjectRoot, 'node_modules'))) {
            const { execSync } = require('child_process');
            // Adding --no-audit to speed it up. If it's pure logic, maybe it won't matter, but vitest plugins might fail without it.
            execSync('npm install --no-audit --no-fund', { cwd: actualProjectRoot, stdio: 'pipe' });
        }

        const sourceFiles = findSourceFiles(actualProjectRoot);

        // Extract functions and generate tests
        for (const file of sourceFiles) {
            const funcs = extractFunctions(file);
            for (const fn of funcs) {
                if (!fn.name || fn.name === 'anonymous') continue; // We need a valid name to test

                await generateTest(fn.code, fn.name, fn.filePath, actualProjectRoot);
            }
        }

        // Run tests
        const testResult = await runTests(actualProjectRoot);

        // Parse coverage and test outcomes
        const finalData = parseResults(testResult.stdout, actualProjectRoot);

        // If there were explicit runner errors in stderr, grab them
        if (testResult.stderr) {
            finalData.logs.push('STDERR:', ...testResult.stderr.split('\n').slice(0, 50));
        }

        return finalData;

    } finally {
        // Clean up temporary workspace
        try {
            if (fs.existsSync(workDir)) {
                fs.rmSync(workDir, { recursive: true, force: true });
            }
        } catch (e) {
            console.error('Failed to clean up temp dir:', e);
        }
    }
}

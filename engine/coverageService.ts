import * as fs from 'fs';
import * as path from 'path';
import { EngineResult } from './types';

export function parseResults(stdout: string, projectRoot: string): EngineResult {
    const result: EngineResult = {
        coverage: 0,
        totalTests: 0,
        passed: 0,
        failed: 0,
        logs: [],
    };

    try {
        // Vitest outputs the JSON test report to stdout.
        // However, stdout might contain other logs before the JSON starts.
        // Try to extract the JSON part.
        const jsonMatch = stdout.match(/\{[\s\S]*"numTotalTestSuites"[\s\S]*\}$/);
        let vitestJson: any = null;

        if (jsonMatch) {
            vitestJson = JSON.parse(jsonMatch[0]);
        } else {
            // Fallback JSON parsing
            const lines = stdout.split('\n');
            for (let line of lines) {
                if (line.trim().startsWith('{') && line.includes('"testResults"')) {
                    try {
                        vitestJson = JSON.parse(line.trim());
                        break;
                    } catch (e) { }
                }
            }
        }

        if (!vitestJson) {
            // Attempt generic parse
            try {
                const firstParen = stdout.indexOf('{');
                const lastParen = stdout.lastIndexOf('}');
                if (firstParen >= 0 && lastParen > firstParen) {
                    vitestJson = JSON.parse(stdout.substring(firstParen, lastParen + 1));
                }
            } catch (e) { }
        }

        if (vitestJson) {
            result.totalTests = vitestJson.numTotalTests || 0;
            result.passed = vitestJson.numPassedTests || 0;
            result.failed = vitestJson.numFailedTests || 0;
        } else {
            result.logs.push('Could not parse Vitest test result JSON from stdout.');
        }

        // Try finding the coverage summary JSON in the coverage folder
        const coverageSummaryPath = path.join(projectRoot, 'coverage', 'coverage-summary.json');
        if (fs.existsSync(coverageSummaryPath)) {
            const covData = JSON.parse(fs.readFileSync(coverageSummaryPath, 'utf8'));
            if (covData && covData.total && covData.total.lines) {
                result.coverage = covData.total.lines.pct || 0;
            }
        } else {
            // If summary is absent, try coverage-final.json or guess from stdout
            result.logs.push('Coverage summary JSON file not found in coverage/ directory.');
        }
    } catch (error: any) {
        result.logs.push(`Error parsing results: ${error.message}`);
    }

    // Also include raw stdout in logs for debugging
    result.logs.push(...stdout.split('\n').slice(0, 100)); // limit log lines

    return result;
}

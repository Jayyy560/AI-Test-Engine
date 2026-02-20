import * as fs from 'fs';
import * as path from 'path';

export async function generateTest(
    functionCode: string,
    functionName: string,
    filePath: string,
    projectRoot: string
): Promise<void> {
    const generatedTestsDir = path.join(projectRoot, '__generated_tests__');
    if (!fs.existsSync(generatedTestsDir)) {
        fs.mkdirSync(generatedTestsDir, { recursive: true });
    }

    let importPath = path.relative(generatedTestsDir, filePath).replace(/\\/g, '/');
    importPath = importPath.replace(/\.[tj]s$/, '');
    if (!importPath.startsWith('.')) {
        importPath = `./${importPath}`;
    }

    const prompt = `
You are an expert TypeScript developer writing Vitest tests.
Write tests for the following function.
Rules:
- Output only valid TypeScript test code.
- Provide no explanations.
- Provide no markdown formatting (No \`\`\`typescript tags).
- Use Vitest syntax (import { describe, it, expect } from 'vitest').
- Include at least one normal case and one edge case.
- You MUST import the function using this relative path: import { ${functionName} } from '${importPath}';

Original File Path: ${filePath}
Function Name: ${functionName}
Function Code:
${functionCode}
  `.trim();

    // Prefer OpenAI compatible API via process.env
    const OPENAI_URL = process.env.LLAMA_API_URL || 'http://localhost:11434/v1/chat/completions';
    const apiKey = process.env.LLAMA_API_KEY || 'dummy';
    const modelName = process.env.LLAMA_MODEL || 'llama3:latest';

    const body = {
        model: modelName,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1
    };

    let testCode = '';

    try {
        const response = await fetch(OPENAI_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            const txt = await response.text();
            console.error('LLM API Error:', txt);
            return;
        }

        const data = await response.json();
        if (!data.choices || data.choices.length === 0) {
            console.error('No choices returned from LLM');
            return;
        }
        testCode = data.choices[0].message.content.trim();
    } catch (err) {
        console.error('Failed to generate test with LLM:', err);
        return;
    }

    // Strip markdown code blocks just in case the LLM disobeys the prompt rules
    if (testCode.startsWith('```')) {
        const lines = testCode.split('\n');
        if (lines[0].startsWith('```')) lines.shift();
        if (lines[lines.length - 1].startsWith('```')) lines.pop();
        testCode = lines.join('\n').trim();
    }

    const testFilePath = path.join(generatedTestsDir, `${functionName}.test.ts`);
    fs.writeFileSync(testFilePath, testCode, 'utf-8');
}

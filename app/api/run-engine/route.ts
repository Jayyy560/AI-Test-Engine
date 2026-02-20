import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { runEngine } from '../../../engine/orchestrator';

export const maxDuration = 300; // Allow 5 minutes execution time for Vercel if needed
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const zipFile = formData.get('zip') as File;

        let inputPath = '';

        if (zipFile && typeof zipFile === 'object' && zipFile.name) {
            const bytes = await zipFile.arrayBuffer();
            const buffer = Buffer.from(bytes);
            // We need a unique temp path
            const tempZipPath = path.join(os.tmpdir(), `upload-${Date.now()}.zip`);
            fs.writeFileSync(tempZipPath, buffer);
            inputPath = tempZipPath;
        } else {
            const files = formData.getAll('files') as File[];
            const paths = formData.getAll('paths') as string[];
            if (files.length > 0 && typeof files[0] === 'object') {
                const tempDir = path.join(os.tmpdir(), `upload-dir-${Date.now()}`);
                fs.mkdirSync(tempDir, { recursive: true });
                for (let i = 0; i < files.length; i++) {
                    const file = files[i];
                    const relativePath = paths[i] || file.name;
                    const destPath = path.join(tempDir, relativePath);
                    fs.mkdirSync(path.dirname(destPath), { recursive: true });
                    const bytes = await file.arrayBuffer();
                    fs.writeFileSync(destPath, Buffer.from(bytes));
                }
                inputPath = tempDir;
            }
        }

        if (!inputPath) {
            return NextResponse.json({ error: 'No valid input provided. Please upload a ZIP or Folder.' }, { status: 400 });
        }

        const result = await runEngine(inputPath);
        return NextResponse.json(result);

    } catch (error: any) {
        console.error('API Error:', error);

        // Return a better structured error response
        const errorMessage = error?.message || (typeof error === 'string' ? error : 'An unknown server error occurred');
        const errorStack = error?.stack || '';

        return NextResponse.json({
            error: errorMessage,
            stack: errorStack,
            details: String(error)
        }, { status: 500 });
    }
}

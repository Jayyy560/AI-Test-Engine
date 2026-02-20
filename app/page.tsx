'use client';
import { useState } from 'react';

export default function Home() {
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<any>(null);
    const [error, setError] = useState('');

    const handleZipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.length) return;
        const file = e.target.files[0];
        const formData = new FormData();
        formData.append('zip', file);
        await submitJob(formData);
    };

    const handleFolderUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.length) return;
        const files = Array.from(e.target.files);
        const formData = new FormData();

        for (const file of files) {
            const path = file.webkitRelativePath || file.name;
            // Skip irrelevant large folders to save time and memory
            if (path.includes('/node_modules/') || path.includes('/.git/') || path.includes('/dist/') || path.includes('/build/')) continue;
            formData.append('files', file);
            formData.append('paths', path);
        }
        await submitJob(formData);
    };

    const submitJob = async (formData: FormData) => {
        setLoading(true);
        setError('');
        setResult(null);
        try {
            const res = await fetch('/api/run-engine', { method: 'POST', body: formData });
            const data = await res.json().catch(() => ({ error: 'Failed to parse JSON response (Server might have crashed)' }));
            if (!res.ok) {
                console.error('API Error Response:', data);
                if (data.stack) console.error('API Stack Trace:', data.stack);
                throw new Error(`${data.error || 'Unknown error'}\n${data.details ? `\nDetails: ${data.details}` : ''}`);
            }
            setResult(data);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ padding: 40, fontFamily: 'sans-serif', maxWidth: 800, margin: '0 auto' }}>
            <h1 style={{ borderBottom: '1px solid #eee', paddingBottom: 10 }}>Autonomous AI Test Engine</h1>

            <div style={{ marginTop: 20, padding: 20, background: '#f9f9f9', borderRadius: 8 }}>
                <h3>1. Upload a ZIP file</h3>
                <input type="file" accept=".zip" onChange={handleZipUpload} disabled={loading} style={{ display: 'block', marginTop: 10 }} />
            </div>

            <div style={{ marginTop: 20, padding: 20, background: '#f9f9f9', borderRadius: 8 }}>
                <h3>2. OR Select a Local Folder</h3>
                <input
                    type="file"
                    // @ts-ignore - React types might not fully support webkitdirectory yet
                    webkitdirectory="true"
                    directory="true"
                    onChange={handleFolderUpload}
                    disabled={loading}
                    style={{ display: 'block', marginTop: 10 }}
                />
                <small style={{ color: '#666', marginTop: 5, display: 'block' }}>
                    Your browser might prompt you to allow reading files. Large folders (excluding node_modules) may take a moment to upload.
                </small>
            </div>

            {loading && (
                <div style={{ marginTop: 20, padding: 15, background: '#e6f7ff', border: '1px solid #91d5ff', borderRadius: 4, color: '#0050b3' }}>
                    Running the AI Engine (analyzing code, generating tests, checking coverage). This might take a few minutes...
                </div>
            )}

            {error && (
                <div style={{ marginTop: 20, padding: 15, background: '#fff2f0', border: '1px solid #ffccc7', borderRadius: 4, color: '#cf1322' }}>
                    <strong>Error:</strong> {error}
                </div>
            )}

            {result && (
                <div style={{ marginTop: 30 }}>
                    <h2 style={{ borderBottom: '1px solid #eee', paddingBottom: 10 }}>Results</h2>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 15, marginTop: 20, marginBottom: 20 }}>
                        <div style={{ padding: 15, background: '#f6ffed', border: '1px solid #b7eb8f', borderRadius: 8, textAlign: 'center' }}>
                            <div style={{ fontSize: 12, color: '#52c41a', fontWeight: 'bold' }}>COVERAGE</div>
                            <div style={{ fontSize: 24 }}>{result.coverage}%</div>
                        </div>
                        <div style={{ padding: 15, background: '#e6f7ff', border: '1px solid #91d5ff', borderRadius: 8, textAlign: 'center' }}>
                            <div style={{ fontSize: 12, color: '#1890ff', fontWeight: 'bold' }}>TOTAL TESTS</div>
                            <div style={{ fontSize: 24 }}>{result.totalTests}</div>
                        </div>
                        <div style={{ padding: 15, background: '#f6ffed', border: '1px solid #b7eb8f', borderRadius: 8, textAlign: 'center' }}>
                            <div style={{ fontSize: 12, color: '#52c41a', fontWeight: 'bold' }}>PASSED</div>
                            <div style={{ fontSize: 24, color: '#52c41a' }}>{result.passed}</div>
                        </div>
                        <div style={{ padding: 15, background: '#fff2f0', border: '1px solid #ffccc7', borderRadius: 8, textAlign: 'center' }}>
                            <div style={{ fontSize: 12, color: '#f5222d', fontWeight: 'bold' }}>FAILED</div>
                            <div style={{ fontSize: 24, color: '#f5222d' }}>{result.failed}</div>
                        </div>
                    </div>

                    <h3 style={{ marginTop: 30 }}>Logs</h3>
                    <div style={{
                        background: '#1e1e1e',
                        color: '#d4d4d4',
                        padding: 15,
                        borderRadius: 8,
                        overflowX: 'auto',
                        maxHeight: 400,
                        overflowY: 'auto',
                        fontFamily: 'monospace',
                        whiteSpace: 'pre-wrap',
                        fontSize: 13
                    }}>
                        {result.logs?.length ? result.logs.join('\n') : 'No logs available.'}
                    </div>
                </div>
            )}
        </div>
    );
}

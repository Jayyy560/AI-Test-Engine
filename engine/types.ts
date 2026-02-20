export interface EngineResult {
  coverage: number;
  totalTests: number;
  passed: number;
  failed: number;
  logs: string[];
}

export interface ExtractedFunction {
  name: string;
  code: string;
  filePath: string;
}

export interface FunctionAnalysisResult {
  functions: ExtractedFunction[];
}

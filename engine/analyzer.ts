import * as ts from 'typescript';
import * as fs from 'fs';
import { ExtractedFunction } from './types';

export function extractFunctions(filePath: string): ExtractedFunction[] {
    const code = fs.readFileSync(filePath, 'utf-8');
    const sourceFile = ts.createSourceFile(
        filePath,
        code,
        ts.ScriptTarget.Latest,
        true
    );

    const functions: ExtractedFunction[] = [];

    function visit(node: ts.Node) {
        if (
            ts.isFunctionDeclaration(node) ||
            ts.isArrowFunction(node) ||
            ts.isFunctionExpression(node)
        ) {
            // Check if it's exported
            let isExported = false;
            if (ts.canHaveModifiers(node) && ts.getModifiers(node)) {
                isExported = ts.getModifiers(node)!.some(
                    (m) => m.kind === ts.SyntaxKind.ExportKeyword
                );
            } else if (
                node.parent &&
                ts.canHaveModifiers(node.parent) &&
                ts.getModifiers(node.parent) &&
                ts.isFunctionDeclaration(node)
            ) {
                isExported = ts.getModifiers(node.parent)!.some(
                    (m) => m.kind === ts.SyntaxKind.ExportKeyword
                );
            }

            let parentIsExported = false;
            let name = '';

            if (ts.isFunctionDeclaration(node)) {
                name = node.name?.text || 'anonymous';
                parentIsExported = isExported;
            } else {
                // For Arrow/FunctionExpression, the parent is usually a VariableDeclaration
                if (ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)) {
                    name = node.parent.name.text;
                    // The export modifier is on the VariableStatement
                    if (node.parent.parent && node.parent.parent.parent && ts.isVariableStatement(node.parent.parent.parent)) {
                        const varStmt = node.parent.parent.parent;
                        if (ts.canHaveModifiers(varStmt) && ts.getModifiers(varStmt)) {
                            parentIsExported = ts.getModifiers(varStmt)!.some(
                                (m) => m.kind === ts.SyntaxKind.ExportKeyword
                            );
                        }
                    }
                }
            }

            const finalIsExported = isExported || parentIsExported;

            if (finalIsExported) {
                let textToPrint = node.getText(sourceFile);
                if (!ts.isFunctionDeclaration(node) && node.parent && node.parent.parent && node.parent.parent.parent) {
                    textToPrint = node.parent.parent.parent.getText(sourceFile);
                }

                functions.push({
                    name,
                    code: textToPrint,
                    filePath,
                });
            }
        }
        ts.forEachChild(node, visit);
    }

    visit(sourceFile);
    return functions;
}

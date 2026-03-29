import toJsonSchema = require('to-json-schema');
import * as vscode from 'vscode';
import * as path from 'path';

/**
 * Schema 生成配置选项
 */
export interface SchemaGenOptions {
    requiredByDefault?: boolean;
    detectEnums?: boolean;
    addTitles?: boolean;
}

/**
 * 为 JSON 文件生成 Schema
 */
export async function generateSchemaForJson(
    jsonFilePath: string,
    options: SchemaGenOptions = {}
): Promise<string | undefined> {
    try {
        const fileUri = vscode.Uri.file(jsonFilePath);
        const content = await vscode.workspace.fs.readFile(fileUri);
        const jsonData = JSON.parse(new TextDecoder().decode(content));
        const schema = generateSchema(jsonData, options);

        const parsedPath = path.parse(jsonFilePath);
        const schemaFileName = `${parsedPath.name}.schema.json`;
        const schemaFilePath = path.join(parsedPath.dir, schemaFileName);
        const schemaUri = vscode.Uri.file(schemaFilePath);

        const schemaContent = new TextEncoder().encode(JSON.stringify(schema, null, 2));
        await vscode.workspace.fs.writeFile(schemaUri, schemaContent);

        vscode.window.showInformationMessage(
            `Schema generated: ${schemaFileName}`,
            'Open Schema'
        ).then(selection => {
            if (selection === 'Open Schema') {
                vscode.workspace.openTextDocument(schemaFilePath).then(doc => {
                    vscode.window.showTextDocument(doc);
                });
            }
        });

        return schemaFilePath;
    } catch (error) {
        vscode.window.showErrorMessage(`Failed to generate schema: ${error}`);
        return undefined;
    }
}

/**
 * 从 JSON 数据生成 Schema
 */
export function generateSchema(data: any, options: SchemaGenOptions = {}): any {
    const { requiredByDefault = true, addTitles = true } = options;

    const baseSchema = toJsonSchema(data, {
        objects: {},
        arrays: { mode: 'tuple' }
    });

    const processedSchema = postProcessSchema(baseSchema, data, addTitles);

    const schema: any = {
        $schema: 'http://json-schema.org/draft-07/schema#',
        ...processedSchema
    };

    if (requiredByDefault && schema.type === 'object' && schema.properties) {
        schema.required = Object.keys(schema.properties);
    }

    return schema;
}

/**
 * 后处理 Schema
 */
function postProcessSchema(schema: any, data: any, addTitles: boolean): any {
    const result = JSON.parse(JSON.stringify(schema));
    
    function processNode(node: any, nodeData: any, key?: string) {
        if (!node || typeof node !== 'object') return;

        if (addTitles && key && !node.title) {
            node.title = key;
        }

        if (node.type === 'string' && typeof nodeData === 'string') {
            const format = detectStringFormat(nodeData);
            if (format) {
                node.format = format;
            }
        }

        if (node.type === 'object' && node.properties && nodeData && typeof nodeData === 'object') {
            for (const [propKey, propSchema] of Object.entries(node.properties)) {
                if (typeof propSchema === 'object' && propSchema !== null) {
                    processNode(propSchema, nodeData[propKey], propKey);
                }
            }
        }

        if (node.type === 'array' && node.items && Array.isArray(nodeData) && nodeData.length > 0) {
            // 处理 tuple 模式（items 是数组）
            if (Array.isArray(node.items)) {
                // 检查是否所有元素都是对象类型
                const allObjects = node.items.every((item: any) => item.type === 'object');
                if (allObjects && !node.format) {
                    node.format = 'table';
                }
                
                // 处理每个元素
                node.items.forEach((item: any, index: number) => {
                    processNode(item, nodeData[index]);
                });
            } else {
                // 单一类型模式
                if (node.items.type === 'object' && !node.format) {
                    node.format = 'table';
                }
                processNode(node.items, nodeData[0]);
            }
        }
    }

    processNode(result, data);
    return result;
}

/**
 * 检测字符串格式
 */
function detectStringFormat(value: string): string | undefined {
    // 颜色
    if (/^#[0-9A-Fa-f]{3,8}$/.test(value) || /^(rgb|hsl)a?\s*\([^)]+\)$/i.test(value)) {
        return 'color';
    }

    // 日期
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return 'date';
    }

    // 日期时间
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
        return 'date-time';
    }

    // 时间
    if (/^\d{2}:\d{2}:\d{2}/.test(value)) {
        return 'time';
    }

    // 邮箱
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return 'email';
    }

    // URL
    if (/^https?:\/\/.+/.test(value)) {
        return 'uri';
    }

    return undefined;
}

/**
 * 查找关联的 Schema 文件
 */
export async function findAssociatedSchema(jsonFilePath: string): Promise<string | undefined> {
    const parsedPath = path.parse(jsonFilePath);
    const schemaFilePath = path.join(parsedPath.dir, `${parsedPath.name}.schema.json`);
    
    try {
        await vscode.workspace.fs.stat(vscode.Uri.file(schemaFilePath));
        return schemaFilePath;
    } catch {
        return undefined;
    }
}

/**
 * 加载 Schema 文件
 */
export async function loadSchema(schemaFilePath: string): Promise<any> {
    const fileUri = vscode.Uri.file(schemaFilePath);
    const content = await vscode.workspace.fs.readFile(fileUri);
    return JSON.parse(new TextDecoder().decode(content));
}

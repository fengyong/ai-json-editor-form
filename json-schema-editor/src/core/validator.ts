/**
 * JSON Schema 验证器 - 基于 Ajv
 * 提供实时数据验证和错误提示
 * 
 * @author Kimi
 * @reviewer qoder
 */

import Ajv, { ErrorObject, ValidateFunction } from 'ajv';
import * as vscode from 'vscode';

// 单例 Ajv 实例
let ajvInstance: Ajv | null = null;

// 编译后的 Schema 缓存
const validateCache = new Map<string, ValidateFunction>();

/**
 * 获取或创建 Ajv 实例
 */
function getAjv(): Ajv {
    if (!ajvInstance) {
        ajvInstance = new Ajv({
            allErrors: true,           // 收集所有错误，不只是第一个
            strict: false,             // 允许非标准关键字
            validateFormats: true,     // 验证 format
            validateSchema: true,      // 验证 Schema 本身
        });
        
        // 添加常用 format
        ajvInstance.addFormat('color', /^#[0-9A-Fa-f]{3,8}$|^(rgb|hsl)a?\s*\(/);
    }
    return ajvInstance;
}

/**
 * 验证结果接口
 */
export interface ValidationResult {
    valid: boolean;
    errors: ValidationError[];
}

/**
 * 验证错误接口
 */
export interface ValidationError {
    path: string;
    message: string;
    keyword: string;
    params?: any;
}

/**
 * 验证数据是否符合 Schema
 * @param data 要验证的数据
 * @param schema JSON Schema
 * @returns 验证结果
 */
export function validateData(data: any, schema: any): ValidationResult {
    try {
        const ajv = getAjv();
        
        // 生成 Schema 指纹用于缓存
        const schemaKey = JSON.stringify(schema);
        
        // 获取或编译验证函数
        let validate = validateCache.get(schemaKey);
        if (!validate) {
            validate = ajv.compile(schema);
            validateCache.set(schemaKey, validate);
        }
        
        // 执行验证
        const valid = validate(data);
        
        if (valid) {
            return { valid: true, errors: [] };
        }
        
        // 转换错误格式
        const errors = (validate.errors || []).map(convertAjvError);
        return { valid: false, errors };
        
    } catch (error) {
        // Schema 编译错误
        return {
            valid: false,
            errors: [{
                path: '',
                message: `Schema 错误: ${error}`,
                keyword: 'schema'
            }]
        };
    }
}

/**
 * 将 Ajv 错误转换为友好格式
 */
function convertAjvError(error: ErrorObject): ValidationError {
    const path = error.instancePath
        ? error.instancePath.slice(1).replace(/\//g, '.')
        : 'root';
    
    let message = error.message || '验证失败';
    
    // 优化常见错误的提示
    switch (error.keyword) {
        case 'required':
            message = `缺少必填字段: ${error.params?.missingProperty}`;
            break;
        case 'type':
            message = `类型错误，期望: ${error.params?.type}，实际: ${typeof error.data}`;
            break;
        case 'enum':
            message = `值必须在 [${error.params?.allowedValues?.join(', ')}] 中`;
            break;
        case 'minimum':
            message = `最小值为 ${error.params?.limit}`;
            break;
        case 'maximum':
            message = `最大值为 ${error.params?.limit}`;
            break;
        case 'minLength':
            message = `最少 ${error.params?.limit} 个字符`;
            break;
        case 'maxLength':
            message = `最多 ${error.params?.limit} 个字符`;
            break;
        case 'format':
            message = `格式错误，期望: ${error.params?.format}`;
            break;
        case 'additionalProperties':
            message = `不允许额外的字段: ${error.params?.additionalProperty}`;
            break;
    }
    
    return {
        path,
        message,
        keyword: error.keyword,
        params: error.params
    };
}

/**
 * 验证单个字段
 * @param value 字段值
 * @param propertySchema 字段 Schema
 * @returns 验证结果
 */
export function validateField(value: any, propertySchema: any): ValidationResult {
    // 创建临时 Schema 包装字段
    const tempSchema = {
        type: 'object',
        properties: {
            __field: propertySchema
        },
        required: propertySchema.required ? ['__field'] : []
    };
    
    const result = validateData({ __field: value }, tempSchema);
    
    // 调整路径
    return {
        valid: result.valid,
        errors: result.errors.map(e => ({
            ...e,
            path: e.path.replace(/^root\.__field/, 'root')
        }))
    };
}

/**
 * 获取字段的错误信息
 * @param errors 验证错误列表
 * @param fieldPath 字段路径
 * @returns 错误信息或 null
 */
export function getFieldError(errors: ValidationError[], fieldPath: string): string | null {
    const error = errors.find(e => e.path === fieldPath || e.path.startsWith(fieldPath + '.'));
    return error ? error.message : null;
}

/**
 * 清除验证缓存
 * 在内存紧张时调用
 */
export function clearValidationCache(): void {
    validateCache.clear();
}

/**
 * 获取验证缓存大小
 */
export function getValidationCacheSize(): number {
    return validateCache.size;
}

/**
 * 在 VSCode 中显示验证错误
 * @param result 验证结果
 * @param source 错误来源标识
 */
export function showValidationErrors(result: ValidationResult, source: string = 'JSON'): void {
    if (result.valid) {
        vscode.window.showInformationMessage(`${source} 验证通过 ✓`);
        return;
    }
    
    // 只显示前 5 个错误，避免信息过载
    const errorsToShow = result.errors.slice(0, 5);
    const errorMessages = errorsToShow.map(e => `${e.path}: ${e.message}`).join('\n');
    
    const moreCount = result.errors.length - 5;
    const suffix = moreCount > 0 ? `\n...还有 ${moreCount} 个错误` : '';
    
    vscode.window.showWarningMessage(
        `${source} 验证失败 (${result.errors.length} 个错误)`,
        { detail: errorMessages + suffix, modal: false }
    );
}

/**
 * 验证并显示结果
 * 便捷函数，验证数据并在 UI 显示结果
 */
export async function validateAndNotify(data: any, schema: any, source?: string): Promise<boolean> {
    const result = validateData(data, schema);
    showValidationErrors(result, source);
    return result.valid;
}

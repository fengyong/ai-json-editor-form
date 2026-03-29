/**
 * to-json-schema 浏览器版本
 * 基于 to-json-schema@0.2.5 简化适配
 */

(function(global) {
    'use strict';

    // 工具函数
    function isObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function isArray(value) {
        return Array.isArray(value);
    }

    function getType(value) {
        if (value === null) return 'null';
        if (isArray(value)) return 'array';
        return typeof value;
    }

    // 合并多个 Schema
    function mergeSchemas(schemas) {
        if (schemas.length === 0) return { type: 'string' };
        if (schemas.length === 1) return schemas[0];

        const types = new Set(schemas.map(s => s.type));
        
        if (types.size === 1) {
            const type = Array.from(types)[0];
            
            if (type === 'object') {
                // 合并对象属性
                const allKeys = new Set();
                schemas.forEach(s => {
                    if (s.properties) {
                        Object.keys(s.properties).forEach(k => allKeys.add(k));
                    }
                });

                const mergedProps = {};
                const requiredSet = new Set();

                allKeys.forEach(key => {
                    const keySchemas = schemas
                        .filter(s => s.properties && s.properties[key])
                        .map(s => s.properties[key]);
                    
                    if (keySchemas.length > 0) {
                        mergedProps[key] = mergeSchemas(keySchemas);
                        // 如果所有 schema 都有这个 key，则设为 required
                        if (keySchemas.length === schemas.length) {
                            requiredSet.add(key);
                        }
                    }
                });

                const result = { type: 'object', properties: mergedProps };
                if (requiredSet.size > 0) {
                    result.required = Array.from(requiredSet);
                }
                return result;
            }

            if (type === 'array') {
                // 合并数组 items
                const allItemSchemas = schemas.flatMap(s => {
                    if (s.items) {
                        return isArray(s.items) ? s.items : [s.items];
                    }
                    return [];
                });
                
                if (allItemSchemas.length > 0) {
                    return { 
                        type: 'array', 
                        items: mergeSchemas(allItemSchemas)
                    };
                }
            }

            // 同类型的其他属性合并
            return schemas[0];
        }

        // 不同类型，使用 anyOf
        return { anyOf: Array.from(types).map(t => ({ type: t })) };
    }

    // 检测字符串格式
    function detectStringFormat(value) {
        // 颜色格式
        if (/^#[0-9A-Fa-f]{3,8}$/.test(value) || 
            /^(rgb|hsl)a?\s*\([^)]+\)$/i.test(value)) {
            return 'color';
        }
        
        // 日期格式 YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return 'date';
        }
        
        // 日期时间 ISO 8601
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

        return null;
    }

    // 主要转换函数
    function toJsonSchema(data, options) {
        options = options || {};
        
        const type = getType(data);
        let schema = { type: type };

        switch (type) {
            case 'object':
                if (isObject(data)) {
                    schema.properties = {};
                    const required = [];
                    
                    Object.keys(data).forEach(key => {
                        const value = data[key];
                        let propSchema = toJsonSchema(value, options);
                        
                        // 添加 title
                        if (options.addTitles !== false) {
                            propSchema.title = key;
                        }
                        
                        schema.properties[key] = propSchema;
                        required.push(key);
                    });
                    
                    if (required.length > 0 && options.requiredByDefault !== false) {
                        schema.required = required;
                    }
                }
                break;

            case 'array':
                if (isArray(data)) {
                    if (data.length === 0) {
                        schema.items = { type: 'string' };
                    } else {
                        // 合并所有元素的 schema
                        const itemSchemas = data.map(item => toJsonSchema(item, options));
                        schema.items = mergeSchemas(itemSchemas);
                    }
                }
                break;

            case 'string':
                const format = detectStringFormat(data);
                if (format) {
                    schema.format = format;
                }
                break;

            case 'number':
            case 'integer':
                // 可以在这里添加最小值/最大值检测
                break;
        }

        // 后处理
        if (options.postProcessFnc) {
            schema = options.postProcessFnc(schema, data, function(s, o) { return s; });
        }

        return schema;
    }

    // 暴露到全局
    global.toJsonSchema = toJsonSchema;

})(window);

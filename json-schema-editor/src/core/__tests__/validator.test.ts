/**
 * 验证器单元测试
 * 
 * @author Kimi
 * @reviewer qoder
 */

import {
    validateData,
    validateField,
    getFieldError,
    clearValidationCache,
    getValidationCacheSize,
    ValidationResult
} from '../validator';

describe('Validator', () => {
    beforeEach(() => {
        clearValidationCache();
    });

    describe('validateData', () => {
        it('should validate simple object successfully', () => {
            const schema = {
                type: 'object',
                properties: {
                    name: { type: 'string' },
                    age: { type: 'number' }
                },
                required: ['name']
            };
            const data = { name: 'John', age: 30 };
            
            const result = validateData(data, schema);
            
            expect(result.valid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should detect missing required field', () => {
            const schema = {
                type: 'object',
                properties: {
                    name: { type: 'string' },
                    age: { type: 'number' }
                },
                required: ['name']
            };
            const data = { age: 30 };
            
            const result = validateData(data, schema);
            
            expect(result.valid).toBe(false);
            expect(result.errors).toHaveLength(1);
            expect(result.errors[0].keyword).toBe('required');
        });

        it('should detect type errors', () => {
            const schema = {
                type: 'object',
                properties: {
                    age: { type: 'number' }
                }
            };
            const data = { age: 'thirty' };
            
            const result = validateData(data, schema);
            
            expect(result.valid).toBe(false);
            expect(result.errors[0].keyword).toBe('type');
        });

        it('should validate nested objects', () => {
            const schema = {
                type: 'object',
                properties: {
                    user: {
                        type: 'object',
                        properties: {
                            name: { type: 'string' },
                            email: { type: 'string', format: 'email' }
                        },
                        required: ['name', 'email']
                    }
                }
            };
            const data = {
                user: {
                    name: 'John',
                    email: 'john@example.com'
                }
            };
            
            const result = validateData(data, schema);
            
            expect(result.valid).toBe(true);
        });

        it('should validate arrays', () => {
            const schema = {
                type: 'object',
                properties: {
                    items: {
                        type: 'array',
                        items: { type: 'string' }
                    }
                }
            };
            const data = { items: ['a', 'b', 'c'] };
            
            const result = validateData(data, schema);
            
            expect(result.valid).toBe(true);
        });

        it('should validate enum values', () => {
            const schema = {
                type: 'object',
                properties: {
                    status: {
                        type: 'string',
                        enum: ['active', 'inactive']
                    }
                }
            };
            const data = { status: 'unknown' };
            
            const result = validateData(data, schema);
            
            expect(result.valid).toBe(false);
            expect(result.errors[0].keyword).toBe('enum');
        });

        it('should cache compiled schemas', () => {
            const schema = { type: 'object' };
            const data = {};
            
            validateData(data, schema);
            validateData(data, schema);
            
            expect(getValidationCacheSize()).toBe(1);
        });
    });

    describe('validateField', () => {
        it('should validate a single field', () => {
            const fieldSchema = { type: 'string', minLength: 3 };
            
            const result = validateField('ab', fieldSchema);
            
            expect(result.valid).toBe(false);
            expect(result.errors[0].keyword).toBe('minLength');
        });

        it('should pass valid field', () => {
            const fieldSchema = { type: 'string', minLength: 3 };
            
            const result = validateField('abc', fieldSchema);
            
            expect(result.valid).toBe(true);
        });
    });

    describe('getFieldError', () => {
        it('should return error message for field', () => {
            const errors = [
                { path: 'name', message: 'Name is required', keyword: 'required' },
                { path: 'age', message: 'Age must be a number', keyword: 'type' }
            ];
            
            const error = getFieldError(errors, 'name');
            
            expect(error).toBe('Name is required');
        });

        it('should return null if no error for field', () => {
            const errors = [{ path: 'name', message: 'Name is required', keyword: 'required' }];
            
            const error = getFieldError(errors, 'age');
            
            expect(error).toBeNull();
        });
    });

    describe('complex validation scenarios', () => {
        it('should handle classroom schema validation', () => {
            const schema = {
                type: 'object',
                properties: {
                    className: { type: 'string' },
                    teacher: {
                        type: 'object',
                        properties: {
                            name: { type: 'string' },
                            email: { type: 'string', format: 'email' }
                        }
                    },
                    students: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                name: { type: 'string' },
                                age: { type: 'integer', minimum: 0, maximum: 120 }
                            }
                        }
                    }
                }
            };
            
            const validData = {
                className: 'Class A',
                teacher: {
                    name: 'Teacher Wang',
                    email: 'teacher@example.com'
                },
                students: [
                    { id: '001', name: 'Zhang', age: 18 },
                    { id: '002', name: 'Li', age: 19 }
                ]
            };
            
            const result = validateData(validData, schema);
            expect(result.valid).toBe(true);
        });

        it('should detect invalid email format', () => {
            const schema = {
                type: 'object',
                properties: {
                    email: { type: 'string', format: 'email' }
                }
            };
            
            const result = validateData({ email: 'not-an-email' }, schema);
            expect(result.valid).toBe(false);
        });
    });
});

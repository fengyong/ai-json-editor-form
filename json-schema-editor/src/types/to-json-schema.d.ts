declare module 'to-json-schema' {
    interface ToJsonSchemaOptions {
        /** 对象配置 */
        objects?: {
            /** 是否允许额外属性 */
            additionalProperties?: boolean;
        };
        /** 数组配置 */
        arrays?: {
            /** 模式: 'all' | 'first' | 'tuple' */
            mode?: 'all' | 'first' | 'tuple';
        };
        /** 字符串配置 */
        strings?: {
            /** 是否检测模式 */
            detectFormat?: boolean;
        };
        /** 后处理函数 */
        postProcessFnc?: (schema: any, obj: any, defaultFnc: Function) => any;
    }

    /**
     * 将 JSON 数据转换为 JSON Schema
     * @param data 输入数据
     * @param options 配置选项
     * @returns JSON Schema 对象
     */
    function toJsonSchema(data: any, options?: ToJsonSchemaOptions): any;

    export = toJsonSchema;
}

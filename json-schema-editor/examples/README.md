# 示例文件说明

> *文档由 Kimi 编写，qoder 给予了审核建议*

## 1. person.json - 基础示例
简单的个人信息结构，适合测试基本功能。

## 2. classroom.json + classroom.schema.json - 表格样式示例 ⭐

**核心演示**: 如何将数组渲染成 Excel 风格的表格

### 使用方式

#### 方式 1：使用预定义 Schema（推荐）
1. 右键 `classroom.schema.json` → "Edit with Schema"
2. 选择 "加载现有数据" → 选择 `classroom.json`
3. 查看 `students` 数组以 **表格形式** 展示

#### 方式 2：自动生成 Schema
1. 右键 `classroom.json` → "Generate JSON Schema"
2. 查看生成的 `classroom.schema.json`
3. 注意 `students` 字段自动添加了 `"format": "table"`

### 关键 Schema 配置

```json
{
  "students": {
    "type": "array",
    "format": "table",  // ⭐ 关键！让数组渲染成表格
    "items": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "name": { "type": "string" },
        "gender": { "type": "string", "enum": ["男", "女"] },
        "scores": {
          "type": "object",
          "format": "grid",  // 嵌套 grid 布局
          "properties": {
            "math": { "type": "integer" },
            "chinese": { "type": "integer" },
            "english": { "type": "integer" }
          }
        }
      }
    }
  }
}
```

### 支持的 format 类型

| format | 效果 | 适用场景 |
|--------|------|----------|
| `table` | Excel 表格样式 | 对象数组，需要快速浏览/编辑多行数据 |
| `grid` | 网格布局 | 对象，字段并排显示 |
| `tabs` / `tabs-top` | 标签页 | 对象数组，每个元素内容较多 |

### 如何让自己的 JSON 显示成表格

**方法 1：使用 Schema 文件**
1. 创建 `{filename}.schema.json`
2. 在数组字段添加 `"format": "table"`
3. 右键 Schema 文件 → "Edit with Schema"

**方法 2：自动生成后修改**
1. 右键 JSON → "Generate JSON Schema"
2. 在生成的 Schema 中找到数组字段
3. 手动添加 `"format": "table"`
4. 重新打开编辑器

## 3. app_theme.json - 高级 Schema 示例

演示更多 format 类型：
- `format: grid` - 网格布局
- `format: tabs-top` - 标签页
- `options.grid_columns` - 列宽控制
- `enum` + `enum_titles` - 下拉选项

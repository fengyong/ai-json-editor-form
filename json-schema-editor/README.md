# JSON Schema Editor

🚀 **零配置、最便捷的 JSON 可视化编辑器** | [架构设计](docs/ARCHITECTURE.md) | [快速参考](docs/QUICK_REF.md)

> **v0.1.1 更新**: 已修复 XSS 漏洞，添加 CSP 安全策略，全面异步化

---
*文档由 Kimi 编写，qoder 给予了审核建议*

**JSON 数据 ↔ Schema ↔ 可视化表单** 完整闭环，支持 Excel 风格表格编辑！

---

## ✨ 核心特性

### 1. 双模式架构

| 模式 | 说明 | 适用场景 |
|------|------|----------|
| **自动模式** | JSON → 自动推导 Schema → 表单 | 临时编辑、快速修改 |
| **Schema 模式** | 使用预定义 Schema → 表单 | 规范数据录入、表格样式 |

### 2. Excel 风格表格编辑 ⭐

对象数组可渲染为表格样式，一行一个元素：

```json
{
  "students": [
    { "id": "001", "name": "张三", "score": 95 },
    { "id": "002", "name": "李四", "score": 88 }
  ]
}
```

在 Schema 中设置 `"format": "table"`，students 就会显示为 Excel 表格！

### 3. 智能格式检测

| JSON 值 | 自动识别 | 表单控件 |
|---------|----------|----------|
| `"#ff6b6b"` | color | 🎨 颜色选择器 |
| `"2024-01-15"` | date | 📅 日期选择器 |
| `"user@example.com"` | email | 📧 邮箱输入 |
| `"https://..."` | uri | 🔗 URL 输入 |

### 4. 完全离线

- ✅ 不依赖外部 CDN
- ✅ 内嵌所有资源
- ✅ 体积仅 100KB

---

## 🚀 快速开始

### 安装

```bash
code --install-extension json-schema-editor-0.1.0.vsix
```

### 使用方法

#### 方法 1：剪贴板快速编辑（`Ctrl+Shift+J`）

1. 复制 JSON 到剪贴板
2. 按 `Ctrl+Shift+J`
3. 在表单中修改
4. 点击"复制到剪贴板"或"保存"

#### 方法 2：编辑选中内容（`Ctrl+Shift+E`）

1. 选中 JSON 文本
2. 按 `Ctrl+Shift+E`
3. 修改后自动同步回原文

#### 方法 3：编辑文件

1. 右键 JSON 文件 → "Open Visual Editor"
2. 自动生成 Schema 并打开表单
3. 修改自动保存

#### 方法 4：使用 Schema 规范录入（推荐）

**步骤 1**: 创建 Schema 文件（如 `data.schema.json`）

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "format": "table",
      "items": {
        "type": "object",
        "properties": {
          "name": { "type": "string" },
          "value": { "type": "number" }
        }
      }
    }
  }
}
```

**步骤 2**: 右键 Schema 文件 → "Edit with Schema"

**步骤 3**: 选择"创建新数据"或"加载现有数据"

**步骤 4**: 享受表格样式编辑！

---

## 🛠️ 命令列表

| 命令 | 快捷键 | 说明 |
|------|--------|------|
| Quick Edit from Clipboard | `Ctrl+Shift+J` | 从剪贴板快速编辑 |
| Edit Selected JSON | `Ctrl+Shift+E` | 编辑选中的 JSON |
| New JSON Editor | `Ctrl+Shift+N` | 新建 JSON 编辑器 |
| Open Visual Editor | - | 打开当前文件的表单 |
| Generate JSON Schema | - | 生成 JSON Schema |
| Edit with Schema | - | 使用 Schema 规范编辑 |

---

## 📊 支持的 Schema 格式

### format: table（表格样式）

适用于对象数组，一行一个元素：

```json
{
  "students": {
    "type": "array",
    "format": "table",
    "items": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "name": { "type": "string" },
        "score": { "type": "integer" }
      }
    }
  }
}
```

效果：Excel 风格表格，可添加/删除行，直接编辑单元格。

### format: grid（网格布局）

适用于对象，字段并排显示：

```json
{
  "type": "object",
  "format": "grid",
  "properties": {
    "firstName": { "type": "string", "options": { "grid_columns": 6 } },
    "lastName": { "type": "string", "options": { "grid_columns": 6 } }
  }
}
```

### format: tabs（标签页）

适用于数组元素内容较多时：

```json
{
  "type": "array",
  "format": "tabs-top",
  "items": { "type": "object" }
}
```

---

## 📂 示例文件

| 文件 | 说明 |
|------|------|
| `examples/person.json` | 基础示例：人员信息 |
| `examples/classroom.json` | **表格示例**：班级/学生数据 |
| `examples/classroom.schema.json` | **Schema 示例**：包含 table 格式定义 |
| `examples/app_theme.json` | 高级示例：多种 format 组合 |

### 快速体验表格功能

1. 右键 `examples/classroom.schema.json`
2. 选择 "Edit with Schema"
3. 加载 `examples/classroom.json`
4. 查看 students 的 **Excel 表格样式**

---

## 🏗️ 架构设计

```
输入方式                        处理流程                      输出方式
────────                        ────────                      ────────
                                                                  
剪贴板 (Ctrl+J)    ───────▶    解析 JSON    ───────▶    保存到文件
选中内容 (Ctrl+E)  ───────▶    推断/加载    ───────▶    复制剪贴板
JSON 文件          ───────▶    Schema       ───────▶    下载 JSON
Schema 文件        ───────▶    渲染表单     ───────▶    
                              (Grid/Table/Tabs)
```

### 技术栈

- **TypeScript**: 开发语言
- **VSCode Extension API**: 插件框架
- **to-json-schema**: Schema 自动生成
- **纯 JavaScript 表单生成器**: 内嵌自研，完全离线

---

## 🆚 与竞品对比

| 功能 | JSON Schema Studio | JSON Crack | **我们的插件** |
|------|:------------------:|:----------:|:------------:|
| JSON → Schema | ✅ | ❌ | ✅ |
| 可视化表单编辑 | ❌ | ❌ | ✅ |
| **表格样式 (table)** | ❌ | ❌ | ✅ |
| 离线可用 | ✅ | ✅ | ✅ |

**核心优势**: 唯一支持 Excel 风格表格样式的 JSON 编辑器！

---

## 📝 更新日志

### v0.1.1 (2026-03-29) - 安全修复版
- 🔒 修复 XSS 漏洞 (CSP + 事件委托)
- 🔒 修复同步 I/O 阻塞问题
- 🔒 使用 VSCode 原生对话框替代浏览器 dialog

### v0.1.0 (2026-03-29)
- ✨ 剪贴板快速编辑 (`Ctrl+Shift+J`)
- ✨ 选中编辑 (`Ctrl+Shift+E`)
- ✨ **表格样式支持** (`format: table`)
- ✨ Schema 模式编辑
- ✨ 智能格式检测
- ✨ 完全离线，内嵌所有资源

---

## 📄 许可证

MIT

---

**Enjoy!** 🎉

如有问题或建议，欢迎反馈！

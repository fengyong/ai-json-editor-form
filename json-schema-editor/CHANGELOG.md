# Change Log

All notable changes to the "json-schema-editor" extension will be documented in this file.

> *文档由 Kimi 编写，qoder 给予了审核建议*

## [0.1.1] - 2026-03-29

### 🔒 Security Fixes

#### XSS 漏洞修复 (Critical)
- **问题**: `onclick` 属性注入可导致任意代码执行
- **修复**: 使用 `data-*` 属性 + 事件委托替代内联事件处理器
- **文件**: `formGenerator.ts`, `schemaEditorPanel.ts`

#### Content-Security-Policy (Critical)
- **问题**: Webview 缺少 CSP 策略，允许任意脚本执行
- **修复**: 添加 CSP meta 标签限制资源来源
- **策略**: `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline';`

#### 同步 I/O 阻塞修复 (High)
- **问题**: `fs.*Sync` 阻塞 Extension Host，影响其他扩展
- **修复**: 迁移至 `vscode.workspace.fs` 异步 API
- **文件**: `extension.ts`, `schemaGenerator.ts`, `editorPanel.ts`

### 🛠️ Improvements

#### 架构优化
- `editorPanel.ts`: 异步初始化，避免构造函数中的同步操作
- `schemaGenerator.ts`: `findAssociatedSchema` 和 `loadSchema` 改为异步
- `extension.ts`: 文件读写全面异步化

#### 用户体验
- 删除操作改为 VSCode 原生确认对话框
- 添加字段操作改为 VSCode 输入框

---

## [0.1.0] - 2026-03-29

### ✨ Features

#### Core Features
- **双模式架构**: 自动推导 Schema 模式 + 预定义 Schema 模式
- **Schema 自动生成**: 从 JSON 数据智能推导 Schema，自动识别 color/date/email/uri 格式
- **完全离线**: 内嵌所有资源，不依赖外部 CDN，体积仅 100KB

#### Form Layout Support
- **Grid 布局**: `format: grid`，字段并排显示，支持 `grid_columns` 配置
- **Table 布局**: `format: table`，对象数组渲染为 Excel 风格表格
- **Tabs 布局**: `format: tabs` / `tabs-top`，标签页切换显示

#### Editing Features
- **剪贴板快速编辑** (`Ctrl+Shift+J`): 从剪贴板读取 JSON 直接生成表单
- **选中编辑** (`Ctrl+Shift+E`): 编辑选中的 JSON 片段
- **新建编辑器** (`Ctrl+Shift+N`): 从零创建 JSON，提供常用模板
- **文件编辑**: 右键 JSON 文件直接打开表单编辑器
- **Schema 模式**: 使用预定义 Schema 规范数据录入

#### Data Sync
- **实时双向同步**: 表单修改实时同步到 JSON
- **防抖保存**: 500ms 延迟自动保存
- **多输出方式**: 保存到文件、复制剪贴板、下载 JSON

### 🐛 Bug Fixes
- 修复 CDN 加载失败问题，改为完全内嵌
- 修复 tuple 模式数组处理，正确标记 table 格式
- 修复对象数组表格渲染问题

### 📁 Added
- 新增示例文件:
  - `examples/person.json` - 基础人员信息
  - `examples/classroom.json` - 班级/学生数据（表格示例）
  - `examples/classroom.schema.json` - 手动优化的 Schema（含 table 格式）
  - `examples/app_theme.json` - 高级格式示例
- 新增文档:
  - `examples/README.md` - 示例文件说明

### 🔧 Technical
- 自研纯 JavaScript 表单生成器，替代外部 json-editor CDN
- 支持 postMessage 双向通信
- 支持 VSCode 主题自适应

---

## [0.0.1] - 2026-03-29

### Added
- 🎉 初始版本
- ✨ JSON → Schema 自动生成
- ✨ 基础可视化表单编辑器
- ✨ 文件自动保存

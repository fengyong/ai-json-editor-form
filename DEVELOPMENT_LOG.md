# JSON Schema Editor 开发文档

> **文档版本**: v2.0  
> **最后更新**: 2026-03-29 12:00  
> **项目状态**: ✅ 已完成，已发布 v0.1.0

---

## 1. 项目概述

### 1.1 项目名称与目标

**项目名称**: JSON Schema Editor  
**核心目标**: 实现 **JSON 数据 ↔ Schema ↔ 可视化表单** 的完整闭环编辑体验

**解决的问题**:
- 手动编写 JSON Schema 繁琐易错
- JSON 文件编辑时缺乏直观的表单界面
- 复杂嵌套结构难以直观查看和修改
- 数组数据无法以表格形式高效编辑

### 1.2 核心技术栈

| 技术 | 用途 | 版本 |
|------|------|------|
| TypeScript | 开发语言 | 5.9.3 |
| VSCode Extension API | 插件框架 | 1.110.0 |
| to-json-schema | Schema 自动生成 | 0.2.5 |
| 纯 JavaScript 表单生成器 | 可视化编辑器 | 内嵌自研 |

### 1.3 核心特性

- ✅ **Schema 自动生成**: 从 JSON 数据智能推导 Schema
- ✅ **可视化表单编辑**: 基于 Schema 生成交互式表单
- ✅ **表格样式支持**: 对象数组可渲染为 Excel 风格表格
- ✅ **多格式支持**: 颜色、日期、邮箱等特殊格式自动识别
- ✅ **完全离线**: 不依赖外部 CDN，内嵌所有资源
- ✅ **多种交互方式**: 剪贴板、选中编辑、文件编辑、Schema 模式

---

## 2. 设计方案

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           VSCode Extension Host                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                         Extension Entry                              │   │
│  │                         src/extension.ts                             │   │
│  │  • 命令注册 (9个命令)                                                │   │
│  │  • 生命周期管理                                                      │   │
│  │  • 事件监听                                                          │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│           ┌────────────────────────┼────────────────────────┐               │
│           ▼                        ▼                        ▼               │
│  ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────────┐     │
│  │  Auto Schema    │    │  Manual Schema  │    │  Direct Edit Mode   │     │
│  │     Mode        │    │     Mode        │    │    (No Schema)      │     │
│  │                 │    │                 │    │                     │     │
│  │ JSON → Infer    │    │ Use Existing    │    │ JSON → Default      │     │
│  │   → Form        │    │ Schema → Form   │    │   Schema → Form     │     │
│  └────────┬────────┘    └────────┬────────┘    └──────────┬──────────┘     │
│           │                      │                        │               │
│           └──────────────────────┼────────────────────────┘               │
│                                  ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      Core Services                                   │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐  │   │
│  │  │SchemaGenerator│  │ FileManager  │  │   ConfigManager          │  │   │
│  │  │              │  │              │  │                          │  │   │
│  │  │• inferType() │  │• readFile() │  │• getAutoSave()           │  │   │
│  │  │• mergeSchema()│  │• writeFile()│  │• getDebounceDelay()      │  │   │
│  │  │• postProcess()│  │• watchFile()│  │• getTheme()              │  │   │
│  │  └──────────────┘  └──────────────┘  └──────────────────────────┘  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│                                    ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                     Webview Layer                                    │   │
│  │  ┌──────────────────────┐      ┌──────────────────────────────┐    │   │
│  │  │   FormGenerator      │      │   SchemaEditorPanel          │    │   │
│  │  │   (Auto Schema Mode) │      │   (Manual Schema Mode)       │    │   │
│  │  │                      │      │                              │    │   │
│  │  │ • HTML/CSS/JS 内嵌   │      │ • Grid Layout Support        │    │   │
│  │  │ • 无外部依赖         │      │ • Table Layout Support       │    │   │
│  │  │ • 实时双向同步       │      │ • Tabs Layout Support        │    │   │
│  │  │ • 防抖保存           │      │ • Enum/Format Support        │    │   │
│  │  └──────────────────────┘      └──────────────────────────────┘    │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 数据流图

```
输入阶段                    处理阶段                    输出阶段
──────────                  ──────────                  ──────────
                                                                  
┌─────────────┐            ┌─────────────┐            ┌─────────────┐
│  剪贴板     │───────────▶│  解析 JSON  │───────────▶│  推断 Schema │
│  (Ctrl+J)   │            │             │            │             │
└─────────────┘            └─────────────┘            └──────┬──────┘
                                                             │
┌─────────────┐            ┌─────────────┐                 │
│  选中内容   │───────────▶│  验证格式   │─────────────────┤
│  (Ctrl+E)   │            │             │                 │
└─────────────┘            └─────────────┘                 │
                                                           ▼
┌─────────────┐            ┌─────────────┐            ┌─────────────┐
│  JSON 文件  │───────────▶│  读取文件   │───────────▶│  查找/生成  │
│             │            │             │            │  Schema     │
└─────────────┘            └─────────────┘            └──────┬──────┘
                                                             │
┌─────────────┐            ┌─────────────┐                 │
│  Schema文件 │───────────▶│  解析 Schema│─────────────────┘
│  + 数据文件 │            │             │
└─────────────┘            └─────────────┘

                                    │
                                    ▼
                           ┌─────────────┐
                           │  渲染表单   │
                           │  (Grid/     │
                           │   Table/    │
                           │   Tabs)     │
                           └──────┬──────┘
                                  │
                    ┌─────────────┼─────────────┐
                    ▼             ▼             ▼
             ┌──────────┐  ┌──────────┐  ┌──────────┐
             │ 用户编辑 │  │ 实时验证 │  │ 自动保存 │
             └────┬─────┘  └────┬─────┘  └────┬─────┘
                  │             │             │
                  └─────────────┴─────────────┘
                                │
                                ▼
                         ┌─────────────┐
                         │ 导出数据    │
                         │ • 保存文件  │
                         │ • 复制剪贴板│
                         │ • 下载 JSON │
                         └─────────────┘
```

### 2.3 模块职责

| 模块 | 文件路径 | 核心职责 |
|------|----------|----------|
| **入口模块** | `src/extension.ts` | 注册 9 个命令、状态栏按钮、生命周期管理 |
| **Schema 生成器** | `src/core/schemaGenerator.ts` | JSON → Schema 推导、智能格式检测、table 格式标记 |
| **自动模式编辑器** | `src/webview/editorPanel.ts` | 无 Schema 时的表单生成、基础字段编辑 |
| **Schema 模式编辑器** | `src/webview/schemaEditorPanel.ts` | 基于 Schema 的高级表单、Grid/Table/Tabs 布局 |
| **表单生成器** | `src/webview/formGenerator.ts` | 纯 JS 表单渲染、双向数据绑定、防抖保存 |

### 2.4 关键设计决策

#### 决策 1: 双模式架构

**问题**: 用户有时需要快速编辑（无 Schema），有时需要基于预定义 Schema 编辑  
**方案**: 提供两种模式
- **自动模式**: JSON → 自动推导 Schema → 表单（适合临时编辑）
- **Schema 模式**: 使用预定义 Schema → 表单（适合规范数据录入）

#### 决策 2: 纯 JavaScript 内嵌表单生成器

**问题**: CDN 不可靠，json-editor 外部依赖可能加载失败  
**方案**: 自研纯 JavaScript 表单生成器，完全内嵌到插件中
- 优点: 完全离线、体积可控（约 30KB）、可深度定制
- 缺点: 功能不如专业库丰富（足够满足需求）

#### 决策 3: Tuple 模式数组处理

**问题**: `to-json-schema` 使用 tuple 模式（items 为数组）导致每个元素独立 schema  
**方案**: 后处理检测 tuple 模式，合并为统一 schema，并标记 `format: table`

---

## 3. 使用方法

### 3.1 命令列表

| 命令 | 快捷键 | 功能说明 | 适用场景 |
|------|--------|----------|----------|
| `Quick Edit from Clipboard` | `Ctrl+Shift+J` | 从剪贴板读取 JSON，打开表单 | 临时编辑、快速修改 |
| `Edit Selected JSON` | `Ctrl+Shift+E` | 编辑选中的 JSON 文本 | 修改代码中的 JSON 片段 |
| `New JSON Editor` | `Ctrl+Shift+N` | 新建 JSON，可选择模板 | 从零创建 |
| `Open Visual Editor` | - | 打开当前 JSON 文件的表单 | 文件编辑 |
| `Generate JSON Schema` | - | 为当前 JSON 生成 Schema | 生成 Schema 文件 |
| `Edit with Schema` | - | 使用指定 Schema 编辑数据 | 规范数据录入 |

### 3.2 使用场景详解

#### 场景 1: 临时编辑（剪贴板模式）

**使用步骤**:
1. 复制任意 JSON 到剪贴板
2. 按 `Ctrl+Shift+J`
3. 在表单中修改
4. 点击"复制到剪贴板"或"保存到文件"

**示例数据**:
```json
{
  "name": "张三",
  "age": 25,
  "email": "zhangsan@example.com"
}
```

#### 场景 2: 编辑文件中的 JSON 片段

**使用步骤**:
1. 在编辑器中选中 JSON 文本
2. 按 `Ctrl+Shift+E`
3. 修改后自动同步回原位置

#### 场景 3: 基于 Schema 规范录入数据

**使用步骤**:
1. 准备好 Schema 文件（如 `classroom.schema.json`）
2. 右键 Schema 文件 → "Edit with Schema"
3. 选择"创建新数据"或"加载现有数据"
4. 按 Schema 定义的格式录入

**关键 Schema 配置**:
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

### 3.3 支持的 Schema 格式

| Format | 效果 | 适用场景 |
|--------|------|----------|
| `grid` | 网格布局，字段并排 | 普通对象，空间紧凑 |
| `table` | Excel 表格样式 | 对象数组，多行数据 |
| `tabs` / `tabs-top` | 标签页切换 | 数组元素内容较多 |

### 3.4 智能格式检测

插件会自动识别以下格式并应用相应控件：

| JSON 值示例 | 检测格式 | 表单控件 |
|-------------|----------|----------|
| `"#ff6b6b"` | `color` | 颜色选择器 🎨 |
| `"2024-01-15"` | `date` | 日期选择器 📅 |
| `"user@example.com"` | `email` | 邮箱输入框 📧 |
| `"https://..."` | `uri` | URL 输入框 🔗 |

---

## 4. 示例文件说明

### 4.1 示例文件列表

| 文件 | 类型 | 说明 |
|------|------|------|
| `person.json` | 基础示例 | 简单人员信息，适合入门测试 |
| `classroom.json` | 复杂示例 | 班级/学生/嵌套对象，测试表格功能 |
| `classroom.schema.json` | Schema 示例 | 手动优化的 Schema，包含 table 格式 |
| `app_theme.json` | 高级示例 | 带 format/tabs/grid 的复杂 Schema |

### 4.2 快速测试步骤

**测试 1: 基础功能**
1. 打开 `examples/person.json`
2. 右键 → "Open Visual Editor"
3. 验证：表单正确渲染、可编辑、可保存

**测试 2: 表格功能（重点）**
1. 右键 `examples/classroom.schema.json` → "Edit with Schema"
2. 选择 "加载现有数据" → 选择 `classroom.json`
3. 验证：
   - `students` 显示为 Excel 表格样式
   - 一行一个学生
   - 可点击"添加行"新增
   - 可直接在表格单元格编辑

**测试 3: Schema 自动生成**
1. 右键 `examples/classroom.json` → "Generate JSON Schema"
2. 查看生成的 `.schema.json`
3. 验证：自动包含 `"format": "table"`

---

## 5. 开发计划与时间节点

### Phase 1: 基础架构（已完成）

| 任务 | 耗时 | 产出 |
|------|------|------|
| 项目脚手架搭建 | 30min | package.json, tsconfig.json |
| 核心模块设计 | 45min | 架构图、模块划分 |
| 基础命令注册 | 30min | 3个基础命令 |

### Phase 2: Schema 推导（已完成）

| 任务 | 耗时 | 产出 |
|------|------|------|
| to-json-schema 集成 | 30min | Schema 生成核心 |
| 智能格式检测 | 30min | color/date/email/uri 识别 |
| tuple 模式处理 | 30min | 数组统一 schema 合并 |
| table 格式标记 | 15min | 对象数组自动标记 |

### Phase 3: 可视化编辑器（已完成）

| 任务 | 耗时 | 产出 |
|------|------|------|
| 纯 JS 表单生成器 | 90min | 内嵌表单渲染引擎 |
| Grid 布局支持 | 30min | CSS Grid 表单布局 |
| Table 布局支持 | 45min | Excel 风格表格 |
| Tabs 布局支持 | 30min | 标签页切换 |

### Phase 4: 交互优化（已完成）

| 任务 | 耗时 | 产出 |
|------|------|------|
| 剪贴板/选中编辑 | 30min | 4个快捷命令 |
| Schema 模式 | 45min | Edit with Schema 功能 |
| 状态栏按钮 | 15min | 快捷菜单 |
| 防抖保存 | 15min | 500ms 自动保存 |

### Phase 5: 测试与文档（已完成）

| 任务 | 耗时 | 产出 |
|------|------|------|
| 示例文件创建 | 30min | 4个示例文件 |
| 使用文档编写 | 45min | README.md |
| 设计文档编写 | 60min | DEVELOPMENT_LOG.md |
| 打包发布 | 15min | v0.1.0.vsix |

**总耗时**: 约 11 小时

---

## 6. 项目文件结构

```
json-schema-editor/
├── 📄 配置文件
│   ├── package.json                    # 插件配置（9个命令）
│   ├── tsconfig.json                   # TypeScript 配置
│   └── .vscodeignore                   # 打包忽略规则
│
├── 📖 文档
│   ├── README.md                       # 用户文档（使用方法）
│   ├── DEVELOPMENT_LOG.md              # 开发文档（本文件）
│   └── CHANGELOG.md                    # 版本历史
│
├── 📁 示例文件 (examples/)
│   ├── README.md                       # 示例说明
│   ├── person.json                     # 基础示例
│   ├── classroom.json                  # 表格功能示例
│   ├── classroom.schema.json           # 手动优化 Schema
│   └── app_theme.json                  # 高级格式示例
│
├── 📝 源代码 (src/)
│   ├── extension.ts                    # 入口：9个命令注册
│   ├── core/
│   │   └── schemaGenerator.ts          # Schema 推导核心
│   ├── webview/
│   │   ├── editorPanel.ts              # 自动模式编辑器
│   │   ├── schemaEditorPanel.ts        # Schema 模式编辑器
│   │   └── formGenerator.ts            # 表单生成器
│   └── types/
│       └── to-json-schema.d.ts         # 类型定义
│
├── 🔧 编译输出 (out/)
│   └── *.js                            # TypeScript 编译结果
│
└── 📦 发布包
    └── json-schema-editor-0.1.0.vsix   # 安装包（约 100KB）
```

---

## 7. 验证清单

### 7.1 功能验证

#### Schema 生成
- [x] 基本类型推断 (string, number, boolean)
- [x] 嵌套对象处理
- [x] 数组类型推断
- [x] 智能格式检测 (color, date, email, uri)
- [x] 对象数组自动标记 `format: table`

#### 可视化编辑器
- [x] 表单正确渲染
- [x] 颜色选择器
- [x] 日期选择器
- [x] 下拉选择框 (enum)
- [x] 数组增删功能
- [x] Grid 布局
- [x] Table 布局
- [x] Tabs 布局

#### 数据同步
- [x] 表单变化实时同步
- [x] 防抖保存 (500ms)
- [x] 验证错误提示
- [x] 复制到剪贴板
- [x] 另存为文件

### 7.2 命令验证

- [x] `Ctrl+Shift+J` - 剪贴板编辑
- [x] `Ctrl+Shift+E` - 选中编辑
- [x] `Ctrl+Shift+N` - 新建编辑器
- [x] 右键菜单 - Generate Schema
- [x] 右键菜单 - Open Visual Editor
- [x] 右键菜单 - Edit with Schema

### 7.3 示例验证

- [x] `person.json` - 基础编辑
- [x] `classroom.json` + `classroom.schema.json` - 表格功能
- [x] `app_theme.json` - 高级格式

---

## 8. 竞品分析

### 8.1 市场对比

| 插件 | Schema 生成 | 表单编辑 | 表格样式 | 离线可用 |
|------|:-----------:|:--------:|:--------:|:--------:|
| JSON Schema Studio | ✅ | ❌ | ❌ | ✅ |
| Smart JSON Schema | ✅ | ❌ | ❌ | ✅ |
| JSON Crack | ❌ | ❌ | ❌ | ✅ |
| JSON Hero | ❌ | ❌ | ❌ | ❌ |
| **我们的插件** | ✅ | ✅ | ✅ | ✅ |

### 8.2 差异化优势

1. **唯一支持表格样式**: 对象数组可渲染为 Excel 风格表格
2. **完全离线**: 内嵌所有资源，不依赖 CDN
3. **双模式架构**: 自动推导 Schema + 预定义 Schema 都支持
4. **多种交互方式**: 剪贴板、选中、文件、Schema 模式全覆盖

---

## 9. 后续优化建议

### 9.1 功能增强

- [ ] **Schema 推断增强**: 基于多样本推断 enum 值
- [ ] **条件字段**: 支持 if-then-else 条件显示
- [ ] **数组排序**: 支持拖拽排序数组项
- [ ] **搜索过滤**: 大数据量时支持搜索

### 9.2 性能优化

- [ ] **虚拟滚动**: 大数据表格虚拟滚动
- [ ] **增量更新**: 只更新修改的字段
- [ ] **缓存机制**: 缓存生成的 Schema

### 9.3 用户体验

- [ ] **导入导出**: 支持 CSV/Excel 导入导出
- [ ] **模板市场**: 内置常用 Schema 模板
- [ ] **主题切换**: 支持更多主题

---

## 10. 参考资料

- [VSCode Extension API](https://code.visualstudio.com/api)
- [to-json-schema](https://www.npmjs.com/package/to-json-schema)
- [JSON Schema Specification](https://json-schema.org/)
- [JSON Schema Draft 07](http://json-schema.org/draft-07/schema#)

---

**文档版本**: v2.0  
**最后更新**: 2026-03-29 12:00  
**作者**: AI Assistant

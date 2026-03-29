# 快速参考卡片

> *文档由 Kimi 编写，qoder 给予了审核建议*

## 项目结构

```
json-schema-editor/
├── src/
│   ├── extension.ts           # 入口点
│   ├── core/
│   │   └── schemaGenerator.ts # Schema 生成器
│   └── webview/
│       ├── editorPanel.ts     # 自动模式编辑器
│       ├── schemaEditorPanel.ts # Schema 模式编辑器
│       └── formGenerator.ts   # 表单渲染器
├── examples/                  # 示例文件
├── docs/                      # 设计文档
└── out/                       # 编译输出
```

## 核心对比表

### 当前 vs 精品

| 特性 | 我们 | 业界精品 | 状态 |
|-----|:--:|:-------:|:--:|
| XSS 防护 | ✅ CSP+转义 | ✅ | 已修复 |
| Schema 验证 | ❌ 无 | ✅ Ajv | P0 |
| Undo/Redo | ❌ 无 | ✅ 原生 | P0 |
| 多实例 | ❌ 单例 | ✅ 多开 | P1 |
| 可访问性 | ❌ 无 ARIA | ✅ WCAG | P1 |
| 条件字段 | ❌ 无 | ✅ if/then | P2 |
| i18n | ❌ 中文硬编码 | ✅ 完整 | P3 |

## 关键代码模式

### 安全的事件处理
```typescript
// ✅ 正确 - 使用 data-* 属性
html += `<button data-action="save">保存</button>`;

document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn) {
        const action = btn.dataset.action;
        // 处理 action
    }
});

// ❌ 错误 - XSS 漏洞
html += `<button onclick="save('${path}')">保存</button>`;
```

### 异步文件操作
```typescript
// ✅ 正确 - 使用 vscode.workspace.fs
const content = await vscode.workspace.fs.readFile(uri);
const data = JSON.parse(new TextDecoder().decode(content));

// ❌ 错误 - 阻塞 Extension Host
const content = fs.readFileSync(filePath, 'utf-8');
```

### CSP 头部
```html
<meta http-equiv="Content-Security-Policy" 
      content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline';">
```

## 常用命令

```bash
# 编译
npm run compile

# 打包
vsce package

# 安装测试
code --install-extension json-schema-editor-0.1.0.vsix
```

## 快捷键

| 快捷键 | 命令 |
|-------|------|
| `Ctrl+Shift+J` | 从剪贴板编辑 |
| `Ctrl+Shift+E` | 编辑选中内容 |
| `Ctrl+Shift+N` | 新建编辑器 |

## Schema 扩展关键字

| 关键字 | 说明 | 示例 |
|-------|------|------|
| `format: table` | Excel 表格样式 | 对象数组 |
| `format: grid` | 网格布局 | 普通对象 |
| `options.grid_columns` | 占用列数 | 1-12 |
| `options.hidden` | 隐藏字段 | boolean |

## 下一步优先事项

1. **P0**: 集成 Ajv 验证
2. **P0**: 实现 Undo/Redo
3. **P1**: 支持多实例
4. **P1**: 添加 ARIA 标签
5. **P2**: 条件字段支持

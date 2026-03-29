# 安全修复记录

> *文档由 Kimi 编写，qoder 给予了审核建议*

## 修复日期: 2024

### P0 - XSS 漏洞 (已修复)

**问题**: 通过 onclick 属性注入恶意代码

**受影响文件**:
- `src/webview/formGenerator.ts`
- `src/webview/schemaEditorPanel.ts`

**修复内容**:
1. 移除所有 `onclick="..."` 内联事件处理器
2. 改用 `data-*` 属性存储操作信息
3. 实现事件委托机制处理用户交互
4. 添加 `escapeHtml()` 函数对所有输出进行 HTML 转义

**代码对比**:
```diff
- <button onclick="removeArrayItem('${path}', ${index})">删除</button>
+ <button data-array-action="remove" data-array-path="${escapeHtml(path)}" data-array-index="${index}">删除</button>
```

### P0 - 缺少 Content-Security-Policy (已修复)

**问题**: Webview HTML 缺少 CSP 元标签，允许任意脚本执行

**修复内容**:
```html
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:;">
```

### P1 - 同步文件 I/O 阻塞 (已修复)

**问题**: 使用 `fs.readFileSync` 和 `fs.writeFileSync` 阻塞 Extension Host

**受影响文件**:
- `src/extension.ts`
- `src/core/schemaGenerator.ts`
- `src/webview/editorPanel.ts`

**修复内容**:
1. `fs.readFileSync(path, 'utf-8')` → `vscode.workspace.fs.readFile(uri)`
2. `fs.writeFileSync(path, content)` → `vscode.workspace.fs.writeFile(uri, content)`
3. 使用 `TextEncoder/TextDecoder` 处理 Uint8Array

**代码对比**:
```diff
- const content = fs.readFileSync(filePath, 'utf-8');
- const data = JSON.parse(content);
+ const fileUri = vscode.Uri.file(filePath);
+ const content = await vscode.workspace.fs.readFile(fileUri);
+ const data = JSON.parse(new TextDecoder().decode(content));
```

### P1 - location.reload() 状态丢失 (已部分修复)

**问题**: 数组操作后调用 `location.reload()` 导致状态丢失

**修复内容**:
1. 使用 `postMessage` 通知宿主
2. 宿主更新数据后重新生成 HTML
3. 未来改进: 实现增量 DOM 更新

## 待办事项

- [ ] 实现增量 DOM 更新 (完全消除 reload)
- [ ] 迁移到 CustomEditorProvider API (支持多面板和原生 undo)
- [ ] 添加真正的 Schema 验证 (集成 ajv)
- [ ] 实现键盘可访问性 (ARIA 标签)

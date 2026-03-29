import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { findAssociatedSchema, loadSchema, generateSchema } from '../core/schemaGenerator';
import { validateData, ValidationResult, validateAndNotify } from '../core/validator';
import { HistoryManager, DataChangeCommand, ArrayChangeCommand, KeybindingManager } from '../core/history';

export interface SchemaEditorOptions {
    schema: any;
    json?: any;
    title?: string;
}

/**
 * 基于指定 Schema 的编辑器面板 - 安全修复版
 */
export class SchemaEditorPanel {
    public static currentPanel: SchemaEditorPanel | undefined;
    public static readonly viewType = 'schemaEditor';

    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private _filePath: string | undefined;
    private _data: any;
    private _schema: any;
    private _title: string;
    private _lastValidationResult: ValidationResult | null = null;
    private _historyManager: HistoryManager;
    private _keybindingManager: KeybindingManager;

    public static createOrShow(
        extensionUri: vscode.Uri,
        filePath?: string,
        options?: SchemaEditorOptions
    ) {
        const column = vscode.window.activeTextEditor?.viewColumn || vscode.ViewColumn.One;

        if (SchemaEditorPanel.currentPanel) {
            SchemaEditorPanel.currentPanel._updateData(options?.json || {}, options?.schema);
            SchemaEditorPanel.currentPanel._panel.reveal(column);
            return;
        }

        const title = options?.title || (filePath ? path.basename(filePath) : 'Schema Editor');
        
        const panel = vscode.window.createWebviewPanel(
            SchemaEditorPanel.viewType,
            `Schema: ${title}`,
            column,
            { enableScripts: true, retainContextWhenHidden: true }
        );

        SchemaEditorPanel.currentPanel = new SchemaEditorPanel(
            panel,
            extensionUri,
            filePath,
            options
        );
    }

    private constructor(
        panel: vscode.WebviewPanel,
        extensionUri: vscode.Uri,
        filePath?: string,
        options?: SchemaEditorOptions
    ) {
        this._panel = panel;
        this._extensionUri = extensionUri;
        this._filePath = filePath;
        this._schema = options?.schema || { type: 'object' };
        this._data = options?.json || this._generateDefaultData(this._schema);
        this._title = options?.title || 'Schema Editor';

        // 初始化历史管理器
        this._historyManager = new HistoryManager(
            (data) => this._refreshView(data),
            { current: this._data }
        );
        
        // 初始化快捷键管理器
        this._keybindingManager = new KeybindingManager(
            this._historyManager,
            { subscriptions: this._disposables } as any
        );
        this._keybindingManager.register();

        this._update();

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);
        
        this._panel.webview.onDidReceiveMessage(
            async (message) => {
                switch (message.type) {
                    case 'update':
                        await this._handleUpdate(message.data);
                        break;
                    case 'save-as':
                        await this._handleSaveAs(message.data);
                        break;
                    case 'copy-to-clipboard':
                        await vscode.env.clipboard.writeText(JSON.stringify(message.data, null, 2));
                        vscode.window.showInformationMessage('已复制到剪贴板');
                        break;
                    case 'showAddFieldDialog':
                        await this._showAddFieldDialog();
                        break;
                    case 'confirmDelete':
                        await this._confirmDelete(message.path, message.index);
                        break;
                    case 'refresh':
                        this._data = message.data;
                        this._update();
                        break;
                    case 'validate':
                        await validateAndNotify(this._data, this._schema, this._title);
                        break;
                    case 'undo':
                        if (this._historyManager.undo()) {
                            vscode.window.setStatusBarMessage(
                                `已撤销: ${this._historyManager.getCurrentDescription() || '上一操作'}`,
                                2000
                            );
                        }
                        break;
                    case 'redo':
                        if (this._historyManager.redo()) {
                            vscode.window.setStatusBarMessage(
                                `已重做: ${this._historyManager.getRedoDescription() || '下一操作'}`,
                                2000
                            );
                        }
                        break;
                }
            },
            null,
            this._disposables
        );
    }

    private async _showAddFieldDialog() {
        const name = await vscode.window.showInputBox({
            prompt: '请输入字段名称',
            placeHolder: '例如: name, age, email'
        });
        if (!name) return;

        const type = await vscode.window.showQuickPick(
            [
                { label: 'string', description: '字符串' },
                { label: 'number', description: '数字' },
                { label: 'boolean', description: '布尔值' },
                { label: 'object', description: '对象' },
                { label: 'array', description: '数组' }
            ],
            { placeHolder: '选择字段类型' }
        );
        if (!type) return;

        let value: any;
        switch (type.label) {
            case 'string': value = ''; break;
            case 'number': value = 0; break;
            case 'boolean': value = false; break;
            case 'object': value = {}; break;
            case 'array': value = []; break;
            default: value = '';
        }

        if (typeof this._data !== 'object' || this._data === null) {
            this._data = {};
        }
        this._data[name] = value;
        this._update();
        await this._handleUpdate(this._data);
    }

    private async _confirmDelete(path: string, index: number) {
        const result = await vscode.window.showWarningMessage(
            '确定要删除这一项吗?',
            { modal: true },
            '删除'
        );
        if (result !== '删除') return;

        const keys = path.split('.').slice(1);
        let target = this._data;
        
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            target = target[key];
        }
        
        if (Array.isArray(target) && index >= 0 && index < target.length) {
            target.splice(index, 1);
            this._update();
            await this._handleUpdate(this._data);
        }
    }

    private _updateData(data: any, schema?: any) {
        this._data = data;
        if (schema) {
            this._schema = schema;
        }
        this._update();
    }

    private _update() {
        this._panel.title = `Schema: ${this._title}`;
        this._panel.webview.html = this._generateHtml();
    }

    private _generateHtml(): string {
        return generateSchemaFormHtml(this._data, this._schema);
    }

    private async _handleUpdate(data: any, changeInfo?: { path: string, oldValue: any, newValue: any }) {
        // 如果有变更信息，记录到历史
        if (changeInfo) {
            const command = new DataChangeCommand(
                this._data,
                changeInfo.path,
                changeInfo.oldValue,
                changeInfo.newValue,
                `修改 ${changeInfo.path}`
            );
            this._historyManager.execute(command);
        } else {
            // 全量更新，直接替换数据
            this._data = data;
        }
        
        // 执行 Schema 验证
        this._lastValidationResult = validateData(this._data, this._schema);
        
        // 更新验证状态到 Webview
        this._panel.webview.postMessage({
            type: 'validationResult',
            result: this._lastValidationResult
        });
        
        if (this._filePath) {
            try {
                const config = vscode.workspace.getConfiguration('jsonSchemaEditor');
                const autoSave = config.get<boolean>('autoSave', true);
                const validateOnSave = config.get<boolean>('validateOnSave', true);

                if (autoSave) {
                    await fs.promises.writeFile(
                        this._filePath,
                        JSON.stringify(data, null, 2),
                        'utf-8'
                    );
                    
                    // 保存时验证
                    if (validateOnSave && !this._lastValidationResult.valid) {
                        const shouldShow = await vscode.window.showWarningMessage(
                            `数据存在 ${this._lastValidationResult.errors.length} 个验证错误，是否查看？`,
                            '查看错误', '忽略'
                        );
                        if (shouldShow === '查看错误') {
                            await validateAndNotify(data, this._schema, this._title);
                        }
                    }
                }
            } catch (error) {
                vscode.window.showErrorMessage(`保存失败: ${error}`);
            }
        }
    }

    private async _handleSaveAs(data: any) {
        const uri = await vscode.window.showSaveDialog({
            filters: { 'JSON': ['json'] },
            saveLabel: '保存 JSON'
        });

        if (uri) {
            try {
                await fs.promises.writeFile(uri.fsPath, JSON.stringify(data, null, 2), 'utf-8');
                vscode.window.showInformationMessage(`已保存到 ${path.basename(uri.fsPath)}`);
                this._filePath = uri.fsPath;
                this._title = path.basename(uri.fsPath);
                this._update();
            } catch (error) {
                vscode.window.showErrorMessage(`保存失败: ${error}`);
            }
        }
    }

    private _generateDefaultData(schema: any): any {
        if (schema.default !== undefined) return schema.default;
        
        switch (schema.type) {
            case 'object':
                const obj: any = {};
                if (schema.properties) {
                    for (const [key, prop] of Object.entries(schema.properties)) {
                        obj[key] = this._generateDefaultData(prop as any);
                    }
                }
                return obj;
            case 'array': return [];
            case 'string': return '';
            case 'number':
            case 'integer': return schema.minimum || 0;
            case 'boolean': return false;
            default: return {};
        }
    }

    private _refreshView(data: any): void {
        this._data = data;
        this._update();
    }

    public dispose() {
        SchemaEditorPanel.currentPanel = undefined;
        this._keybindingManager?.dispose();
        this._panel.dispose();
        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) x.dispose();
        }
    }
}

/**
 * 生成支持 Schema 格式的表单 HTML - 安全版本
 */
function generateSchemaFormHtml(data: any, schema: any): string {
    // CSP 头
    const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:;";
    
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="${csp}">
    <title>Schema Form Editor</title>
    <style>
        /* [样式代码与 formGenerator.ts 相同，省略以节省空间] */
        * { box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 20px;
            background: var(--vscode-editor-background, #fff);
            color: var(--vscode-editor-foreground, #333);
        }
        .toolbar {
            background: var(--vscode-editor-background, #f5f5f5);
            border: 1px solid var(--vscode-panel-border, #ddd);
            padding: 10px;
            margin-bottom: 20px;
            border-radius: 4px;
            display: flex;
            gap: 10px;
        }
        button {
            padding: 8px 16px;
            border: 1px solid var(--vscode-button-border, #ddd);
            background: var(--vscode-button-background, #f0f0f0);
            color: var(--vscode-button-foreground, #333);
            border-radius: 4px;
            cursor: pointer;
        }
        button.primary {
            background: #0e639c;
            color: white;
        }
        .form-group {
            margin-bottom: 15px;
            padding: 12px;
            border: 1px solid var(--vscode-panel-border, #e0e0e0);
            border-radius: 4px;
        }
        label {
            display: block;
            margin-bottom: 6px;
            font-weight: 600;
        }
        input, select, textarea {
            width: 100%;
            padding: 8px;
            border: 1px solid var(--vscode-input-border, #ccc);
            border-radius: 3px;
        }
        .form-grid {
            display: grid;
            grid-template-columns: repeat(12, 1fr);
            gap: 15px;
        }
        .grid-col-6 { grid-column: span 6; }
        .grid-col-3 { grid-column: span 3; }
        .nested-btn {
            font-size: 12px;
            padding: 4px 8px;
            background: #0e639c;
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
        }
        .table-container { overflow-x: auto; }
        .data-table {
            width: 100%;
            border-collapse: collapse;
        }
        .data-table th, .data-table td {
            padding: 10px;
            border: 1px solid var(--vscode-panel-border, #ddd);
        }
        .modal-overlay {
            display: none;
            position: fixed;
            top: 0; left: 0; right: 0; bottom: 0;
            background: rgba(0,0,0,0.8);
            z-index: 1000;
            padding: 20px;
        }
        .modal-content {
            background: var(--vscode-editor-background, #fff);
            max-width: 800px;
            margin: 20px auto;
            padding: 20px;
            border-radius: 8px;
        }
        .status-bar {
            position: fixed;
            bottom: 0;
            left: 0; right: 0;
            padding: 10px 20px;
            background: var(--vscode-statusBar-background, #007acc);
            color: var(--vscode-statusBar-foreground, #fff);
            display: flex;
            justify-content: space-between;
        }
        .validation-panel {
            background: var(--vscode-inputValidation-warningBackground, #fffbe6);
            border: 1px solid var(--vscode-inputValidation-warningBorder, #ffc107);
            border-radius: 4px;
            margin: 10px 0 20px;
            padding: 12px;
        }
        .validation-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-weight: 600;
            margin-bottom: 8px;
            color: var(--vscode-editorWarning-foreground, #856404);
        }
        .validation-panel ul {
            margin: 0;
            padding-left: 20px;
        }
        .validation-panel li {
            margin: 4px 0;
            font-size: 13px;
        }
        .field-error {
            border-color: var(--vscode-inputValidation-errorBorder, #dc3545) !important;
            background-color: var(--vscode-inputValidation-errorBackground, #f8d7da) !important;
        }
        .field-error-message {
            color: var(--vscode-editorError-foreground, #dc3545);
            font-size: 12px;
            margin-top: 4px;
        }
    </style>
</head>
<body>
    <div class="toolbar">
        <button class="primary" data-action="save">💾 保存</button>
        <button data-action="copy">📋 复制</button>
        <button data-action="download">⬇️ 下载</button>
        <button data-action="viewJson">👁️ 查看 JSON</button>
        <button data-action="validate">✓ 验证</button>
    </div>
    
    <div id="validation-errors" class="validation-panel" style="display:none;">
        <div class="validation-header">
            <span>⚠️ 验证错误</span>
            <button data-action="closeValidation" class="small">关闭</button>
        </div>
        <ul id="validation-list"></ul>
    </div>

    <div id="form-container">
        ${renderSchemaNode(data, schema, 'data', 'root')}
    </div>

    <div id="json-modal" class="modal-overlay">
        <div class="modal-content">
            <div style="display:flex; justify-content:space-between; margin-bottom:15px;">
                <h3>📄 原始 JSON 数据</h3>
                <button data-action="closeJsonModal" class="danger">✕ 关闭</button>
            </div>
            <pre id="raw-json-content" style="background:#f5f5f5; padding:15px; overflow:auto; max-height:70vh;"></pre>
        </div>
    </div>

    <div style="height:50px;"></div>

    <div class="status-bar">
        <span id="status">就绪</span>
        <span id="validation" class="status-valid">✓ 有效</span>
    </div>

    <script>
        // JS 字符串转义
        function escapeJsString(str) {
            return String(str)
                .replace(/\\/g, '\\\\')
                .replace(/'/g, "\\'")
                .replace(/"/g, '\\"')
                .replace(/\n/g, '\\n')
                .replace(/\r/g, '\\r');
        }

        const vscode = acquireVsCodeApi();
        let currentData = ${JSON.stringify(data, null, 2)};

        // 事件委托
        document.addEventListener('click', function(e) {
            const btn = e.target.closest('[data-action]');
            if (!btn) return;
            
            const action = btn.dataset.action;
            switch(action) {
                case 'save': saveData(); break;
                case 'copy': copyToClipboard(); break;
                case 'download': downloadJson(); break;
                case 'viewJson': showRawJson(); break;
                case 'validate': validateDataManual(); break;
                case 'closeValidation': hideValidation(); break;
                case 'closeJsonModal': hideRawJson(); break;
                case 'closeNestedModal': hideNestedModal(); break;
                case 'saveNested': saveNestedObject(); break;
            }
        });

        // 表单变化事件
        document.addEventListener('change', function(e) {
            if (e.target.dataset.path) {
                const path = e.target.dataset.path;
                let value = e.target.type === 'checkbox' ? e.target.checked : 
                    (e.target.type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value);
                updateValue(path, value);
            }
        });

        // 嵌套对象编辑
        document.addEventListener('click', function(e) {
            const btn = e.target.closest('[data-nested-path]');
            if (btn) {
                editNestedObject(btn.dataset.nestedPath, btn.dataset.nestedTitle);
            }
        });

        // 数组操作
        document.addEventListener('click', function(e) {
            const btn = e.target.closest('[data-array-action]');
            if (!btn) return;
            
            const action = btn.dataset.arrayAction;
            const path = btn.dataset.arrayPath;
            
            if (action === 'add') {
                addArrayItem(path);
            } else if (action === 'remove') {
                const index = parseInt(btn.dataset.arrayIndex);
                vscode.postMessage({ type: 'confirmDelete', path, index });
            }
        });

        function updateValue(path, value) {
            const keys = path.split('.').slice(1);
            let target = currentData;
            for (let i = 0; i < keys.length - 1; i++) {
                const idx = parseInt(keys[i]);
                target = isNaN(idx) ? target[keys[i]] : target[idx];
            }
            const lastKey = keys[keys.length - 1];
            const lastIdx = parseInt(lastKey);
            if (isNaN(lastIdx)) target[lastKey] = value;
            else target[lastIdx] = value;
            
            validateData();
            vscode.postMessage({ type: 'update', data: currentData });
        }

        function validateData() {
            const el = document.getElementById('validation');
            try {
                JSON.stringify(currentData);
                el.textContent = '✓ 有效';
                el.className = 'status-valid';
            } catch {
                el.textContent = '✗ 无效';
                el.className = 'status-invalid';
            }
        }

        function addArrayItem(path) {
            const keys = path.split('.').slice(1);
            let target = currentData;
            for (const key of keys) {
                const idx = parseInt(key);
                target = isNaN(idx) ? target[key] : target[idx];
            }
            if (Array.isArray(target)) {
                const item = target.length > 0 ? 
                    (typeof target[0] === 'object' ? {} : '') : {};
                target.push(item);
                // 发送消息给服务器端重新渲染整个表单
                vscode.postMessage({ type: 'update', data: currentData });
                vscode.postMessage({ type: 'refresh', data: currentData });
            }
        }

        function saveData() {
            vscode.postMessage({ type: 'update', data: currentData });
        }

        function copyToClipboard() {
            vscode.postMessage({ type: 'copy-to-clipboard', data: currentData });
        }

        function downloadJson() {
            vscode.postMessage({ type: 'save-as', data: currentData });
        }

        function showRawJson() {
            document.getElementById('raw-json-content').textContent = JSON.stringify(currentData, null, 2);
            document.getElementById('json-modal').style.display = 'block';
        }

        function hideRawJson() {
            document.getElementById('json-modal').style.display = 'none';
        }

        document.querySelectorAll('.modal-overlay').forEach(m => {
            m.addEventListener('click', e => { if (e.target === m) m.style.display = 'none'; });
        });

        // 验证功能
        function validateDataManual() {
            vscode.postMessage({ type: 'validate' });
        }

        function showValidationErrors(errors) {
            const panel = document.getElementById('validation-errors');
            const list = document.getElementById('validation-list');
            
            if (!errors || errors.length === 0) {
                hideValidation();
                return;
            }
            
            list.innerHTML = errors.map(function(e) {
                return '<li><strong>' + (e.path || 'root') + ':</strong> ' + e.message + '</li>';
            }).join('');
            panel.style.display = 'block';
            
            // 高亮错误字段
            errors.forEach(function(e) {
                if (e.path) {
                    const fieldPath = e.path.replace(/\./g, '\\\\.');
                    const input = document.querySelector('[data-path="' + fieldPath + '"]');
                    if (input) {
                        input.classList.add('field-error');
                    }
                }
            });
        }

        function hideValidation() {
            document.getElementById('validation-errors').style.display = 'none';
            // 清除错误高亮
            document.querySelectorAll('.field-error').forEach(el => {
                el.classList.remove('field-error');
            });
        }

        // 监听来自扩展的消息
        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.type) {
                case 'validationResult':
                    const result = message.result;
                    const el = document.getElementById('validation');
                    if (result.valid) {
                        el.textContent = '✓ 有效';
                        el.className = 'status-valid';
                        hideValidation();
                    } else {
                        el.textContent = '✗ ' + result.errors.length + ' 个错误';
                        el.className = 'status-invalid';
                        showValidationErrors(result.errors);
                    }
                    break;
            }
        });

        // 嵌套对象编辑
        let currentNestedPath = '', currentNestedData = null;

        function editNestedObject(path, title) {
            currentNestedPath = path;
            const keys = path.split('.').slice(1);
            let target = currentData;
            for (const key of keys) {
                const idx = parseInt(key);
                target = isNaN(idx) ? target[key] : target[idx];
            }
            currentNestedData = JSON.parse(JSON.stringify(target));
            // 显示嵌套编辑弹窗...
            alert('编辑嵌套对象: ' + path);
        }

        function hideNestedModal() {
            // 隐藏弹窗
        }

        function saveNestedObject() {
            // 保存嵌套对象
        }

        validateData();
    </script>
</body>
</html>`;
}

// [renderSchemaNode 等函数与之前相同，使用 data-* 属性]
function renderSchemaNode(data: any, schema: any, path: string, key: string): string {
    if (schema?.options?.hidden) return '';
    if (data === null || data === undefined) {
        data = getDefaultValueForType(schema?.type);
    }

    const type = schema?.type || typeof data;
    const title = schema?.title || key;

    if (type === 'object') {
        if (schema?.format === 'grid') {
            return renderGridObject(data, schema, path, title);
        }
        return renderObject(data, schema, path, title);
    }

    if (type === 'array') {
        if (schema?.format === 'table') {
            return renderTableArray(data, schema, path, title);
        }
        return renderArray(data, schema, path, title);
    }

    return renderPrimitive(data, schema, path, title);
}

function getDefaultValueForType(type: string): any {
    switch (type) {
        case 'object': return {};
        case 'array': return [];
        case 'string': return '';
        case 'number':
        case 'integer': return 0;
        case 'boolean': return false;
        default: return {};
    }
}

function renderGridObject(data: any, schema: any, path: string, title: string): string {
    let html = `<div class="form-group">`;
    html += `<label style="font-size:16px; border-bottom:2px solid #0e639c; padding-bottom:8px;">${escapeHtml(title)}</label>`;
    html += `<div class="form-grid">`;
    
    const properties = schema?.properties || {};
    for (const [key, propSchema] of Object.entries(properties)) {
        const value = data?.[key];
        const gridColumns = (propSchema as any)?.options?.grid_columns || 12;
        if ((propSchema as any)?.options?.hidden) continue;
        
        html += `<div class="grid-col-${gridColumns}">`;
        html += renderSchemaNode(value, propSchema as any, `${path}.${key}`, key);
        html += `</div>`;
    }
    
    html += `</div></div>`;
    return html;
}

function renderObject(data: any, schema: any, path: string, title: string): string {
    let html = `<div class="form-group">`;
    html += `<label>${escapeHtml(title)}</label>`;
    html += `<div class="nested-object">`;
    
    const properties = schema?.properties || {};
    for (const [key, propSchema] of Object.entries(properties)) {
        const value = data?.[key];
        if (!(propSchema as any)?.options?.hidden) {
            html += renderSchemaNode(value, propSchema as any, `${path}.${key}`, key);
        }
    }
    html += `</div></div>`;
    return html;
}

function renderTableArray(data: any[], schema: any, path: string, title: string): string {
    if (!Array.isArray(data)) data = [];
    const itemsSchema = schema?.items || {};
    const properties = itemsSchema?.properties || {};
    
    let html = `<div class="form-group">`;
    html += `<label>${escapeHtml(title)} (${data.length} 项)</label>`;
    html += `<div class="table-container">`;
    html += `<table class="data-table"><thead><tr>`;
    
    for (const [key, prop] of Object.entries(properties)) {
        if (!(prop as any)?.options?.hidden) {
            html += `<th>${escapeHtml((prop as any)?.title || key)}</th>`;
        }
    }
    html += `<th>操作</th></tr></thead><tbody>`;
    
    data.forEach((item, index) => {
        html += `<tr>`;
        for (const [key, propSchema] of Object.entries(properties)) {
            if ((propSchema as any)?.options?.hidden) continue;
            
            const value = item?.[key];
            const cellPath = `${path}.${index}.${key}`;
            
            html += `<td>`;
            // 嵌套对象显示按钮
            if ((propSchema as any)?.type === 'object' && value !== null && typeof value === 'object') {
                const summary = Object.entries(value)
                    .map(([k, v]) => `${k}: ${typeof v === 'object' ? '{...}' : String(v).substring(0, 15)}`)
                    .join(', ').substring(0, 40);
                html += `<button data-nested-path="${escapeHtml(cellPath)}" data-nested-title="${escapeHtml((propSchema as any)?.title || key)}" class="nested-btn">${escapeHtml(summary) || '{...}'}</button>`;
            } else {
                html += renderTableCell(value, propSchema as any, cellPath);
            }
            html += `</td>`;
        }
        html += `<td><button data-array-action="remove" data-array-path="${escapeHtml(path)}" data-array-index="${index}" class="danger small">删除</button></td>`;
        html += `</tr>`;
    });
    
    html += `</tbody></table></div>`;
    html += `<button data-array-action="add" data-array-path="${escapeHtml(path)}" class="primary">➕ 添加行</button>`;
    html += `</div>`;
    return html;
}

function renderArray(data: any[], schema: any, path: string, title: string): string {
    if (!Array.isArray(data)) data = [];
    
    let html = `<div class="form-group">`;
    html += `<label>${escapeHtml(title)} (${data.length} 项)</label>`;
    
    data.forEach((item, index) => {
        html += `<div class="array-item">`;
        html += `<div style="display:flex; justify-content:space-between; margin-bottom:10px;">`;
        html += `<strong>Item ${index + 1}</strong>`;
        html += `<button data-array-action="remove" data-array-path="${escapeHtml(path)}" data-array-index="${index}" class="danger small">删除</button>`;
        html += `</div>`;
        html += renderSchemaNode(item, schema?.items, `${path}.${index}`, `[${index}]`);
        html += `</div>`;
    });
    
    html += `<button data-array-action="add" data-array-path="${escapeHtml(path)}" class="primary">➕ 添加项</button>`;
    html += `</div>`;
    return html;
}

function renderPrimitive(value: any, schema: any, path: string, key: string): string {
    const type = schema?.type || typeof value;
    const format = schema?.format;
    const title = schema?.title || key;
    const currentValue = value !== undefined ? value : schema?.default;
    
    if (type === 'boolean') {
        const checked = currentValue ? 'checked' : '';
        return `<div class="form-group">
            <div class="checkbox-wrapper">
                <input type="checkbox" ${checked} data-path="${escapeHtml(path)}" id="${escapeHtml(path)}">
                <label for="${escapeHtml(path)}">${escapeHtml(title)}</label>
            </div>
        </div>`;
    }
    
    const strValue = String(currentValue || '');
    let inputHtml = '';
    
    if (format === 'color') {
        inputHtml = `<input type="color" value="${escapeHtml(strValue)}" data-path="${escapeHtml(path)}">`;
    } else if (format === 'date') {
        inputHtml = `<input type="date" value="${escapeHtml(strValue)}" data-path="${escapeHtml(path)}">`;
    } else if (schema?.enum) {
        inputHtml = `<select data-path="${escapeHtml(path)}">`;
        schema.enum.forEach((opt: any, idx: number) => {
            const label = schema.options?.enum_titles?.[idx] || opt;
            inputHtml += `<option value="${escapeHtml(String(opt))}" ${currentValue === opt ? 'selected' : ''}>${escapeHtml(String(label))}</option>`;
        });
        inputHtml += `</select>`;
    } else if (type === 'number' || type === 'integer') {
        inputHtml = `<input type="number" value="${currentValue || 0}" data-path="${escapeHtml(path)}">`;
    } else {
        inputHtml = `<input type="text" value="${escapeHtml(strValue)}" data-path="${escapeHtml(path)}">`;
    }
    
    return `<div class="form-group">
        <label>${escapeHtml(title)}</label>
        ${inputHtml}
    </div>`;
}

function renderTableCell(value: any, schema: any, path: string): string {
    const type = schema?.type;
    
    if (type === 'boolean') {
        return `<input type="checkbox" ${value ? 'checked' : ''} data-path="${escapeHtml(path)}">`;
    }
    if (type === 'number' || type === 'integer') {
        return `<input type="number" value="${value || 0}" data-path="${escapeHtml(path)}">`;
    }
    if (schema?.enum) {
        let html = `<select data-path="${escapeHtml(path)}">`;
        schema.enum.forEach((opt: any) => {
            html += `<option value="${escapeHtml(String(opt))}" ${value === opt ? 'selected' : ''}>${escapeHtml(String(opt))}</option>`;
        });
        html += `</select>`;
        return html;
    }
    return `<input type="text" value="${escapeHtml(String(value || ''))}" data-path="${escapeHtml(path)}">`;
}

function escapeHtml(str: string): string {
    if (typeof str !== 'string') return String(str);
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

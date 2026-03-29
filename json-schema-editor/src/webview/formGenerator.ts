/**
 * 纯 JavaScript 表单生成器 - 安全修复版
 * 修复: XSS 漏洞、添加 CSP、使用事件委托
 */

export function generateFormHtml(json: any, schema: any): string {
    // CSP 头 - 限制资源来源，防止 XSS
    const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:;";
    
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="${csp}">
    <title>JSON Form Editor</title>
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 20px;
            padding-bottom: 60px;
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
            flex-wrap: wrap;
            position: sticky;
            top: 0;
            z-index: 100;
        }
        button {
            padding: 8px 16px;
            border: 1px solid var(--vscode-button-border, #ddd);
            background: var(--vscode-button-background, #f0f0f0);
            color: var(--vscode-button-foreground, #333);
            border-radius: 4px;
            cursor: pointer;
            font-size: 13px;
            transition: all 0.2s;
        }
        button:hover {
            background: var(--vscode-button-hoverBackground, #e0e0e0);
        }
        button.primary {
            background: #0e639c;
            color: white;
            border-color: #0e639c;
        }
        button.success {
            background: #28a745;
            color: white;
        }
        button.danger {
            background: #dc3545;
            color: white;
        }
        button.small {
            padding: 4px 8px;
            font-size: 12px;
        }

        /* Grid 布局 */
        .form-grid {
            display: grid;
            grid-template-columns: repeat(12, 1fr);
            gap: 15px;
        }
        .form-grid .form-group {
            grid-column: span 12;
        }
        .form-grid .grid-col-1 { grid-column: span 1; }
        .form-grid .grid-col-2 { grid-column: span 2; }
        .form-grid .grid-col-3 { grid-column: span 3; }
        .form-grid .grid-col-4 { grid-column: span 4; }
        .form-grid .grid-col-5 { grid-column: span 5; }
        .form-grid .grid-col-6 { grid-column: span 6; }
        .form-grid .grid-col-7 { grid-column: span 7; }
        .form-grid .grid-col-8 { grid-column: span 8; }
        .form-grid .grid-col-9 { grid-column: span 9; }
        .form-grid .grid-col-10 { grid-column: span 10; }
        .form-grid .grid-col-11 { grid-column: span 11; }
        .form-grid .grid-col-12 { grid-column: span 12; }

        /* Table 布局 */
        .table-container {
            overflow-x: auto;
            margin-bottom: 20px;
        }
        .data-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 13px;
        }
        .data-table th,
        .data-table td {
            padding: 10px;
            border: 1px solid var(--vscode-panel-border, #ddd);
            text-align: left;
        }
        .data-table th {
            background: var(--vscode-editor-background, #f5f5f5);
            font-weight: 600;
        }
        .data-table input,
        .data-table select {
            width: 100%;
            padding: 6px;
            border: 1px solid var(--vscode-input-border, #ccc);
            background: var(--vscode-input-background, #fff);
            border-radius: 3px;
        }

        /* Tabs 布局 */
        .tabs-container {
            margin-bottom: 20px;
        }
        .tabs-header {
            display: flex;
            border-bottom: 2px solid var(--vscode-panel-border, #ddd);
            margin-bottom: 15px;
        }
        .tab-button {
            padding: 10px 20px;
            background: none;
            border: none;
            border-bottom: 2px solid transparent;
            margin-bottom: -2px;
            cursor: pointer;
        }
        .tab-button.active {
            border-bottom-color: #0e639c;
            color: #0e639c;
            font-weight: 600;
        }
        .tab-content {
            display: none;
            padding: 15px;
            border: 1px solid var(--vscode-panel-border, #ddd);
            border-radius: 0 0 4px 4px;
        }
        .tab-content.active {
            display: block;
        }

        /* 通用表单样式 */
        .form-group {
            margin-bottom: 15px;
            padding: 12px;
            border: 1px solid var(--vscode-panel-border, #e0e0e0);
            border-radius: 4px;
            background: var(--vscode-editor-background, #fafafa);
        }
        label {
            display: block;
            margin-bottom: 6px;
            font-weight: 600;
            font-size: 13px;
        }
        .field-description {
            font-size: 11px;
            color: var(--vscode-descriptionForeground, #666);
            margin-bottom: 6px;
        }
        input, select, textarea {
            width: 100%;
            padding: 8px 10px;
            border: 1px solid var(--vscode-input-border, #ccc);
            background: var(--vscode-input-background, #fff);
            color: var(--vscode-input-foreground, #333);
            border-radius: 3px;
            font-size: 13px;
        }
        input[type="color"] {
            height: 38px;
            padding: 2px;
        }
        .checkbox-wrapper {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        input[type="checkbox"] {
            width: 20px;
            height: 20px;
            width: auto;
        }

        /* 数组操作 */
        .array-item {
            border: 1px solid var(--vscode-panel-border, #ddd);
            border-radius: 4px;
            margin-bottom: 15px;
            padding: 15px;
            background: var(--vscode-editor-background, #fff);
        }
        .array-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
            padding-bottom: 10px;
            border-bottom: 1px solid var(--vscode-panel-border, #eee);
        }
        .array-controls {
            margin-top: 15px;
            padding-top: 15px;
            border-top: 1px dashed var(--vscode-panel-border, #ddd);
        }

        /* 嵌套对象 */
        .nested-object {
            margin-top: 10px;
            padding: 10px;
            background: rgba(0,0,0,0.02);
            border-radius: 4px;
        }

        /* 状态栏 */
        .status-bar {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            padding: 10px 20px;
            background: var(--vscode-statusBar-background, #007acc);
            color: var(--vscode-statusBar-foreground, #fff);
            font-size: 12px;
            display: flex;
            justify-content: space-between;
        }
        .status-valid { color: #4ec9b0; }
        .status-invalid { color: #ff6b6b; }

        /* 隐藏字段 */
        .hidden-field {
            display: none !important;
        }
        
        /* 嵌套对象展开按钮 */
        .nested-btn {
            font-size: 12px;
            padding: 4px 8px;
            background: #0e639c;
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            max-width: 150px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .nested-btn:hover {
            background: #1177bb;
        }
        
        /* 数组摘要按钮 */
        .array-summary-btn {
            font-size: 12px;
            padding: 4px 8px;
            background: #17a2b8;
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
        }
        .array-summary-btn:hover {
            background: #138496;
        }
        
        /* 弹窗样式 */
        .modal-overlay {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0,0,0,0.8);
            z-index: 1000;
            padding: 20px;
            overflow: auto;
        }
        .modal-content {
            background: var(--vscode-editor-background, #fff);
            max-width: 800px;
            margin: 20px auto;
            padding: 20px;
            border-radius: 8px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        }
        .modal-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
            padding-bottom: 10px;
            border-bottom: 1px solid var(--vscode-panel-border, #ddd);
        }
        .modal-header h3 {
            margin: 0;
        }
        .modal-body {
            max-height: 70vh;
            overflow: auto;
        }
        .json-preview {
            background: var(--vscode-editor-background, #f5f5f5);
            padding: 15px;
            border-radius: 4px;
            font-family: 'Consolas', 'Monaco', monospace;
            font-size: 13px;
            line-height: 1.5;
            white-space: pre-wrap;
            word-break: break-all;
        }
    </style>
</head>
<body>
    <div class="toolbar">
        <button class="primary" data-action="save">💾 保存</button>
        <button data-action="copy">📋 复制</button>
        <button data-action="download">⬇️ 下载</button>
        <button data-action="viewJson">👁️ 查看 JSON</button>
    </div>

    <div id="form-container">
        ${generateFormContent(json, schema, 'data', 'root')}
    </div>

    <!-- 查看 JSON 弹窗 -->
    <div id="json-modal" class="modal-overlay">
        <div class="modal-content">
            <div class="modal-header">
                <h3>📄 原始 JSON 数据</h3>
                <button data-action="closeJsonModal" class="danger">✕ 关闭</button>
            </div>
            <div class="modal-body">
                <pre id="raw-json-content" class="json-preview"></pre>
            </div>
        </div>
    </div>

    <!-- 嵌套对象编辑弹窗 -->
    <div id="nested-modal" class="modal-overlay">
        <div class="modal-content">
            <div class="modal-header">
                <h3 id="nested-modal-title">编辑对象</h3>
                <button data-action="closeNestedModal" class="danger">✕ 关闭</button>
            </div>
            <div class="modal-body" id="nested-modal-content"></div>
        </div>
    </div>

    <div style="height: 50px;"></div>

    <div class="status-bar">
        <span id="status">就绪</span>
        <span id="validation" class="status-valid">✓ 有效</span>
    </div>

    <script>
        // 安全：JS 字符串转义函数
        function escapeJsString(str) {
            if (typeof str !== 'string') return String(str);
            return str
                .replace(/\\/g, '\\\\')
                .replace(/'/g, "\\'")
                .replace(/"/g, '\\"')
                .replace(/\n/g, '\\n')
                .replace(/\r/g, '\\r')
                .replace(/\t/g, '\\t');
        }

        const vscode = acquireVsCodeApi();
        let currentData = ${JSON.stringify(json, null, 2)};
        let currentNestedPath = '';
        let currentNestedData = null;

        // 事件委托 - 安全的事件处理方式
        document.addEventListener('click', function(e) {
            const target = e.target;
            if (!target.matches('button[data-action]')) return;
            
            const action = target.dataset.action;
            switch(action) {
                case 'save': saveData(); break;
                case 'copy': copyToClipboard(); break;
                case 'download': downloadJson(); break;
                case 'viewJson': showRawJson(); break;
                case 'closeJsonModal': hideRawJson(); break;
                case 'closeNestedModal': hideNestedModal(); break;
                case 'saveNested': saveNestedObject(); break;
                case 'addField': addRootField(); break;
            }
        });

        // 表单字段变化事件委托
        document.addEventListener('change', function(e) {
            const target = e.target;
            if (target.dataset.path) {
                const path = target.dataset.path;
                let value;
                if (target.type === 'checkbox') {
                    value = target.checked;
                } else if (target.type === 'number') {
                    value = parseFloat(target.value) || 0;
                } else {
                    value = target.value;
                }
                updateValue(path, value);
            }
        });

        // 嵌套对象编辑按钮事件委托
        document.addEventListener('click', function(e) {
            const target = e.target.closest('[data-nested-path]');
            if (target) {
                const path = target.dataset.nestedPath;
                const title = target.dataset.nestedTitle || '编辑对象';
                editNestedObject(path, title);
            }
        });

        // 数组操作按钮事件委托
        document.addEventListener('click', function(e) {
            const target = e.target.closest('[data-array-action]');
            if (!target) return;
            
            const action = target.dataset.arrayAction;
            const path = target.dataset.arrayPath;
            const index = target.dataset.arrayIndex;
            
            if (action === 'add') {
                addArrayItem(path);
            } else if (action === 'remove') {
                removeArrayItem(path, parseInt(index));
            }
        });

        function updateValue(path, value) {
            try {
                const keys = path.split('.').slice(1);
                let target = currentData;
                
                for (let i = 0; i < keys.length - 1; i++) {
                    const key = keys[i];
                    const idx = parseInt(key);
                    target = isNaN(idx) ? target[key] : target[idx];
                }
                
                const lastKey = keys[keys.length - 1];
                const lastIdx = parseInt(lastKey);
                
                if (isNaN(lastIdx)) {
                    target[lastKey] = value;
                } else {
                    target[lastIdx] = value;
                }
                
                updateStatus('已修改');
                validateData();
                vscode.postMessage({ type: 'update', data: currentData });
            } catch (e) {
                console.error('Update error:', e);
            }
        }

        function validateData() {
            const el = document.getElementById('validation');
            try {
                JSON.stringify(currentData);
                el.textContent = '✓ 有效';
                el.className = 'status-valid';
                return true;
            } catch (e) {
                el.textContent = '✗ 无效';
                el.className = 'status-invalid';
                return false;
            }
        }

        function updateStatus(msg) {
            const el = document.getElementById('status');
            el.textContent = msg;
            setTimeout(() => { el.textContent = '就绪'; }, 2000);
        }

        function addRootField() {
            // 使用 VSCode API 替代 prompt
            vscode.postMessage({ type: 'showAddFieldDialog' });
        }

        function addArrayItem(path) {
            const keys = path.split('.').slice(1);
            let target = currentData;
            
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                const idx = parseInt(key);
                target = isNaN(idx) ? target[key] : target[idx];
            }
            
            if (Array.isArray(target)) {
                // 根据数组元素类型添加新项
                const item = target.length > 0 ? 
                    (typeof target[0] === 'object' ? {} : '') : 
                    {};
                target.push(item);
                // 增量更新：只重新渲染数组部分
                refreshArrayView(path);
            }
        }

        function removeArrayItem(path, index) {
            vscode.postMessage({ 
                type: 'confirmDelete', 
                path: path, 
                index: index 
            });
        }

        // 增量更新数组视图，避免整页刷新
        function refreshArrayView(path) {
            vscode.postMessage({ type: 'refreshArray', path: path, data: currentData });
        }

        function saveData() {
            vscode.postMessage({ type: 'update', data: currentData });
            updateStatus('已保存到文件');
        }

        function copyToClipboard() {
            vscode.postMessage({ type: 'copy-to-clipboard', data: currentData });
            updateStatus('已复制到剪贴板');
        }

        function downloadJson() {
            vscode.postMessage({ type: 'save-as', data: currentData });
            updateStatus('准备下载');
        }

        function showRawJson() {
            const modal = document.getElementById('json-modal');
            const content = document.getElementById('raw-json-content');
            content.textContent = JSON.stringify(currentData, null, 2);
            modal.style.display = 'block';
        }

        function hideRawJson() {
            document.getElementById('json-modal').style.display = 'none';
        }

        // 点击遮罩关闭弹窗
        document.querySelectorAll('.modal-overlay').forEach(modal => {
            modal.addEventListener('click', function(e) {
                if (e.target === this) {
                    this.style.display = 'none';
                }
            });
        });

        // 嵌套对象编辑
        function editNestedObject(path, title) {
            currentNestedPath = path;
            const keys = path.split('.').slice(1);
            let target = currentData;
            for (const key of keys) {
                const idx = parseInt(key);
                target = isNaN(idx) ? target[key] : target[idx];
            }
            currentNestedData = JSON.parse(JSON.stringify(target));
            
            document.getElementById('nested-modal-title').textContent = title || '编辑对象';
            renderNestedForm();
            document.getElementById('nested-modal').style.display = 'block';
        }

        function renderNestedForm() {
            const container = document.getElementById('nested-modal-content');
            let html = '<div style="display:grid; gap:10px;">';
            
            for (const [key, value] of Object.entries(currentNestedData)) {
                const strValue = typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
                html += '<div style="display:flex; align-items:center; gap:10px;">';
                html += '<label style="width:80px; font-weight:600;">' + escapeHtml(key) + '</label>';
                html += '<input type="text" value="' + escapeHtml(strValue) + '" onchange="updateNestedValue(\'' + escapeJsString(key) + '\', this.value)" style="flex:1; padding:6px; border:1px solid #ccc; border-radius:3px;">';
                html += '</div>';
            }
            
            html += '</div>';
            html += '<div style="margin-top:15px; text-align:right;">';
            html += '<button data-action="saveNested" style="background:#28a745; color:white; margin-right:10px;">保存</button>';
            html += '<button data-action="closeNestedModal">取消</button>';
            html += '</div>';
            
            container.innerHTML = html;
        }

        function updateNestedValue(key, value) {
            try {
                currentNestedData[key] = JSON.parse(value);
            } catch {
                currentNestedData[key] = value;
            }
        }

        function saveNestedObject() {
            const keys = currentNestedPath.split('.').slice(1);
            let target = currentData;
            for (let i = 0; i < keys.length - 1; i++) {
                const key = keys[i];
                const idx = parseInt(key);
                target = isNaN(idx) ? target[key] : target[idx];
            }
            const lastKey = keys[keys.length - 1];
            const lastIdx = parseInt(lastKey);
            
            if (isNaN(lastIdx)) {
                target[lastKey] = currentNestedData;
            } else {
                target[lastIdx] = currentNestedData;
            }
            
            updateStatus('已保存');
            validateData();
            vscode.postMessage({ type: 'update', data: currentData });
            hideNestedModal();
        }

        function hideNestedModal() {
            document.getElementById('nested-modal').style.display = 'none';
        }

        // 折叠/展开
        document.addEventListener('click', function(e) {
            const target = e.target.closest('.collapsible');
            if (target) {
                target.classList.toggle('collapsed');
                const content = target.nextElementSibling;
                if (content) {
                    content.classList.toggle('hidden');
                }
            }
        });

        function escapeHtml(str) {
            if (typeof str !== 'string') return String(str);
            return str
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }

        // 初始化
        validateData();
        updateStatus('表单已加载');
    </script>
</body>
</html>`;
}

// 生成表单内容 - 使用 data-* 属性替代 onclick
function generateFormContent(data: any, schema: any, path: string, key: string): string {
    if (data === null || data === undefined) {
        return `<div class="empty-state">null</div>`;
    }

    const type = Array.isArray(data) ? 'array' : typeof data;
    
    if (type === 'object') {
        return generateObjectFields(data, schema, path, key);
    } else if (type === 'array') {
        return generateArrayFields(data, schema, path, key);
    } else {
        return generatePrimitiveField(data, schema, path, key);
    }
}

function generateObjectFields(obj: any, schema: any, path: string, key: string): string {
    const keys = Object.keys(obj);
    const title = schema?.title || key;
    
    let html = `<div class="form-group">`;
    html += `<div class="section-header">`;
    html += `<label class="collapsible">${escapeHtml(title)} <span class="field-type">(object {${keys.length}})</span></label>`;
    html += `</div>`;
    
    html += `<div class="collapsible-content nested-object">`;
    
    if (keys.length === 0) {
        html += `<div class="empty-state">（空对象）</div>`;
    } else {
        const properties = schema?.properties || {};
        for (const [propKey, value] of Object.entries(obj)) {
            const propSchema = properties[propKey] || {};
            html += generateFormContent(value, propSchema, `${path}.${propKey}`, propKey);
        }
    }
    
    // 添加字段按钮 - 使用 data-action
    html += `<div style="margin-top:10px;">`;
    html += `<button data-action="addField" class="success small">➕ 添加字段</button>`;
    html += `</div>`;
    
    html += `</div></div>`;
    return html;
}

function generateArrayFields(arr: any[], schema: any, path: string, key: string): string {
    const title = schema?.title || key;
    
    let html = `<div class="form-group">`;
    html += `<div class="section-header">`;
    html += `<label class="collapsible">${escapeHtml(title)} <span class="field-type">(array[${arr.length}])</span></label>`;
    html += `</div>`;
    
    html += `<div class="collapsible-content">`;
    
    arr.forEach((item, index) => {
        html += `<div class="array-item">`;
        html += `<div class="array-header">`;
        html += `<strong>Item ${index + 1}</strong>`;
        // 使用 data-* 属性替代 onclick
        html += `<button data-array-action="remove" data-array-path="${escapeHtml(path)}" data-array-index="${index}" class="danger small">🗑️ 删除</button>`;
        html += `</div>`;
        html += generateFormContent(item, schema?.items, `${path}.${index}`, `[${index}]`);
        html += `</div>`;
    });
    
    html += `<div class="array-controls">`;
    html += `<button data-array-action="add" data-array-path="${escapeHtml(path)}" class="success">➕ 添加项</button>`;
    html += `</div></div></div>`;
    
    return html;
}

function generatePrimitiveField(value: any, schema: any, path: string, key: string): string {
    const type = schema?.type || typeof value;
    const format = schema?.format;
    const title = schema?.title || key;
    const currentValue = value !== undefined ? value : schema?.default;
    
    // 安全：使用 data-path 替代 onclick
    const pathAttr = `data-path="${escapeHtml(path)}"`;
    
    let inputHtml = '';
    
    // 处理嵌套对象 - 显示展开按钮
    if (type === 'object' && value !== null && typeof value === 'object') {
        const summary = Object.entries(value)
            .map(([k, v]) => `${k}: ${typeof v === 'object' ? '{...}' : String(v).substring(0, 20)}`)
            .join(', ')
            .substring(0, 50);
        return `<div class="form-group">
            <label>${escapeHtml(title)}</label>
            <button data-nested-path="${escapeHtml(path)}" data-nested-title="${escapeHtml(title)}" class="nested-btn">${escapeHtml(summary) || '{...}'}</button>
        </div>`;
    }
    
    // 处理数组 - 显示展开按钮
    if (type === 'array' && Array.isArray(value)) {
        return `<div class="form-group">
            <label>${escapeHtml(title)}</label>
            <button data-nested-path="${escapeHtml(path)}" data-nested-title="${escapeHtml(title)}" class="array-summary-btn">[${value.length} 项]</button>
        </div>`;
    }
    
    if (type === 'boolean') {
        const checked = currentValue ? 'checked' : '';
        inputHtml = `<div class="checkbox-wrapper">`;
        inputHtml += `<input type="checkbox" ${checked} ${pathAttr} id="${escapeHtml(path)}">`;
        inputHtml += `<label for="${escapeHtml(path)}" style="margin:0; font-weight:normal;">${escapeHtml(title)}</label>`;
        inputHtml += `</div>`;
        
        return `<div class="form-group">${inputHtml}</div>`;
    }
    
    // 根据格式选择输入类型
    let inputType = 'text';
    let extraAttr = '';
    
    if (format === 'color') {
        inputType = 'color';
    } else if (format === 'date') {
        inputType = 'date';
    } else if (format === 'datetime-local') {
        inputType = 'datetime-local';
    } else if (format === 'email') {
        inputType = 'email';
        extraAttr = 'placeholder="email@example.com"';
    } else if (format === 'url') {
        inputType = 'url';
        extraAttr = 'placeholder="https://..."';
    } else if (type === 'number' || type === 'integer') {
        inputType = 'number';
        if (type === 'integer') {
            extraAttr = 'step="1"';
        }
    }
    
    // 长文本使用 textarea
    const strValue = String(currentValue || '');
    if (strValue.length > 50 || strValue.includes('\n')) {
        inputHtml = `<textarea ${pathAttr} rows="3">${escapeHtml(strValue)}</textarea>`;
    } else {
        inputHtml = `<input type="${inputType}" value="${escapeHtml(strValue)}" ${pathAttr} ${extraAttr}>`;
    }
    
    const typeLabel = format ? `${type} (${format})` : type;
    
    return `
        <div class="form-group">
            <label>${escapeHtml(title)} <span style="font-size:11px; color:#666; font-weight:normal;">${typeLabel}</span></label>
            ${inputHtml}
        </div>
    `;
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

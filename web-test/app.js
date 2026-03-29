/**
 * JSON Schema Editor - Web 测试版主逻辑
 */

// 默认示例 JSON
const DEFAULT_EXAMPLE = {
    "name": "Jeremy Dorn",
    "age": 25,
    "favorite_color": "#ffa500",
    "gender": "male",
    "date": "2024-01-15",
    "email": "jeremy@example.com",
    "website": "https://example.com",
    "is_active": true,
    "score": 95.5,
    "location": {
        "city": "San Francisco",
        "state": "CA",
        "citystate": "San Francisco, CA"
    },
    "pets": [
        {
            "type": "dog",
            "name": "Walter",
            "age": 3
        }
    ],
    "tags": ["developer", "blogger"]
};

// 全局变量
let currentEditor = null;
let currentSchema = null;
let currentJson = null;

// 初始化
function init() {
    loadExample();
    updateStatus('json-status', '已加载示例数据', 'info');
}

// 加载示例
function loadExample() {
    document.getElementById('json-input').value = JSON.stringify(DEFAULT_EXAMPLE, null, 2);
    updateStatus('json-status', '已加载示例数据', 'info');
}

// 清空所有
function clearAll() {
    document.getElementById('json-input').value = '';
    document.getElementById('schema-output').value = '';
    document.getElementById('open-editor-btn').disabled = true;
    document.getElementById('editor-panel').style.display = 'none';
    currentEditor = null;
    currentSchema = null;
    currentJson = null;
    updateStatus('json-status', '已清空', 'info');
    updateStatus('schema-status', '', '');
}

// 生成 Schema
function generateSchema() {
    const input = document.getElementById('json-input').value.trim();
    
    if (!input) {
        updateStatus('json-status', '请先输入 JSON 数据', 'error');
        return;
    }

    try {
        // 解析 JSON
        const jsonData = JSON.parse(input);
        currentJson = jsonData;

        // 生成 Schema
        const schema = window.toJsonSchema(jsonData, {
            requiredByDefault: true,
            addTitles: true
        });

        // 添加标准头
        const fullSchema = {
            "$schema": "http://json-schema.org/draft-07/schema#",
            ...schema
        };

        currentSchema = fullSchema;

        // 显示 Schema
        document.getElementById('schema-output').value = JSON.stringify(fullSchema, null, 2);
        document.getElementById('open-editor-btn').disabled = false;

        updateStatus('json-status', '✓ JSON 解析成功', 'success');
        updateStatus('schema-status', '✓ Schema 生成成功', 'success');

        // 自动打开编辑器
        openEditor();

    } catch (error) {
        updateStatus('json-status', `✗ JSON 解析错误: ${error.message}`, 'error');
    }
}

// 打开可视化编辑器
function openEditor() {
    if (!currentSchema || !currentJson) {
        updateStatus('schema-status', '请先生成 Schema', 'error');
        return;
    }

    const editorPanel = document.getElementById('editor-panel');
    editorPanel.style.display = 'block';

    // 销毁旧编辑器
    if (currentEditor) {
        currentEditor.destroy();
    }

    // 创建新编辑器
    const editorElement = document.getElementById('json-editor');
    
    try {
        currentEditor = new JSONEditor(editorElement, {
            schema: currentSchema,
            startval: currentJson,
            theme: 'bootstrap4',
            iconlib: 'fontawesome4',
            show_errors: 'interaction',
            disable_edit_json: false,
            disable_properties: false,
            disable_array_add: false,
            disable_array_delete: false,
            disable_array_reorder: true,
            collapsed: false,
            disable_collapse: false,
            required_by_default: true,
            display_required_only: false,
            no_additional_properties: false,
            ajax: false,
            disable_array_copy: false,
            // 自定义按钮
            form_name_root: 'root'
        });

        // 监听变化
        currentEditor.on('change', () => {
            updateOutput();
        });

        // 监听就绪
        currentEditor.on('ready', () => {
            updateOutput();
            updateStatus('schema-status', '✓ 编辑器已就绪', 'success');
        });

        // 平滑滚动到编辑器
        editorPanel.scrollIntoView({ behavior: 'smooth' });

    } catch (error) {
        updateStatus('schema-status', `✗ 编辑器错误: ${error.message}`, 'error');
        console.error(error);
    }
}

// 更新输出显示
function updateOutput() {
    if (!currentEditor) return;

    try {
        const value = currentEditor.getValue();
        const errors = currentEditor.validate();

        const outputEl = document.getElementById('output-json');
        outputEl.textContent = JSON.stringify(value, null, 2);

        if (errors.length === 0) {
            updateStatus('schema-status', '✓ 数据有效', 'success');
        } else {
            updateStatus('schema-status', `✗ ${errors.length} 个验证错误`, 'error');
        }
    } catch (error) {
        console.error('Update output error:', error);
    }
}

// 下载 Schema
function downloadSchema() {
    if (!currentSchema) {
        alert('请先生成 Schema');
        return;
    }

    downloadFile(
        JSON.stringify(currentSchema, null, 2),
        'schema.json',
        'application/json'
    );
}

// 下载 JSON
function downloadJson() {
    if (!currentEditor) {
        alert('请先打开编辑器');
        return;
    }

    try {
        const value = currentEditor.getValue();
        downloadFile(
            JSON.stringify(value, null, 2),
            'data.json',
            'application/json'
        );
    } catch (error) {
        alert('下载失败: ' + error.message);
    }
}

// 下载文件辅助函数
function downloadFile(content, filename, contentType) {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// 更新状态显示
function updateStatus(elementId, message, type) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.className = 'status-bar';
    
    if (type === 'success') {
        el.classList.add('status-success');
    } else if (type === 'error') {
        el.classList.add('status-error');
    } else if (type === 'info') {
        el.classList.add('status-info');
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', init);

// 快捷键支持
document.addEventListener('keydown', (e) => {
    // Ctrl+Enter 生成 Schema
    if (e.ctrlKey && e.key === 'Enter') {
        generateSchema();
    }
});

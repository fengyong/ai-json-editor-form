import * as vscode from 'vscode';
import * as path from 'path';
import { generateSchemaForJson } from './core/schemaGenerator';
import { JsonEditorPanel } from './webview/editorPanel';
import { SchemaEditorPanel } from './webview/schemaEditorPanel';

export function activate(context: vscode.ExtensionContext) {
    console.log('JSON Schema Editor extension is now active');

    // ========== 从剪贴板快速编辑 ==========
    const quickEditCmd = vscode.commands.registerCommand(
        'jsonSchemaEditor.quickEdit',
        async () => {
            try {
                const clipboardContent = await vscode.env.clipboard.readText();
                if (!clipboardContent.trim()) {
                    vscode.window.showWarningMessage('剪贴板为空');
                    return;
                }

                let jsonData: any;
                try {
                    jsonData = JSON.parse(clipboardContent);
                } catch (e) {
                    vscode.window.showErrorMessage('剪贴板内容不是有效的 JSON');
                    return;
                }

                JsonEditorPanel.createOrShow(context.extensionUri, undefined, {
                    json: jsonData,
                    title: 'Quick Edit'
                });
            } catch (error) {
                vscode.window.showErrorMessage(`操作失败: ${error}`);
            }
        }
    );

    // ========== 编辑选中的 JSON ==========
    const editSelectionCmd = vscode.commands.registerCommand(
        'jsonSchemaEditor.editSelection',
        async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('请先打开编辑器');
                return;
            }

            const selectedText = editor.document.getText(editor.selection);
            if (!selectedText.trim()) {
                vscode.window.showWarningMessage('请先选中 JSON 文本');
                return;
            }

            try {
                const jsonData = JSON.parse(selectedText);
                JsonEditorPanel.createOrShow(context.extensionUri, undefined, {
                    json: jsonData,
                    title: 'Edit Selection'
                });
            } catch (e) {
                vscode.window.showErrorMessage('选中的文本不是有效的 JSON');
            }
        }
    );

    // ========== 新建 JSON 编辑器 ==========
    const newEditorCmd = vscode.commands.registerCommand(
        'jsonSchemaEditor.newJsonEditor',
        async () => {
            const templates = [
                { label: '空对象', data: {} },
                { label: '人员信息', data: { name: '', age: 0, email: '' } },
                { label: '配置文件', data: { name: '', version: '1.0.0', settings: {} } },
                { label: 'API 响应', data: { status: 'success', data: [], message: '' } },
                { label: '从剪贴板', data: null }
            ];

            const selected = await vscode.window.showQuickPick(
                templates.map(t => t.label),
                { placeHolder: '选择模板' }
            );

            if (!selected) return;

            let jsonData: any = {};

            if (selected === '从剪贴板') {
                try {
                    const clipboard = await vscode.env.clipboard.readText();
                    jsonData = JSON.parse(clipboard);
                } catch {
                    vscode.window.showErrorMessage('剪贴板中没有有效的 JSON');
                    return;
                }
            } else {
                const template = templates.find(t => t.label === selected);
                if (template) jsonData = template.data;
            }

            JsonEditorPanel.createOrShow(context.extensionUri, undefined, {
                json: jsonData,
                title: 'New JSON'
            });
        }
    );

    // ========== ⭐ 从 Schema 文件创建表单编辑器 ==========
    const editWithSchemaCmd = vscode.commands.registerCommand(
        'jsonSchemaEditor.editWithSchema',
        async (uri: vscode.Uri) => {
            let schemaUri = uri;
            
            // 如果没有提供 uri，让用户选择
            if (!schemaUri) {
                const files = await vscode.window.showOpenDialog({
                    canSelectMany: false,
                    filters: { 'JSON Schema': ['json'] },
                    openLabel: '选择 JSON Schema 文件'
                });
                if (files && files.length > 0) {
                    schemaUri = files[0];
                }
            }

            if (!schemaUri) return;

            try {
                // 读取 Schema - 使用异步 API
                const schemaContent = await vscode.workspace.fs.readFile(schemaUri);
                const schema = JSON.parse(new TextDecoder().decode(schemaContent));

                // 询问：基于 Schema 创建新数据，还是加载现有数据？
                const choice = await vscode.window.showQuickPick(
                    [
                        { label: '创建新数据', description: '基于 Schema 创建新的 JSON 数据' },
                        { label: '加载现有数据', description: '选择一个 JSON 文件并用此 Schema 编辑' }
                    ],
                    { placeHolder: '选择操作' }
                );

                if (!choice) return;

                if (choice.label === '创建新数据') {
                    // 基于 Schema 创建默认数据
                    const defaultData = generateDefaultDataFromSchema(schema);
                    SchemaEditorPanel.createOrShow(context.extensionUri, schemaUri.fsPath, {
                        schema: schema,
                        json: defaultData,
                        title: path.basename(schemaUri.fsPath, '.json')
                    });
                } else {
                    // 选择现有 JSON 文件
                    const dataFiles = await vscode.window.showOpenDialog({
                        canSelectMany: false,
                        filters: { 'JSON': ['json'] },
                        openLabel: '选择要编辑的 JSON 文件'
                    });

                    if (dataFiles && dataFiles.length > 0) {
                        const dataContent = await vscode.workspace.fs.readFile(dataFiles[0]);
                        const data = JSON.parse(new TextDecoder().decode(dataContent));
                        
                        SchemaEditorPanel.createOrShow(context.extensionUri, dataFiles[0].fsPath, {
                            schema: schema,
                            json: data,
                            title: path.basename(dataFiles[0].fsPath, '.json')
                        });
                    }
                }
            } catch (error) {
                vscode.window.showErrorMessage(`加载 Schema 失败: ${error}`);
            }
        }
    );

    // ========== 原有命令 ==========
    const generateSchemaCmd = vscode.commands.registerCommand(
        'jsonSchemaEditor.generateSchema',
        async (uri: vscode.Uri) => {
            let targetUri = uri || vscode.window.activeTextEditor?.document.uri;

            if (!targetUri) {
                const files = await vscode.window.showOpenDialog({
                    canSelectMany: false,
                    filters: { 'JSON': ['json'] },
                    openLabel: '选择 JSON 文件'
                });
                if (files?.length) targetUri = files[0];
            }

            if (targetUri) {
                const schemaPath = await generateSchemaForJson(targetUri.fsPath);
                if (schemaPath) {
                    const openEditor = await vscode.window.showInformationMessage(
                        'Schema 已生成！打开编辑器？',
                        '是', '否'
                    );
                    if (openEditor === '是') {
                        JsonEditorPanel.createOrShow(context.extensionUri, targetUri.fsPath);
                    }
                }
            }
        }
    );

    const openVisualEditorCmd = vscode.commands.registerCommand(
        'jsonSchemaEditor.openVisualEditor',
        (uri: vscode.Uri) => {
            let targetUri = uri || vscode.window.activeTextEditor?.document.uri;

            if (targetUri) {
                JsonEditorPanel.createOrShow(context.extensionUri, targetUri.fsPath);
            } else {
                vscode.commands.executeCommand('jsonSchemaEditor.newJsonEditor');
            }
        }
    );

    // 状态栏按钮
    const statusBarItem = vscode.window.createStatusBarItem(
        vscode.StatusBarAlignment.Right,
        100
    );
    statusBarItem.text = "$(json) JSON";
    statusBarItem.tooltip = "JSON Schema Editor";
    statusBarItem.command = 'jsonSchemaEditor.showMenu';
    statusBarItem.show();

    const showMenuCmd = vscode.commands.registerCommand(
        'jsonSchemaEditor.showMenu',
        async () => {
            const options = [
                { label: '$(clippy) 从剪贴板编辑', command: 'jsonSchemaEditor.quickEdit' },
                { label: '$(new-file) 新建 JSON', command: 'jsonSchemaEditor.newJsonEditor' },
                { label: '$(file-code) 从 Schema 创建', command: 'jsonSchemaEditor.editWithSchema' },
                { label: '$(edit) 编辑选中内容', command: 'jsonSchemaEditor.editSelection' },
            ];

            const selected = await vscode.window.showQuickPick(
                options.map(o => o.label),
                { placeHolder: '选择操作' }
            );

            if (selected) {
                const option = options.find(o => o.label === selected);
                if (option) vscode.commands.executeCommand(option.command);
            }
        }
    );

    context.subscriptions.push(
        quickEditCmd,
        editSelectionCmd,
        newEditorCmd,
        editWithSchemaCmd,
        generateSchemaCmd,
        openVisualEditorCmd,
        showMenuCmd,
        statusBarItem
    );
}

/**
 * 从 Schema 生成默认数据
 */
function generateDefaultDataFromSchema(schema: any): any {
    if (!schema || typeof schema !== 'object') return {};

    // 如果有 default，使用 default
    if (schema.default !== undefined) {
        return schema.default;
    }

    switch (schema.type) {
        case 'object':
            const obj: any = {};
            if (schema.properties) {
                for (const [key, propSchema] of Object.entries(schema.properties)) {
                    obj[key] = generateDefaultDataFromSchema(propSchema);
                }
            }
            return obj;

        case 'array':
            return [];

        case 'string':
            return '';

        case 'number':
        case 'integer':
            return schema.minimum || 0;

        case 'boolean':
            return schema.default !== undefined ? schema.default : false;

        default:
            return {};
    }
}

export function deactivate() {}

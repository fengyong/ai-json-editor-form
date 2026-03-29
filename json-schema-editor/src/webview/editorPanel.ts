import * as vscode from 'vscode';
import * as path from 'path';
import { findAssociatedSchema, loadSchema, generateSchema } from '../core/schemaGenerator';
import { generateFormHtml } from './formGenerator';

export interface EditorOptions {
    json?: any;
    title?: string;
    readOnly?: boolean;
}

export class JsonEditorPanel {
    public static currentPanel: JsonEditorPanel | undefined;
    public static readonly viewType = 'jsonSchemaEditor';

    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private _jsonFilePath: string | undefined;
    private _jsonData: any;
    private _schemaData: any;
    private _title: string;
    private _isDirty: boolean = false;

    public static createOrShow(
        extensionUri: vscode.Uri,
        filePath?: string,
        options?: EditorOptions
    ) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (JsonEditorPanel.currentPanel) {
            if (filePath) {
                JsonEditorPanel.currentPanel.updateFromFile(filePath);
            } else if (options?.json) {
                JsonEditorPanel.currentPanel.updateFromData(options.json, options.title);
            }
            JsonEditorPanel.currentPanel._panel.reveal(column);
            return;
        }

        const title = options?.title || (filePath ? path.basename(filePath) : 'JSON Editor');
        
        const panel = vscode.window.createWebviewPanel(
            JsonEditorPanel.viewType,
            `JSON: ${title}`,
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [extensionUri]
            }
        );

        JsonEditorPanel.currentPanel = new JsonEditorPanel(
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
        options?: EditorOptions
    ) {
        this._panel = panel;
        this._extensionUri = extensionUri;
        this._jsonFilePath = filePath;
        this._title = options?.title || 'JSON Editor';

        // 使用异步初始化
        this._init(filePath, options);

        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);
        
        this._panel.onDidChangeViewState(
            () => { if (this._panel.visible) { this._update(); } },
            null,
            this._disposables
        );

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
                        this._jsonData = message.data;
                        this._schemaData = generateSchema(message.data);
                        this._update();
                        break;
                }
            },
            null,
            this._disposables
        );
    }

    private async _init(filePath?: string, options?: EditorOptions) {
        if (filePath) {
            await this._loadFromFile(filePath);
        } else if (options?.json) {
            this._loadFromData(options.json);
        } else {
            this._jsonData = {};
            this._schemaData = { type: 'object' };
        }
        this._update();
    }

    private async _loadFromFile(filePath: string) {
        try {
            const fileUri = vscode.Uri.file(filePath);
            const content = await vscode.workspace.fs.readFile(fileUri);
            this._jsonData = JSON.parse(new TextDecoder().decode(content));

            const schemaPath = await findAssociatedSchema(filePath);
            if (schemaPath) {
                this._schemaData = await loadSchema(schemaPath);
            } else {
                this._schemaData = generateSchema(this._jsonData);
            }
            this._update();
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to load JSON: ${error}`);
            this._jsonData = {};
            this._schemaData = { type: 'object' };
            this._update();
        }
    }

    private _loadFromData(data: any) {
        this._jsonData = data;
        this._schemaData = generateSchema(data);
    }

    public async updateFromFile(filePath: string) {
        this._jsonFilePath = filePath;
        await this._loadFromFile(filePath);
    }

    public updateFromData(data: any, title?: string) {
        this._jsonData = data;
        this._schemaData = generateSchema(data);
        this._title = title || this._title;
        this._update();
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

        if (typeof this._jsonData !== 'object' || this._jsonData === null) {
            this._jsonData = {};
        }
        this._jsonData[name] = value;
        this._schemaData = generateSchema(this._jsonData);
        this._update();
        await this._handleUpdate(this._jsonData);
    }

    private async _confirmDelete(path: string, index: number) {
        const result = await vscode.window.showWarningMessage(
            '确定要删除这一项吗?',
            { modal: true },
            '删除'
        );
        if (result !== '删除') return;

        const keys = path.split('.').slice(1);
        let target = this._jsonData;
        
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            target = target[key];
        }
        
        if (Array.isArray(target) && index >= 0 && index < target.length) {
            target.splice(index, 1);
            this._update();
            await this._handleUpdate(this._jsonData);
        }
    }

    private _update() {
        this._panel.title = `JSON: ${this._title}${this._isDirty ? ' (未保存)' : ''}`;
        this._panel.webview.html = generateFormHtml(this._jsonData, this._schemaData);
    }

    private async _handleUpdate(data: any) {
        this._jsonData = data;
        this._isDirty = true;
        
        if (this._jsonFilePath) {
            try {
                const config = vscode.workspace.getConfiguration('jsonSchemaEditor');
                const autoSave = config.get<boolean>('autoSave', true);

                if (autoSave) {
                    const fileUri = vscode.Uri.file(this._jsonFilePath);
                    const content = new TextEncoder().encode(JSON.stringify(data, null, 2));
                    await vscode.workspace.fs.writeFile(fileUri, content);
                    this._isDirty = false;
                    this._panel.title = `JSON: ${this._title}`;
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
                const content = new TextEncoder().encode(JSON.stringify(data, null, 2));
                await vscode.workspace.fs.writeFile(uri, content);
                vscode.window.showInformationMessage(`已保存到 ${path.basename(uri.fsPath)}`);
                this._jsonFilePath = uri.fsPath;
                this._title = path.basename(uri.fsPath);
                this._update();
            } catch (error) {
                vscode.window.showErrorMessage(`保存失败: ${error}`);
            }
        }
    }

    public dispose() {
        JsonEditorPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) x.dispose();
        }
    }
}

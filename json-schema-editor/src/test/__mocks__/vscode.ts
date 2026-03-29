/**
 * VSCode API Mock
 * 用于单元测试
 * 
 * @author Kimi
 * @reviewer qoder
 */

export const window = {
    showInformationMessage: jest.fn(),
    showWarningMessage: jest.fn(),
    showErrorMessage: jest.fn(),
    showInputBox: jest.fn(),
    showQuickPick: jest.fn(),
    showSaveDialog: jest.fn(),
    showOpenDialog: jest.fn(),
    setStatusBarMessage: jest.fn(),
    createStatusBarItem: jest.fn(() => ({
        show: jest.fn(),
        dispose: jest.fn()
    })),
    activeTextEditor: undefined
};

export const workspace = {
    openTextDocument: jest.fn(),
    getConfiguration: jest.fn(() => ({
        get: jest.fn((key: string, defaultValue?: any) => defaultValue)
    })),
    fs: {
        readFile: jest.fn(),
        writeFile: jest.fn(),
        stat: jest.fn()
    }
};

export const commands = {
    registerCommand: jest.fn((cmd: string, handler: Function) => ({ dispose: jest.fn() })),
    executeCommand: jest.fn()
};

export const env = {
    clipboard: {
        readText: jest.fn(),
        writeText: jest.fn()
    }
};

export const Uri = {
    file: jest.fn((path: string) => ({ fsPath: path })),
    parse: jest.fn((uri: string) => ({ fsPath: uri }))
};

export const StatusBarAlignment = {
    Left: 1,
    Right: 2
};

export const ViewColumn = {
    One: 1,
    Two: 2,
    Three: 3
};

export const Disposable = {
    from: jest.fn()
};

export const ExtensionContext = {
    subscriptions: []
};

export default {
    window,
    workspace,
    commands,
    env,
    Uri,
    StatusBarAlignment,
    ViewColumn
};

/**
 * 操作历史管理器 - 支持 Undo/Redo
 * 使用命令模式实现
 * 
 * @author Kimi
 * @reviewer qoder
 */

import * as vscode from 'vscode';

/**
 * 操作命令接口
 */
export interface Command {
    /** 执行操作 */
    execute(): void;
    /** 撤销操作 */
    undo(): void;
    /** 操作描述，用于显示 */
    description: string;
    /** 时间戳 */
    timestamp: number;
}

/**
 * 数据修改命令
 */
export class DataChangeCommand implements Command {
    timestamp: number;
    
    constructor(
        private target: any,
        private path: string,
        private oldValue: any,
        private newValue: any,
        public description: string
    ) {
        this.timestamp = Date.now();
    }
    
    execute(): void {
        this.setValueAtPath(this.target, this.path, this.newValue);
    }
    
    undo(): void {
        this.setValueAtPath(this.target, this.path, this.oldValue);
    }
    
    private setValueAtPath(obj: any, path: string, value: any): void {
        const keys = path.split('.').slice(1); // 移除 'data' 前缀
        let target = obj;
        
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
    }
}

/**
 * 数组操作命令
 */
export class ArrayChangeCommand implements Command {
    timestamp: number;
    
    constructor(
        private target: any,
        private arrayPath: string,
        private operation: 'add' | 'remove',
        private index: number,
        private item: any,
        public description: string
    ) {
        this.timestamp = Date.now();
    }
    
    execute(): void {
        const arr = this.getArray();
        if (this.operation === 'add') {
            arr.splice(this.index, 0, this.item);
        } else {
            arr.splice(this.index, 1);
        }
    }
    
    undo(): void {
        const arr = this.getArray();
        if (this.operation === 'add') {
            arr.splice(this.index, 1);
        } else {
            arr.splice(this.index, 0, this.item);
        }
    }
    
    private getArray(): any[] {
        const keys = this.arrayPath.split('.').slice(1);
        let target = this.target;
        for (const key of keys) {
            const idx = parseInt(key);
            target = isNaN(idx) ? target[key] : target[idx];
        }
        return target;
    }
}

/**
 * 批量命令 - 用于组合多个操作
 */
export class BatchCommand implements Command {
    timestamp: number;
    
    constructor(
        private commands: Command[],
        public description: string
    ) {
        this.timestamp = Date.now();
    }
    
    execute(): void {
        this.commands.forEach(cmd => cmd.execute());
    }
    
    undo(): void {
        // 反向执行撤销
        for (let i = this.commands.length - 1; i >= 0; i--) {
            this.commands[i].undo();
        }
    }
}

/**
 * 历史管理器
 */
export class HistoryManager {
    private history: Command[] = [];
    private currentIndex = -1;
    private maxHistorySize = 50; // 最大历史记录数
    
    constructor(
        private onStateChange?: (data: any) => void,
        private dataRef?: { current: any }
    ) {}
    
    /**
     * 执行命令
     */
    execute(command: Command): void {
        // 执行命令
        command.execute();
        
        // 如果当前不在历史末尾，清除后面的历史
        if (this.currentIndex < this.history.length - 1) {
            this.history = this.history.slice(0, this.currentIndex + 1);
        }
        
        // 添加新命令
        this.history.push(command);
        this.currentIndex++;
        
        // 限制历史大小
        if (this.history.length > this.maxHistorySize) {
            this.history.shift();
            this.currentIndex--;
        }
        
        // 通知状态变化
        this.notifyStateChange();
    }
    
    /**
     * 撤销
     */
    undo(): boolean {
        if (this.currentIndex < 0) {
            return false; // 没有可撤销的操作
        }
        
        const command = this.history[this.currentIndex];
        command.undo();
        this.currentIndex--;
        
        this.notifyStateChange();
        return true;
    }
    
    /**
     * 重做
     */
    redo(): boolean {
        if (this.currentIndex >= this.history.length - 1) {
            return false; // 没有可重做的操作
        }
        
        this.currentIndex++;
        const command = this.history[this.currentIndex];
        command.execute();
        
        this.notifyStateChange();
        return true;
    }
    
    /**
     * 是否可以撤销
     */
    canUndo(): boolean {
        return this.currentIndex >= 0;
    }
    
    /**
     * 是否可以重做
     */
    canRedo(): boolean {
        return this.currentIndex < this.history.length - 1;
    }
    
    /**
     * 获取当前操作描述
     */
    getCurrentDescription(): string | null {
        if (this.currentIndex >= 0 && this.currentIndex < this.history.length) {
            return this.history[this.currentIndex].description;
        }
        return null;
    }
    
    /**
     * 获取撤销操作描述
     */
    getUndoDescription(): string | null {
        if (this.currentIndex >= 0) {
            return this.history[this.currentIndex].description;
        }
        return null;
    }
    
    /**
     * 获取重做操作描述
     */
    getRedoDescription(): string | null {
        if (this.currentIndex < this.history.length - 1) {
            return this.history[this.currentIndex + 1].description;
        }
        return null;
    }
    
    /**
     * 清除历史
     */
    clear(): void {
        this.history = [];
        this.currentIndex = -1;
    }
    
    /**
     * 获取历史大小
     */
    getHistorySize(): number {
        return this.history.length;
    }
    
    /**
     * 获取当前位置
     */
    getCurrentIndex(): number {
        return this.currentIndex;
    }
    
    /**
     * 获取历史摘要（用于调试）
     */
    getHistorySummary(): string[] {
        return this.history.map((cmd, idx) => 
            `${idx === this.currentIndex ? '> ' : '  '}${idx + 1}. ${cmd.description}`
        );
    }
    
    private notifyStateChange(): void {
        if (this.onStateChange && this.dataRef) {
            this.onStateChange(this.dataRef.current);
        }
    }
}

/**
 * 快捷键管理器
 */
export class KeybindingManager {
    private disposables: vscode.Disposable[] = [];
    
    constructor(
        private historyManager: HistoryManager,
        private context: vscode.ExtensionContext
    ) {}
    
    /**
     * 注册快捷键
     */
    register(): void {
        // 撤销: Ctrl+Z / Cmd+Z
        const undoCmd = vscode.commands.registerCommand(
            'jsonSchemaEditor.undo',
            () => {
                if (this.historyManager.undo()) {
                    const desc = this.historyManager.getCurrentDescription();
                    vscode.window.setStatusBarMessage(
                        `已撤销: ${desc || '上一操作'}`,
                        2000
                    );
                }
            }
        );
        
        // 重做: Ctrl+Shift+Z / Cmd+Shift+Z
        const redoCmd = vscode.commands.registerCommand(
            'jsonSchemaEditor.redo',
            () => {
                if (this.historyManager.redo()) {
                    const desc = this.historyManager.getRedoDescription();
                    vscode.window.setStatusBarMessage(
                        `已重做: ${desc || '下一操作'}`,
                        2000
                    );
                }
            }
        );
        
        this.disposables.push(undoCmd, redoCmd);
        this.context.subscriptions.push(undoCmd, redoCmd);
    }
    
    /**
     * 清理资源
     */
    dispose(): void {
        this.disposables.forEach(d => d.dispose());
        this.disposables = [];
    }
}

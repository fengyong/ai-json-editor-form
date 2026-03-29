# 🚀 Qoder 开发历险记 · 第三集：全自动生成配置页

> **"让 JSON 像 Excel 一样优雅"**

![screenshot](classroom-table-screenshot.png)

## 📖 前情提要

上一集我们说到，Qoder 已经能够自动生成表单了。但产品经理看了看说：

> *"这个对象数组的展示方式...不太行啊，10个学生要展开10个卡片，太占地方了！"*

没错，就像你用 JSON 配置了一个班级，里面有10个学生，每个学生的信息都是一个对象。传统的表单渲染会把它们堆成一坨，展开折叠都要点半天。

**我们需要一个表格！像 Excel 那样的表格！**

---

## 🎯 本集任务：Table 模式大作战

### 问题分析

先给大家看看我们要处理的数据长啥样：

```json
{
  "className": "三年级二班",
  "teacher": { "name": "张老师", "subject": "数学" },
  "students": [
    { "id": "2024001", "name": "王小明", "gender": "男", "age": 9, 
      "scores": { "math": 95, "chinese": 88, "english": 92 } },
    { "id": "2024002", "name": "李小红", "gender": "女", "age": 9, 
      "scores": { "math": 98, "chinese": 95, "english": 96 } },
    // ... 还有8个学生
  ]
}
```

**痛点很明显：**
- 学生列表是数组，每个学生是一个对象
- 传统表单会把每个学生渲染成一个可折叠的卡片
- 想看所有学生的成绩？得一个个展开
- 想对比两个学生的数据？来回切换累死人

**理想状态：**

像 Excel 那样，一行一个学生，所有字段平铺展示，直接 inline 编辑！

---

## 🔧 技术方案：Schema 里的 format 字段

JSON Schema 规范其实早就考虑到了这一点。除了 `type` 字段，还有一个 `format` 字段可以用来提示渲染方式。

### 三种布局模式

我们设计了三种 `format` 来应对不同场景：

| format | 适用场景 | 效果 |
|--------|----------|------|
| `grid` | 普通对象 | 字段并排显示，像表单 |
| `table` | 对象数组 | **Excel 风格，一行一个元素** |
| `tabs` | 复杂对象数组 | 标签页切换 |

### 给学生列表加上 table 格式

```json
{
  "students": {
    "title": "学生列表",
    "type": "array",
    "format": "table",  // ⭐ 关键！
    "items": {
      "type": "object",
      "properties": {
        "id": { "title": "学号", "type": "string" },
        "name": { "title": "姓名", "type": "string" },
        "gender": { "title": "性别", "type": "string", "enum": ["男", "女"] },
        "age": { "title": "年龄", "type": "integer" },
        "scores": {
          "title": "成绩",
          "type": "object",
          "format": "grid",
          "properties": {
            "math": { "title": "数学", "type": "integer" },
            "chinese": { "title": "语文", "type": "integer" },
            "english": { "title": "英语", "type": "integer" }
          }
        }
      }
    }
  }
}
```

就这么简单，加一行 `"format": "table"`，整个世界都清爽了！

---

## 💻 前端实现：纯 CSS Grid + Table

### 方案选择

一开始想直接用现成的表格库，比如 ag-grid 或者handsontable。但是：
- 体积太大，一个表格库几百 KB
- 样式不好定制，要跟 VSCode 主题适配
- 依赖复杂，容易出问题

**最终决定：纯 CSS 手写！**

### Grid 布局（外层）

普通对象用 CSS Grid，12 列系统：

```css
.form-grid {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 15px;
}

.grid-col-6 {
    grid-column: span 6;  /* 占一半宽度 */
}
```

这样 "邮箱" 和 "电话" 就可以并排显示，各占 6 列。

### Table 布局（数组）

对象数组用原生 `<table>`，简单粗暴但有效：

```css
.data-table {
    width: 100%;
    border-collapse: collapse;
}

.data-table th,
.data-table td {
    padding: 10px;
    border: 1px solid var(--vscode-panel-border, #ddd);
}
```

### 渲染逻辑

核心代码就是一个递归渲染函数：

```typescript
function renderSchemaNode(data, schema, path, key) {
    const type = schema.type || typeof data;
    
    if (type === 'object') {
        if (schema.format === 'grid') {
            return renderGridObject(data, schema, path, key);
        }
        return renderObject(data, schema, path, key);
    }
    
    if (type === 'array') {
        if (schema.format === 'table') {
            return renderTableArray(data, schema, path, key);  // ⭐
        }
        return renderArray(data, schema, path, key);
    }
    
    return renderPrimitive(data, schema, path, key);
}
```

`renderTableArray` 就是专门处理表格渲染的函数：

1. 遍历数组，每个学生生成一行 `<tr>`
2. 遍历 Schema 的 `properties`，每个字段生成一个单元格 `<td>`
3. 根据字段类型渲染不同的输入控件（input、select、checkbox）
4. 操作列加上"删除"按钮

---

## 🎨 效果展示

最终效果就是截图里那样：

- **班级名称**：普通的文本输入框
- **班主任信息**：Grid 布局，邮箱电话并排
- **学生列表**：**Table 表格！** 
  - 10个学生，10行
  - 学号、姓名、性别、年龄、成绩、爱好、住址，整齐排列
  - 性别是下拉选择（enum）
  - 成绩嵌套了 Grid，数学语文英语并排
  - 每行最后有删除按钮

**产品经理看了直呼内行！**

---

## 🚀 自动生成 Schema 也支持 Table

手动写 Schema 太麻烦？我们还让自动生成也支持 Table！

当插件检测到 "对象数组" 时，会自动加上 `"format": "table"`：

```typescript
if (node.type === 'array' && node.items?.type === 'object') {
    if (!node.format) {
        node.format = 'table';  // 自动标记！
    }
}
```

所以即使你只有一个 JSON 文件，没有手写 Schema，右键 "Generate JSON Schema" 也能生成带 Table 标记的 Schema！

---

## 📊 对比：Before vs After

| 场景 | 传统表单 | Table 模式 |
|------|----------|------------|
| 查看10个学生 | 展开10个卡片，滚动半天 | 一眼看完所有数据 |
| 对比成绩 | 记住一个，展开另一个 | 左右直接对比 |
| 修改数据 | 展开 → 修改 → 折叠 | 直接 inline 编辑 |
| 删除学生 | 找到卡片 → 点删除 → 确认 | 点行末删除按钮 |

**效率提升 300%！**（我瞎说的，但确实快多了）

---

## 🎁 彩蛋：完全离线

顺带一提，这个表单渲染引擎是完全自研的，纯 JavaScript，没有任何外部依赖。

- 不依赖 CDN（之前用 json-editor CDN 经常加载失败）
- 体积只有 30KB
- 完全内嵌在插件里
- 支持 VSCode 主题自适应

妈妈再也不用担心网络问题了！

---

## 📚 本集总结

**核心知识点：**
1. JSON Schema 的 `format` 字段可以控制渲染方式
2. `format: table` 让对象数组变成 Excel 表格
3. `format: grid` 让对象字段并排显示
4. 纯 CSS 实现比第三方库更轻量可控

**使用方式：**
```bash
# 1. 安装插件
code --install-extension json-schema-editor-0.1.0.vsix

# 2. 右键你的 JSON Schema
# 3. 选择 "Edit with Schema"
# 4. 享受 Table 模式！
```

---

## 🎬 预告

下一集，我们要挑战更复杂的情况：

> **"如果这个配置项的显示，要根据另一个配置项的值来决定呢？"**

是的，我们要支持 **条件字段（if-then-else）** 了！

比如：当 "类型" 选择 "VIP" 时，才显示 "VIP 等级" 字段。

敬请期待 **第四集：条件渲染大作战！**

---

*本文由 Qoder 自动生成，人类稍微润色。*
*截图里的学生数据均为虚构，如有雷同，纯属巧合。*

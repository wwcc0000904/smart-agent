# 🤖 Smart Agent - 智能助手

一个功能完整的 Agent 网页程序，支持工具调用、记忆功能和多 AI 提供商接入。

## ✨ 功能特性

### 🧰 工具系统
- **计算器** - 执行数学计算（支持 + - * / % ^ 运算符）
- **天气查询** - 查询指定城市天气（可扩展为真实 API）
- **时间查询** - 获取当前日期时间
- **搜索功能** - 信息搜索（模拟/可扩展）
- **待办管理** - 添加、查看、删除待办事项
- **记忆功能** - 存储和检索重要信息

### 🧠 记忆系统
- 对话历史持久化（按会话 ID）
- 上下文保持（最近 20 条消息）
- 待办事项记忆
- 自定义键值对存储

### 🤖 AI 提供商支持
- **DeepSeek** ⭐ (推荐) - 国产、便宜、无需代理，需要 DEEPSEEK_API_KEY
- **Claude** (Anthropic) - 智能、推理强，需要 ANTHROPIC_API_KEY
- **OpenAI** (GPT) - 稳定、速度快，需要 OPENAI_API_KEY
- **本地模式** - 无需 API Key，基础功能可用

**推荐配置优先级：**
1. DeepSeek（国内直接访问，价格便宜）
2. Claude（推理能力最强）
3. OpenAI（生态完善）
4. 本地模式（无需配置，功能受限）

## 🚀 快速开始

### 1. 安装依赖

```bash
cd agent-web
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 文件，添加你的 API Key
```

### 3. 启动服务器

```bash
npm start
# 或开发模式（自动重启）
npm run dev
```

### 4. 访问应用

打开浏览器访问: http://localhost:3000

## 📁 项目结构

```
agent-web/
├── server/
│   └── index.js          # Express 后端服务器
├── public/
│   ├── index.html        # 主页面
│   ├── styles.css        # 样式文件
│   └── app.js            # 前端逻辑
├── .env.example          # 环境变量示例
├── package.json          # 项目配置
└── README.md             # 说明文档
```

## 🔧 工具使用示例

### 计算器
```
用户: 计算 123 * 456
Agent: 计算结果：123 * 456 = 56088
```

### 天气查询
```
用户: 北京天气怎么样？
Agent: 北京今天晴天，气温 25°C，湿度 45%
```

### 待办管理
```
用户: 添加待办: 完成项目报告
Agent: 已添加待办

用户: 查看我的待办
Agent: 你的待办事项：
1. 完成项目报告
```

### 记忆功能
```
用户: 记住我的名字是张三
Agent: 已记住

用户: 我叫什么名字？
Agent: 你的名字是张三
```

## 🔌 API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/status | 获取服务器状态 |
| GET | /api/tools | 获取可用工具列表 |
| POST | /api/chat | 发送聊天消息 |
| POST | /api/tool | 直接调用工具 |
| GET | /api/history/:sessionId | 获取对话历史 |
| DELETE | /api/history/:sessionId | 清空对话历史 |

## 🎨 界面截图

- 深色主题设计
- 响应式布局（支持移动端）
- 工具面板快捷访问
- 实时打字指示器
- 工具执行结果展示

## 🛠️ 扩展开发

### 添加新工具

在 `server/index.js` 中的 `tools` 对象添加：

```javascript
myTool: {
  name: 'myTool',
  description: '工具描述',
  parameters: {
    param1: '参数1说明'
  },
  async execute({ param1 }, sessionId) {
    // 工具逻辑
    return { result: '执行结果' };
  }
}
```

同时在 `public/app.js` 的 `toolDefinitions` 中添加前端定义。

## 📄 License

MIT

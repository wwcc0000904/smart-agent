# 🔑 API Key 获取指南

## 推荐方案对比

| 方案 | 特点 | 适用场景 |
|------|------|----------|
| **Claude (推荐)** | 聪明、理解力强 | 复杂推理、代码分析 |
| **OpenAI** | 速度快、稳定 | 快速响应、成本敏感 |
| **本地模式** | 免费、无需网络 | 简单任务、离线使用 |

---

## 方案一：Claude API (推荐)

### 1. 注册账号
访问：https://console.anthropic.com/

### 2. 获取 API Key
1. 登录后点击 "Get API keys"
2. 点击 "Create Key"
3. 复制生成的 key (以 `sk-ant-` 开头)

### 3. 配置到 .env 文件
```bash
# 编辑 .env 文件
ANTHROPIC_API_KEY=sk-ant-api03-xxxxxxxxxxxx
```

### 4. 充值（可选）
- 新账号有 $5 免费额度
- 后续使用需要充值
- Claude 3.5 Sonnet: ~$3 / 100万 tokens

---

## 方案二：OpenAI API

### 1. 注册账号
访问：https://platform.openai.com/

### 2. 获取 API Key
1. 登录后进入 API keys 页面
2. 点击 "Create new secret key"
3. 复制生成的 key (以 `sk-` 开头)

### 3. 配置到 .env 文件
```bash
# 编辑 .env 文件
OPENAI_API_KEY=sk-xxxxxxxxxxxx
```

### 4. 充值
- 新账号有 $5 免费额度（3个月有效）
- GPT-4o-mini: ~$0.15 / 100万 tokens（非常便宜）

---

## 方案三：使用中转服务（国内推荐）

如果无法直接访问 Claude/OpenAI，可以使用国内中转服务：

### 推荐中转平台
- [OpenRouter](https://openrouter.ai/) - 支持多种模型
- [Together AI](https://www.together.ai/) - 开源模型
- [AI Hub](https://aihubmix.com/) - 国内可用

### 配置方式
中转服务通常提供兼容 OpenAI API 格式的接口：

```bash
# 修改 server/index.js 中的 OpenAI 配置
const openai = new OpenAI({
  apiKey: '你的中转key',
  baseURL: 'https://中转地址.com/v1'  // 添加这一行
});
```

---

## 快速测试 API Key 是否有效

### 测试 Claude
```bash
curl https://api.anthropic.com/v1/messages \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "content-type: application/json" \
  -d '{
    "model": "claude-3-sonnet-20240229",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

### 测试 OpenAI
```bash
curl https://api.openai.com/v1/chat/completions \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

---

## 费用参考

### Claude 价格（每100万 tokens）
| 模型 | 输入 | 输出 |
|------|------|------|
| Claude 3 Opus | $15 | $75 |
| Claude 3.5 Sonnet | $3 | $15 |
| Claude 3 Haiku | $0.25 | $1.25 |

### OpenAI 价格（每100万 tokens）
| 模型 | 输入 | 输出 |
|------|------|------|
| GPT-4o | $5 | $15 |
| GPT-4o-mini | $0.15 | $0.60 |
| GPT-3.5-turbo | $0.50 | $1.50 |

💡 **建议**：日常使用 GPT-4o-mini 或 Claude 3 Haiku 足够，成本很低。

---

## 配置后重启服务器

```bash
# 编辑完 .env 后，重启服务器
cd agent-web
pkill -f "node server/index.js"
npm start
```

---

## 常见问题

**Q: 没有 API Key 能用吗？**  
A: 可以！本地模式完全免费，支持所有工具功能，只是 AI 回复质量稍差。

**Q: API Key 保存在哪里安全吗？**  
A: 保存在 `.env` 文件中，不会被提交到 git（已添加到 .gitignore）。

**Q: 如何切换 AI 提供商？**  
A: 在网页左侧边栏选择，或在 `.env` 中配置多个 key，系统会自动选择可用的。

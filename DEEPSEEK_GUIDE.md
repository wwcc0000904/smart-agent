# 🔥 DeepSeek 接入指南

## 为什么推荐 DeepSeek？

| 对比项 | DeepSeek | Claude | OpenAI |
|--------|----------|--------|--------|
| **中文能力** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ |
| **价格** | ⭐⭐⭐⭐⭐ 极便宜 | ⭐⭐⭐ 较贵 | ⭐⭐⭐⭐ 便宜 |
| **推理能力** | ⭐⭐⭐⭐⭐ R1很强 | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ |
| **国内访问** | ⭐⭐⭐⭐⭐ 直接访问 | ⭐⭐ 需代理 | ⭐⭐ 需代理 |
| **工具调用** | ⭐⭐⭐⭐ 支持 | ⭐⭐⭐⭐⭐ 支持 | ⭐⭐⭐⭐⭐ 支持 |

**优势总结：**
- ✅ 国产，国内直接访问
- ✅ 便宜（比 Claude 便宜 10-20 倍）
- ✅ 中文理解好
- ✅ DeepSeek-R1 推理能力接近 o1

---

## 快速开始

### 1. 注册 DeepSeek

访问：https://platform.deepseek.com/

- 用邮箱或手机号注册
- 完成实名认证（需要身份证）
- 新用户有 5000 万 tokens 免费额度

### 2. 创建 API Key

1. 登录后进入「API Keys」页面
2. 点击「创建 API Key」
3. 复制生成的 Key（以 `sk-` 开头）

### 3. 配置到项目

编辑 `.env` 文件：

```bash
# 填写你的 API Key
DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxx

# 选择模型
DEEPSEEK_MODEL=deepseek-reasoner    # R1 推理模型（推荐）
# DEEPSEEK_MODEL=deepseek-chat       # V3 通用模型（更快更便宜）
```

### 4. 重启服务器

```bash
pkill -f "node server/index.js"
npm start
```

### 5. 验证

访问 http://localhost:3000，左侧状态显示「已连接」即可使用。

---

## 模型选择

### deepseek-chat (V3)
- **用途**：日常对话、代码生成、工具调用
- **速度**：快
- **价格**：1元/百万 tokens
- **特点**：通用能力强，性价比高

### deepseek-reasoner (R1)
- **用途**：复杂推理、数学、逻辑分析
- **速度**：稍慢（会显示思考过程）
- **价格**：4元/百万 tokens
- **特点**：推理能力接近 Claude 3.5，会展示思维链

**推荐**：日常使用选 `deepseek-chat`，复杂问题选 `deepseek-reasoner`

---

## 费用参考

### DeepSeek 价格

| 模型 | 输入价格 | 输出价格 |
|------|----------|----------|
| deepseek-chat | ¥1/百万 tokens | ¥1/百万 tokens |
| deepseek-reasoner | ¥2/百万 tokens | ¥8/百万 tokens |

对比：Claude 3.5 Sonnet 约 $3/百万 tokens（约 ¥21）

**结论**：DeepSeek 比 Claude 便宜 **10-20 倍**

### 实际花费估算

| 使用场景 | 月消耗 | 费用 |
|----------|--------|------|
| 轻度使用（每天 50 轮） | 500万 tokens | ¥5 |
| 中度使用（每天 200 轮） | 2000万 tokens | ¥20 |
| 重度使用（每天 1000 轮） | 1亿 tokens | ¥100 |

---

## API 测试

### 测试连通性

```bash
curl https://api.deepseek.com/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $DEEPSEEK_API_KEY" \
  -d '{
    "model": "deepseek-chat",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

### 测试工具调用

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "计算 123 * 456",
    "provider": "deepseek",
    "useTools": true
  }'
```

---

## 常见问题

**Q: DeepSeek 支持工具调用吗？**  
A: 支持！我们的系统已完整支持 DeepSeek 的 Function Calling。

**Q: 需要代理吗？**  
A: 不需要！DeepSeek 是国内服务，直接访问。

**Q: 和 Claude 比怎么样？**  
A: DeepSeek-R1 推理能力接近 Claude 3.5，但价格便宜很多。日常使用推荐 DeepSeek。

**Q: 新用户有多少免费额度？**  
A: 5000万 tokens，个人使用能用很久。

**Q: 如何充值？**  
A: 平台支持支付宝、微信充值，最低充值 1 元。

---

## 切换指南

如果想从其他模型切换到 DeepSeek：

1. **从 Claude 切换**：直接改 `.env`，DeepSeek 更便宜
2. **从 OpenAI 切换**：API 格式兼容，无缝切换
3. **从本地模式升级**：配置 Key 后立即获得推理能力

---

## 一句话总结

> DeepSeek = 国产 + 便宜 + 强大 + 无需代理
> 
> **推荐配置**：`deepseek-reasoner` 用于推理任务，`deepseek-chat` 用于日常对话

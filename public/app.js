// ============ Smart Agent 前端核心 ============

const API_BASE = '';
let currentSession = 'default';
let isLoading = false;
let messageHistory = [];

// 工具定义
const toolDefinitions = {
  // ============ 基础工具 ============
  calculator: {
    title: '计算器',
    description: '执行数学计算',
    icon: '🧮',
    fields: [
      { name: 'expression', label: '数学表达式', type: 'text', placeholder: '如: 1 + 2 * 3 或 2^10', required: true }
    ]
  },
  weather: {
    title: '天气查询',
    description: '查询城市天气',
    icon: '🌤',
    fields: [
      { name: 'city', label: '城市', type: 'text', placeholder: '如: 北京', required: true }
    ]
  },
  datetime: {
    title: '时间查询',
    description: '获取当前时间',
    icon: '🕐',
    fields: []
  },
  search: {
    title: '搜索',
    description: '搜索信息',
    icon: '🔍',
    fields: [
      { name: 'query', label: '搜索关键词', type: 'text', placeholder: '输入搜索内容', required: true }
    ]
  },
  todo: {
    title: '待办事项',
    description: '管理待办任务',
    icon: '📋',
    fields: [
      {
        name: 'action',
        label: '操作',
        type: 'select',
        options: [
          { value: 'add', label: '添加待办' },
          { value: 'list', label: '查看待办' },
          { value: 'delete', label: '删除待办' },
          { value: 'clear', label: '清空待办' }
        ],
        required: true
      },
      { name: 'content', label: '待办内容', type: 'text', placeholder: '输入待办内容（添加时使用）' },
      { name: 'index', label: '序号', type: 'number', placeholder: '删除时填写序号' }
    ]
  },
  memory: {
    title: '记忆管理',
    description: '存储和检索信息',
    icon: '🧠',
    fields: [
      {
        name: 'action',
        label: '操作',
        type: 'select',
        options: [
          { value: 'set', label: '存储记忆' },
          { value: 'get', label: '获取记忆' },
          { value: 'list', label: '列出记忆' },
          { value: 'delete', label: '删除记忆' }
        ],
        required: true
      },
      { name: 'key', label: '键名', type: 'text', placeholder: '记忆的标识名称' },
      { name: 'value', label: '值', type: 'text', placeholder: '要存储的内容（存储时使用）' }
    ]
  },

  // ============ 文件操作工具 ============
  fileSearch: {
    title: '文件搜索',
    description: '搜索文件系统中的文件',
    icon: '📁',
    fields: [
      { name: 'pattern', label: '搜索模式', type: 'text', placeholder: '如: *.js, *.md, 或 *test*' },
      { name: 'path', label: '搜索路径', type: 'text', placeholder: './ 表示当前目录' },
      { name: 'keyword', label: '内容关键词', type: 'text', placeholder: '搜索文件内容（可选）' },
      { name: 'maxDepth', label: '最大深度', type: 'number', placeholder: '5' }
    ]
  },
  fileRead: {
    title: '读取文件',
    description: '读取文件内容',
    icon: '📄',
    fields: [
      { name: 'path', label: '文件路径', type: 'text', placeholder: '如: src/index.js', required: true },
      { name: 'limit', label: '最大行数', type: 'number', placeholder: '读取前N行（可选）' }
    ]
  },
  fileWrite: {
    title: '写入文件',
    description: '创建或修改文件',
    icon: '✏️',
    fields: [
      { name: 'path', label: '文件路径', type: 'text', placeholder: '如: notes.txt', required: true },
      { name: 'content', label: '文件内容', type: 'textarea', placeholder: '输入文件内容...', required: true, rows: 5 },
      { name: 'append', label: '追加模式', type: 'select', options: [{ value: 'false', label: '覆盖' }, { value: 'true', label: '追加' }] }
    ]
  },
  listDir: {
    title: '浏览目录',
    description: '列出目录内容',
    icon: '📂',
    fields: [
      { name: 'path', label: '目录路径', type: 'text', placeholder: './ 表示当前目录' },
      { name: 'showHidden', label: '显示隐藏文件', type: 'select', options: [{ value: 'false', label: '否' }, { value: 'true', label: '是' }] }
    ]
  },

  // ============ 系统工具 ============
  systemInfo: {
    title: '系统信息',
    description: '获取系统信息',
    icon: '💻',
    fields: []
  },
  processInfo: {
    title: '进程信息',
    description: '获取当前进程信息',
    icon: '⚙️',
    fields: []
  },

  // ============ 网络工具 ============
  httpRequest: {
    title: 'HTTP 请求',
    description: '发送网络请求',
    icon: '🌐',
    fields: [
      { name: 'url', label: '请求地址', type: 'text', placeholder: 'https://api.example.com/data', required: true },
      {
        name: 'method',
        label: '请求方法',
        type: 'select',
        options: [
          { value: 'GET', label: 'GET' },
          { value: 'POST', label: 'POST' },
          { value: 'PUT', label: 'PUT' },
          { value: 'DELETE', label: 'DELETE' }
        ]
      },
      { name: 'headers', label: '请求头 (JSON)', type: 'textarea', placeholder: '{"Authorization": "Bearer token"}', rows: 2 },
      { name: 'body', label: '请求体 (JSON)', type: 'textarea', placeholder: '{"key": "value"}', rows: 3 }
    ]
  },

  // ============ 开发工具 ============
  git: {
    title: 'Git 操作',
    description: '执行 Git 命令',
    icon: '📦',
    fields: [
      {
        name: 'command',
        label: 'Git 命令',
        type: 'select',
        options: [
          { value: 'status', label: 'status - 查看状态' },
          { value: 'log', label: 'log - 查看日志' },
          { value: 'diff', label: 'diff - 查看差异' },
          { value: 'branch', label: 'branch - 分支信息' },
          { value: 'remote', label: 'remote - 远程仓库' }
        ],
        required: true
      },
      { name: 'args', label: '额外参数', type: 'text', placeholder: '如: --oneline -10' }
    ]
  },
  command: {
    title: '命令执行',
    description: '执行系统命令（受限）',
    icon: '⌨️',
    fields: [
      { name: 'cmd', label: '命令', type: 'text', placeholder: '如: ls, pwd, cat', required: true },
      { name: 'args', label: '参数', type: 'text', placeholder: '命令参数' }
    ]
  },
  json: {
    title: 'JSON 处理',
    description: '解析和格式化 JSON',
    icon: '📋',
    fields: [
      {
        name: 'action',
        label: '操作',
        type: 'select',
        options: [
          { value: 'parse', label: '解析' },
          { value: 'stringify', label: '序列化' },
          { value: 'validate', label: '验证' },
          { value: 'pretty', label: '格式化' }
        ],
        required: true
      },
      { name: 'data', label: 'JSON 数据', type: 'textarea', placeholder: '{"key": "value"}', required: true, rows: 4 },
      { name: 'path', label: '路径（可选）', type: 'text', placeholder: '如: data.items.0.name' }
    ]
  },
  analyze: {
    title: '数据分析',
    description: '简单的数据统计',
    icon: '📊',
    fields: [
      { name: 'data', label: '数据', type: 'textarea', placeholder: '1, 2, 3, 4, 5 或 [1, 2, 3, 4, 5]', required: true },
      {
        name: 'type',
        label: '分析类型',
        type: 'select',
        options: [
          { value: 'stats', label: '综合统计' },
          { value: 'sum', label: '求和' },
          { value: 'avg', label: '平均值' },
          { value: 'max', label: '最大值' },
          { value: 'min', label: '最小值' }
        ]
      }
    ]
  }
};

// ============ 初始化 ============
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

async function initApp() {
  // 检查 API 状态
  await checkApiStatus();

  // 加载历史对话
  await loadHistory();

  // 聚焦输入框
  document.getElementById('userInput').focus();

  // 自动调整输入框高度
  autoResize(document.getElementById('userInput'));
}

// ============ API 状态检查 ============
async function checkApiStatus() {
  const statusEl = document.getElementById('apiStatus');
  statusEl.textContent = '检查中...';
  statusEl.className = 'status';

  try {
    const response = await fetch(`${API_BASE}/api/status`);
    const data = await response.json();

    const availableProviders = Object.entries(data.providers)
      .filter(([_, v]) => v)
      .map(([k]) => k);

    if (availableProviders.length > 1) {
      statusEl.textContent = `已连接 (${data.defaultProvider})`;
      statusEl.className = 'status connected';
    } else {
      statusEl.textContent = '本地模式';
      statusEl.className = 'status';
    }

    // 更新提供商选择状态
    updateProviderOptions(data.providers);
  } catch (e) {
    statusEl.textContent = '连接失败';
    statusEl.className = 'status error';
  }
}

function updateProviderOptions(providers) {
  const labels = document.querySelectorAll('.provider-selector label');
  labels.forEach(label => {
    const input = label.querySelector('input');
    const value = input.value;
    if (value !== 'auto' && value !== 'local' && !providers[value]) {
      label.style.opacity = '0.5';
      input.disabled = true;
    }
  });
}

// ============ 消息处理 ============
async function sendMessage() {
  const input = document.getElementById('userInput');
  const message = input.value.trim();

  if (!message || isLoading) return;

  // 添加用户消息到界面
  addMessage({
    role: 'user',
    content: message,
    timestamp: new Date()
  });

  // 清空输入框
  input.value = '';
  autoResize(input);

  // 发送到服务器
  await sendToServer(message);
}

async function sendToServer(message) {
  const useTools = document.getElementById('useTools').checked;
  const provider = document.querySelector('input[name="provider"]:checked').value;

  setLoading(true);

  try {
    const response = await fetch(`${API_BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        sessionId: currentSession,
        useTools,
        provider
      })
    });

    const data = await response.json();

    if (data.error) {
      addMessage({
        role: 'assistant',
        content: `❌ 错误: ${data.error}`,
        isError: true,
        timestamp: new Date()
      });
    } else {
      // 显示助手回复
      addMessage({
        role: 'assistant',
        content: data.content,
        toolCalls: data.toolCalls,
        provider: data.provider,
        timestamp: new Date()
      });

      // 显示工具结果
      if (data.toolResults && data.toolResults.length > 0) {
        data.toolResults.forEach(result => {
          showToolResult(result.tool, result.result || result.error);
        });
      }
    }
  } catch (e) {
    addMessage({
      role: 'assistant',
      content: `❌ 网络错误: ${e.message}`,
      isError: true,
      timestamp: new Date()
    });
  } finally {
    setLoading(false);
  }
}

// ============ UI 更新 ============
function addMessage({ role, content, isError = false, toolCalls = [], provider, timestamp }) {
  const messagesEl = document.getElementById('messages');
  const messageEl = document.createElement('div');
  messageEl.className = `message ${role}`;

  const time = timestamp ? new Date(timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '';
  const providerBadge = provider ? `<span class="provider-badge">${provider}</span>` : '';

  let toolCallsHtml = '';
  if (toolCalls && toolCalls.length > 0) {
    toolCallsHtml = toolCalls.map(tc => `
      <div class="tool-call">
        <div class="tool-call-header">🔧 调用工具: ${tc.tool}</div>
        <div class="tool-call-content">${JSON.stringify(tc.parameters, null, 2)}</div>
      </div>
    `).join('');
  }

  messageEl.innerHTML = `
    <div class="message-avatar">${role === 'user' ? '我' : '🤖'}</div>
    <div class="message-content" ${isError ? 'style="border-color: var(--error);"' : ''}>
      <div class="message-header">
        <span>${role === 'user' ? '我' : 'Agent'}</span>
        ${providerBadge}
        <span class="message-time">${time}</span>
      </div>
      <div class="message-text">${formatContent(content)}</div>
      ${toolCallsHtml}
    </div>
  `;

  messagesEl.appendChild(messageEl);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  // 保存到历史
  messageHistory.push({ role, content, timestamp });
}

function formatContent(content) {
  // 简单的 Markdown 格式转换
  return content
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br>');
}

function setLoading(loading) {
  isLoading = loading;
  const sendBtn = document.getElementById('sendBtn');

  if (loading) {
    sendBtn.disabled = true;
    sendBtn.innerHTML = `
      <div class="typing" style="padding: 0;">
        <span></span>
        <span></span>
        <span></span>
      </div>
    `;

    // 添加输入指示器
    const messagesEl = document.getElementById('messages');
    const typingEl = document.createElement('div');
    typingEl.className = 'message agent typing-message';
    typingEl.innerHTML = `
      <div class="message-avatar">🤖</div>
      <div class="message-content">
        <div class="typing">
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
    `;
    typingEl.id = 'typingIndicator';
    messagesEl.appendChild(typingEl);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  } else {
    sendBtn.disabled = false;
    sendBtn.innerHTML = `
      <span>发送</span>
      <svg viewBox="0 0 24 24" width="20" height="20">
        <path fill="currentColor" d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
      </svg>
    `;

    // 移除输入指示器
    const typingEl = document.getElementById('typingIndicator');
    if (typingEl) typingEl.remove();
  }
}

function showToolResult(tool, result) {
  const container = document.getElementById('toolResults');
  const resultEl = document.createElement('div');
  resultEl.className = 'tool-result-item';

  const isError = typeof result === 'string' && result.startsWith('错误');

  resultEl.innerHTML = `
    <div class="tool-result-header">
      <span class="tool-result-title" style="color: ${isError ? 'var(--error)' : 'var(--success)'}'">
        ${isError ? '❌' : '✅'} ${tool}
      </span>
      <button class="tool-result-close" onclick="this.parentElement.parentElement.remove()">×</button>
    </div>
    <div class="tool-result-content">${typeof result === 'object' ? JSON.stringify(result, null, 2) : result}</div>
  `;

  container.appendChild(resultEl);
  container.scrollTop = container.scrollHeight;

  // 5秒后自动消失
  setTimeout(() => {
    resultEl.style.opacity = '0';
    resultEl.style.transform = 'translateY(-10px)';
    setTimeout(() => resultEl.remove(), 300);
  }, 5000);
}

// ============ 工具使用 ============
function useTool(toolName) {
  const tool = toolDefinitions[toolName];
  if (!tool) return;

  const modal = document.getElementById('toolModal');
  const title = document.getElementById('toolModalTitle');
  const body = document.getElementById('toolModalBody');

  title.textContent = `${tool.icon} ${tool.title}`;

  if (tool.fields.length === 0) {
    // 无参数工具，直接执行
    executeDirectTool(toolName, {});
    return;
  }

  // 生成表单
  body.innerHTML = `
    <form class="tool-form" onsubmit="submitToolForm(event, '${toolName}')">
      ${tool.fields.map(field => `
        <label>
          <span>${field.label}${field.required ? ' *' : ''}</span>
          ${field.type === 'select'
            ? `<select name="${field.name}" ${field.required ? 'required' : ''}>
                ${field.options.map(opt => `<option value="${opt.value}">${opt.label}</option>`).join('')}
               </select>`
            : `<input
                type="${field.type}"
                name="${field.name}"
                placeholder="${field.placeholder || ''}"
                ${field.required ? 'required' : ''}
              >`
          }
        </label>
      `).join('')}
      <button type="submit">执行</button>
    </form>
  `;

  modal.classList.add('active');
}

function closeModal() {
  document.getElementById('toolModal').classList.remove('active');
}

async function submitToolForm(event, toolName) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const params = Object.fromEntries(formData.entries());

  closeModal();
  await executeDirectTool(toolName, params);
}

async function executeDirectTool(tool, parameters) {
  setLoading(true);

  try {
    const response = await fetch(`${API_BASE}/api/tool`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool,
        parameters,
        sessionId: currentSession
      })
    });

    const data = await response.json();

    if (data.error) {
      showToolResult(tool, `错误: ${data.error}`);
    } else {
      showToolResult(tool, data.result);

      // 添加系统消息
      addMessage({
        role: 'assistant',
        content: `已执行工具 **${tool}**\n\n\`\`\`json\n${JSON.stringify(data.result, null, 2)}\n\`\`\``,        timestamp: new Date()
      });
    }
  } catch (e) {
    showToolResult(tool, `错误: ${e.message}`);
  } finally {
    setLoading(false);
  }
}

// ============ 快捷操作 ============
function quickSend(text) {
  document.getElementById('userInput').value = text;
  sendMessage();
}

function quickAsk(text) {
  document.getElementById('userInput').value = text;
  document.getElementById('userInput').focus();
}

// ============ 历史记录 ============
async function loadHistory() {
  try {
    const response = await fetch(`${API_BASE}/api/history/${currentSession}`);
    const data = await response.json();

    if (data.messages && data.messages.length > 0) {
      // 清空欢迎消息
      document.getElementById('messages').innerHTML = '';

      // 加载历史消息
      data.messages.forEach(msg => {
        addMessage({
          role: msg.role,
          content: msg.content,
          timestamp: msg.timestamp,
          provider: msg.provider
        });
      });
    }
  } catch (e) {
    console.error('加载历史失败:', e);
  }
}

async function clearHistory() {
  if (!confirm('确定要清空对话历史吗？')) return;

  try {
    await fetch(`${API_BASE}/api/history/${currentSession}`, { method: 'DELETE' });

    // 清空界面
    document.getElementById('messages').innerHTML = `
      <div class="message system">
        <div class="message-content">
          <p>对话历史已清空</p>
        </div>
      </div>
    `;

    messageHistory = [];
  } catch (e) {
    alert('清空失败: ' + e.message);
  }
}

function exportHistory() {
  const data = {
    session: currentSession,
    exportTime: new Date().toISOString(),
    messages: messageHistory
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `chat-history-${currentSession}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// ============ 设置 ============
function showSettings() {
  document.getElementById('settingsModal').classList.add('active');
}

function closeSettings() {
  document.getElementById('settingsModal').classList.remove('active');
}

function changeSession() {
  const newSession = document.getElementById('sessionId').value.trim();
  if (newSession && newSession !== currentSession) {
    currentSession = newSession;
    document.getElementById('sessionInfo').textContent = `会话: ${currentSession}`;
    loadHistory();
  }
}

function changeTheme() {
  const theme = document.getElementById('theme').value;
  document.body.setAttribute('data-theme', theme);
}

// ============ 界面交互 ============
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('collapsed');
}

function handleKeyPress(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
}

function autoResize(textarea) {
  textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
}

// ============ 键盘快捷键 ============
document.addEventListener('keydown', (e) => {
  // ESC 关闭弹窗
  if (e.key === 'Escape') {
    closeModal();
    closeSettings();
  }

  // Ctrl/Cmd + / 聚焦输入框
  if ((e.ctrlKey || e.metaKey) && e.key === '/') {
    e.preventDefault();
    document.getElementById('userInput').focus();
  }

  // Ctrl/Cmd + Shift + C 清空对话
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') {
    e.preventDefault();
    clearHistory();
  }
});

// 点击弹窗外部关闭
document.querySelectorAll('.modal').forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.remove('active');
    }
  });
});

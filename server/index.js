const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs').promises;
const { exec } = require('child_process');
const util = require('util');
const os = require('os');
const axios = require('axios');
require('dotenv').config();

const execAsync = util.promisify(exec);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// ============ 记忆系统 ============
class MemorySystem {
  constructor() {
    this.sessions = new Map();
    this.maxMessages = 20;
  }

  getSession(sessionId) {
    if (!this.sessions.has(sessionId)) {
      this.sessions.set(sessionId, {
        messages: [],
        createdAt: new Date(),
        context: {}
      });
    }
    return this.sessions.get(sessionId);
  }

  addMessage(sessionId, role, content, metadata = {}) {
    const session = this.getSession(sessionId);
    session.messages.push({
      role,
      content,
      timestamp: new Date(),
      ...metadata
    });

    // 保持消息数量在限制内
    if (session.messages.length > this.maxMessages) {
      session.messages = session.messages.slice(-this.maxMessages);
    }
  }

  getHistory(sessionId, limit = 10) {
    const session = this.getSession(sessionId);
    return session.messages.slice(-limit);
  }

  getContext(sessionId, key) {
    const session = this.getSession(sessionId);
    return session.context[key];
  }

  setContext(sessionId, key, value) {
    const session = this.getSession(sessionId);
    session.context[key] = value;
  }

  clearSession(sessionId) {
    this.sessions.delete(sessionId);
  }
}

const memory = new MemorySystem();

// 工作目录配置
const WORKSPACE_DIR = process.env.WORKSPACE_DIR || process.cwd();

// 安全检查：确保路径在工作区内
function isPathSafe(targetPath) {
  const resolved = path.resolve(targetPath);
  const workspace = path.resolve(WORKSPACE_DIR);
  return resolved.startsWith(workspace);
}

// ============ 工具系统 ============
const tools = {
  // 计算器工具
  calculator: {
    name: 'calculator',
    description: '执行数学计算，如加减乘除、百分比等',
    parameters: {
      expression: '数学表达式，如 "1 + 2 * 3"'
    },
    async execute({ expression }) {
      try {
        // 安全验证：只允许数字和基本运算符
        if (!/^[\d\+\-\*\/\%\(\)\.\s\^]+$/.test(expression)) {
          return { error: '表达式包含非法字符' };
        }
        // 替换 ^ 为 ** 用于幂运算
        const safeExpr = expression.replace(/\^/g, '**');
        const result = Function('"use strict"; return (' + safeExpr + ')')();
        return { result, expression };
      } catch (e) {
        return { error: '计算错误: ' + e.message };
      }
    }
  },

  // 天气查询工具
  weather: {
    name: 'weather',
    description: '查询指定城市的天气信息',
    parameters: {
      city: '城市名称，如 "北京"、"上海"'
    },
    async execute({ city }) {
      // 模拟天气数据（实际可接入真实 API）
      const weathers = ['晴天', '多云', '阴天', '小雨', '大雨'];
      const temps = [18, 22, 25, 28, 30, 32];
      const weather = weathers[Math.floor(Math.random() * weathers.length)];
      const temp = temps[Math.floor(Math.random() * temps.length)];
      const humidity = 40 + Math.floor(Math.random() * 40);

      return {
        city,
        weather,
        temperature: temp,
        humidity: humidity + '%',
        wind: Math.floor(Math.random() * 5) + 1 + '级',
        updatedAt: new Date().toLocaleString('zh-CN')
      };
    }
  },

  // 时间工具
  datetime: {
    name: 'datetime',
    description: '获取当前日期和时间信息',
    parameters: {},
    async execute() {
      const now = new Date();
      return {
        datetime: now.toLocaleString('zh-CN'),
        date: now.toLocaleDateString('zh-CN'),
        time: now.toLocaleTimeString('zh-CN'),
        weekday: now.toLocaleDateString('zh-CN', { weekday: 'long' }),
        timestamp: now.getTime()
      };
    }
  },

  // 搜索工具（模拟）
  search: {
    name: 'search',
    description: '搜索信息（当前为模拟搜索）',
    parameters: {
      query: '搜索关键词'
    },
    async execute({ query }) {
      // 模拟搜索结果
      const mockResults = [
        { title: `${query} - 百度百科`, snippet: `这是关于${query}的详细介绍...` },
        { title: `${query} 的最新资讯`, snippet: `最新关于${query}的新闻动态...` },
        { title: `${query} 相关讨论`, snippet: `用户在论坛中关于${query}的讨论...` }
      ];
      return {
        query,
        results: mockResults,
        total: mockResults.length
      };
    }
  },

  // 待办事项工具
  todo: {
    name: 'todo',
    description: '管理待办事项，支持添加、查看、删除',
    parameters: {
      action: '操作类型: add/list/delete/clear',
      content: '待办内容（add时需要）',
      index: '待办序号（delete时需要）'
    },
    async execute({ action, content, index }, sessionId) {
      const todos = memory.getContext(sessionId, 'todos') || [];

      switch (action) {
        case 'add':
          if (!content) return { error: '请提供待办内容' };
          todos.push({ content, done: false, createdAt: new Date() });
          memory.setContext(sessionId, 'todos', todos);
          return { success: true, message: '已添加待办', todos };

        case 'list':
          return { todos: todos.map((t, i) => ({ index: i + 1, ...t })) };

        case 'delete':
          if (index === undefined || index < 1 || index > todos.length) {
            return { error: '无效的待办序号' };
          }
          const deleted = todos.splice(index - 1, 1);
          memory.setContext(sessionId, 'todos', todos);
          return { success: true, message: '已删除', deleted: deleted[0], todos };

        case 'clear':
          memory.setContext(sessionId, 'todos', []);
          return { success: true, message: '已清空所有待办' };

        default:
          return { error: '未知操作' };
      }
    }
  },

  // 记忆工具
  memory: {
    name: 'memory',
    description: '存储和检索重要信息',
    parameters: {
      action: '操作: set/get/list/delete',
      key: '记忆的键名',
      value: '记忆的值（set时需要）'
    },
    async execute({ action, key, value }, sessionId) {
      const memories = memory.getContext(sessionId, 'memories') || {};

      switch (action) {
        case 'set':
          if (!key || value === undefined) return { error: '请提供键和值' };
          memories[key] = { value, updatedAt: new Date() };
          memory.setContext(sessionId, 'memories', memories);
          return { success: true, message: '已记住' };

        case 'get':
          if (!key) return { error: '请提供键名' };
          const item = memories[key];
          return item ? { key, ...item } : { error: '未找到该记忆' };

        case 'list':
          return { memories: Object.entries(memories).map(([k, v]) => ({ key: k, ...v })) };

        case 'delete':
          delete memories[key];
          memory.setContext(sessionId, 'memories', memories);
          return { success: true, message: '已删除' };

        default:
          return { error: '未知操作' };
      }
    }
  },

  // ============ 文件操作工具 ============

  // 文件搜索工具
  fileSearch: {
    name: 'fileSearch',
    description: '搜索文件系统中的文件，支持按名称、类型、内容搜索',
    parameters: {
      pattern: '搜索模式，支持通配符如 "*.js"、"*.md"',
      path: '搜索路径（相对于工作目录），默认为 "./"',
      content: '是否搜索文件内容（较慢），true/false',
      keyword: '文件内容关键词（content为true时需要）',
      maxDepth: '最大搜索深度，默认为 5'
    },
    async execute({ pattern = '*', searchPath = './', content = 'false', keyword = '', maxDepth = '5' }) {
      try {
        const targetPath = path.join(WORKSPACE_DIR, searchPath);
        if (!isPathSafe(targetPath)) {
          return { error: '路径超出工作区范围' };
        }

        const results = [];
        const searchContent = content === 'true' || content === true;
        const depth = parseInt(maxDepth) || 5;

        async function searchDir(dir, currentDepth) {
          if (currentDepth > depth) return;

          const entries = await fs.readdir(dir, { withFileTypes: true });

          for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            const relativePath = path.relative(WORKSPACE_DIR, fullPath);

            if (entry.isDirectory()) {
              // 跳过 node_modules 和隐藏目录
              if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
              await searchDir(fullPath, currentDepth + 1);
            } else {
              // 文件名匹配 - 使用通配符转正则
              const matchPattern = pattern === '*' ||
                new RegExp('^' + pattern.replace(/\./g, '\\.').replace(/\*/g, '.*') + '$').test(entry.name);

              if (!matchPattern) continue;

              let contentMatch = true;
              if (searchContent && keyword) {
                try {
                  const fileContent = await fs.readFile(fullPath, 'utf-8');
                  contentMatch = fileContent.includes(keyword);
                } catch (e) {
                  contentMatch = false;
                }
              }

              if (contentMatch) {
                const stats = await fs.stat(fullPath);
                results.push({
                  name: entry.name,
                  path: relativePath,
                  size: formatFileSize(stats.size),
                  modified: stats.mtime.toISOString()
                });
              }
            }
          }
        }

        await searchDir(targetPath, 0);

        return {
          pattern,
          path: searchPath,
          total: results.length,
          results: results.slice(0, 50) // 限制结果数量
        };
      } catch (e) {
        return { error: '搜索失败: ' + e.message };
      }
    }
  },

  // 文件读取工具
  fileRead: {
    name: 'fileRead',
    description: '读取文件内容',
    parameters: {
      path: '文件路径（相对于工作目录）',
      encoding: '编码格式，默认为 utf-8',
      limit: '最大读取行数，默认全部'
    },
    async execute({ path: filePath, encoding = 'utf-8', limit = '' }) {
      try {
        const targetPath = path.join(WORKSPACE_DIR, filePath);
        if (!isPathSafe(targetPath)) {
          return { error: '路径超出工作区范围' };
        }

        const stats = await fs.stat(targetPath);
        if (stats.isDirectory()) {
          return { error: '这是一个目录，请使用 fileSearch 浏览' };
        }

        // 检查文件大小（限制 10MB）
        if (stats.size > 10 * 1024 * 1024) {
          return { error: '文件过大（超过 10MB），无法读取' };
        }

        let content = await fs.readFile(targetPath, encoding);
        const lines = content.split('\n');
        const maxLines = limit ? parseInt(limit) : lines.length;

        return {
          path: filePath,
          size: formatFileSize(stats.size),
          lines: Math.min(lines.length, maxLines),
          totalLines: lines.length,
          content: lines.slice(0, maxLines).join('\n')
        };
      } catch (e) {
        return { error: '读取失败: ' + e.message };
      }
    }
  },

  // 文件写入工具
  fileWrite: {
    name: 'fileWrite',
    description: '写入文件内容（会覆盖原有内容）',
    parameters: {
      path: '文件路径（相对于工作目录）',
      content: '要写入的内容',
      append: '是否追加模式，默认为 false'
    },
    async execute({ path: filePath, content, append = 'false' }) {
      try {
        const targetPath = path.join(WORKSPACE_DIR, filePath);
        if (!isPathSafe(targetPath)) {
          return { error: '路径超出工作区范围' };
        }

        // 确保目录存在
        const dir = path.dirname(targetPath);
        await fs.mkdir(dir, { recursive: true });

        const flag = append === 'true' || append === true ? 'a' : 'w';
        await fs.writeFile(targetPath, content, { flag });

        const stats = await fs.stat(targetPath);
        return {
          success: true,
          path: filePath,
          size: formatFileSize(stats.size),
          mode: flag === 'a' ? '追加' : '覆盖'
        };
      } catch (e) {
        return { error: '写入失败: ' + e.message };
      }
    }
  },

  // 目录浏览工具
  listDir: {
    name: 'listDir',
    description: '列出目录内容',
    parameters: {
      path: '目录路径（相对于工作目录），默认为 "./"',
      showHidden: '是否显示隐藏文件，默认为 false'
    },
    async execute({ path: dirPath = './', showHidden = 'false' }) {
      try {
        const targetPath = path.join(WORKSPACE_DIR, dirPath);
        if (!isPathSafe(targetPath)) {
          return { error: '路径超出工作区范围' };
        }

        const entries = await fs.readdir(targetPath, { withFileTypes: true });
        const showAll = showHidden === 'true' || showHidden === true;

        const items = [];
        for (const entry of entries) {
          if (!showAll && entry.name.startsWith('.')) continue;

          const fullPath = path.join(targetPath, entry.name);
          const stats = await fs.stat(fullPath);

          items.push({
            name: entry.name,
            type: entry.isDirectory() ? 'directory' : 'file',
            size: entry.isDirectory() ? '-' : formatFileSize(stats.size),
            modified: stats.mtime.toISOString(),
            permissions: formatPermissions(stats.mode)
          });
        }

        // 排序：目录在前，文件在后
        items.sort((a, b) => {
          if (a.type === b.type) return a.name.localeCompare(b.name);
          return a.type === 'directory' ? -1 : 1;
        });

        return {
          path: dirPath || './',
          total: items.length,
          items
        };
      } catch (e) {
        return { error: '浏览失败: ' + e.message };
      }
    }
  },

  // ============ 系统工具 ============

  // 系统信息工具
  systemInfo: {
    name: 'systemInfo',
    description: '获取系统和运行环境信息',
    parameters: {},
    async execute() {
      return {
        platform: os.platform(),
        arch: os.arch(),
        hostname: os.hostname(),
        uptime: formatDuration(os.uptime()),
        memory: {
          total: formatFileSize(os.totalmem()),
          free: formatFileSize(os.freemem()),
          used: formatFileSize(os.totalmem() - os.freemem())
        },
        cpus: os.cpus().length,
        loadavg: os.loadavg(),
        nodeVersion: process.version,
        workspace: WORKSPACE_DIR
      };
    }
  },

  // 进程管理工具
  processInfo: {
    name: 'processInfo',
    description: '获取当前进程信息',
    parameters: {},
    async execute() {
      const usage = process.memoryUsage();
      return {
        pid: process.pid,
        uptime: formatDuration(process.uptime()),
        memory: {
          rss: formatFileSize(usage.rss),
          heapTotal: formatFileSize(usage.heapTotal),
          heapUsed: formatFileSize(usage.heapUsed),
          external: formatFileSize(usage.external)
        },
        cwd: process.cwd(),
        argv: process.argv
      };
    }
  },

  // ============ 网络工具 ============

  // HTTP 请求工具
  httpRequest: {
    name: 'httpRequest',
    description: '发送 HTTP 请求',
    parameters: {
      url: '请求地址',
      method: '请求方法: GET/POST/PUT/DELETE，默认为 GET',
      headers: '请求头（JSON 格式字符串）',
      body: '请求体（JSON 格式字符串）',
      timeout: '超时时间（毫秒），默认为 10000'
    },
    async execute({ url, method = 'GET', headers = '{}', body = '', timeout = '10000' }) {
      try {
        if (!url) return { error: '请提供 URL' };

        const options = {
          method: method.toUpperCase(),
          headers: JSON.parse(headers),
          timeout: parseInt(timeout) || 10000
        };

        if (body && ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) {
          options.data = JSON.parse(body);
        }

        const response = await axios(url, options);

        return {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
          data: response.data
        };
      } catch (e) {
        if (e.response) {
          return {
            error: '请求失败',
            status: e.response.status,
            data: e.response.data
          };
        }
        return { error: '请求失败: ' + e.message };
      }
    }
  },

  // ============ 开发工具 ============

  // Git 操作工具
  git: {
    name: 'git',
    description: '执行 Git 命令（受限安全命令）',
    parameters: {
      command: 'Git 命令，如 status/log/diff/branch',
      args: '额外参数'
    },
    async execute({ command, args = '' }) {
      // 安全命令白名单
      const allowedCommands = ['status', 'log', 'diff', 'branch', 'remote', 'config', 'show'];

      if (!allowedCommands.includes(command)) {
        return { error: `命令 "${command}" 不在白名单中。允许的命令: ${allowedCommands.join(', ')}` };
      }

      try {
        const { stdout, stderr } = await execAsync(`git ${command} ${args}`, {
          cwd: WORKSPACE_DIR,
          timeout: 30000
        });

        return {
          command: `git ${command} ${args}`,
          output: stdout || '无输出',
          error: stderr || null
        };
      } catch (e) {
        return { error: 'Git 命令失败: ' + e.message, output: e.stdout };
      }
    }
  },

  // 命令执行工具（严格限制）
  command: {
    name: 'command',
    description: '执行系统命令（仅限安全命令）',
    parameters: {
      cmd: '命令名称',
      args: '命令参数'
    },
    async execute({ cmd, args = '' }) {
      // 命令白名单
      const allowedCommands = {
        'ls': '列出目录',
        'pwd': '显示当前路径',
        'echo': '输出文本',
        'cat': '查看文件',
        'head': '查看文件开头',
        'tail': '查看文件结尾',
        'wc': '统计行数',
        'grep': '文本搜索',
        'find': '文件查找'
      };

      if (!allowedCommands[cmd]) {
        return {
          error: `命令 "${cmd}" 不允许。允许的命令: ${Object.keys(allowedCommands).join(', ')}`
        };
      }

      try {
        const { stdout, stderr } = await execAsync(`${cmd} ${args}`, {
          cwd: WORKSPACE_DIR,
          timeout: 30000,
          maxBuffer: 1024 * 1024 // 1MB
        });

        return {
          command: `${cmd} ${args}`,
          output: stdout || '无输出',
          error: stderr || null
        };
      } catch (e) {
        return { error: '命令执行失败: ' + e.message };
      }
    }
  },

  // JSON 处理工具
  json: {
    name: 'json',
    description: 'JSON 数据处理',
    parameters: {
      action: '操作: parse/stringify/validate/pretty',
      data: 'JSON 字符串或对象',
      path: 'JSONPath 路径（可选）'
    },
    async execute({ action, data, path: jsonPath = '' }) {
      try {
        switch (action) {
          case 'parse':
            const parsed = JSON.parse(data);
            return { result: jsonPath ? getValueByPath(parsed, jsonPath) : parsed };

          case 'stringify':
            return { result: JSON.stringify(JSON.parse(data), null, 2) };

          case 'validate':
            JSON.parse(data);
            return { valid: true, message: 'JSON 格式正确' };

          case 'pretty':
            return { result: JSON.stringify(JSON.parse(data), null, 2) };

          default:
            return { error: '未知操作' };
        }
      } catch (e) {
        return { error: 'JSON 处理失败: ' + e.message };
      }
    }
  },

  // 数据分析工具
  analyze: {
    name: 'analyze',
    description: '简单的数据分析',
    parameters: {
      data: '数据（逗号分隔或 JSON 数组）',
      type: '分析类型: sum/avg/max/min/count/stats'
    },
    async execute({ data, type = 'stats' }) {
      try {
        let numbers;
        if (data.startsWith('[')) {
          numbers = JSON.parse(data);
        } else {
          numbers = data.split(',').map(n => parseFloat(n.trim())).filter(n => !isNaN(n));
        }

        if (numbers.length === 0) {
          return { error: '没有有效的数字' };
        }

        const sum = numbers.reduce((a, b) => a + b, 0);
        const avg = sum / numbers.length;
        const max = Math.max(...numbers);
        const min = Math.min(...numbers);
        const sorted = [...numbers].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];

        switch (type) {
          case 'sum': return { result: sum };
          case 'avg': return { result: avg };
          case 'max': return { result: max };
          case 'min': return { result: min };
          case 'count': return { result: numbers.length };
          case 'stats':
          default:
            return {
              count: numbers.length,
              sum,
              avg: avg.toFixed(2),
              max,
              min,
              median
            };
        }
      } catch (e) {
        return { error: '分析失败: ' + e.message };
      }
    }
  }
};

// 辅助函数
function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDuration(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (days > 0) return `${days}天 ${hours}小时`;
  if (hours > 0) return `${hours}小时 ${mins}分钟`;
  if (mins > 0) return `${mins}分钟 ${secs}秒`;
  return `${secs}秒`;
}

function formatPermissions(mode) {
  const perms = mode & 0o777;
  const r = perms >> 6;
  const w = (perms >> 3) & 0o7;
  const x = perms & 0o7;
  return `${r.toString(8)}${w.toString(8)}${x.toString(8)}`;
}

function getValueByPath(obj, path) {
  return path.split('.').reduce((o, p) => o && o[p], obj);
}

// 工具调用解析
async function executeTool(toolCall, sessionId) {
  const { tool, parameters } = toolCall;
  const toolFunc = tools[tool];

  if (!toolFunc) {
    return { error: `未知工具: ${tool}` };
  }

  try {
    const result = await toolFunc.execute(parameters, sessionId);
    return { tool, result };
  } catch (e) {
    return { tool, error: e.message };
  }
}

// ============ AI API 集成 ============
const Anthropic = require('@anthropic-ai/sdk');
const OpenAI = require('openai');

let anthropic = null;
let openai = null;
let deepseek = null;

if (process.env.ANTHROPIC_API_KEY) {
  anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

// DeepSeek 使用 OpenAI 兼容 API
if (process.env.DEEPSEEK_API_KEY) {
  deepseek = new OpenAI({
    apiKey: process.env.DEEPSEEK_API_KEY,
    baseURL: 'https://api.deepseek.com'
  });
}

// 构建工具定义（用于 AI API）
function buildToolDefinitions() {
  return Object.values(tools).map(t => ({
    name: t.name,
    description: t.description,
    input_schema: {
      type: 'object',
      properties: Object.entries(t.parameters).reduce((acc, [key, desc]) => {
        acc[key] = { type: 'string', description: desc };
        return acc;
      }, {}),
      required: Object.keys(t.parameters)
    }
  }));
}

// 调用 Claude API
async function callClaude(messages, useTools = false) {
  if (!anthropic) {
    return { error: 'Claude API 未配置' };
  }

  const options = {
    model: process.env.CLAUDE_MODEL || 'claude-3-sonnet-20240229',
    max_tokens: 2000,
    messages: messages.map(m => ({
      role: m.role,
      content: m.content
    }))
  };

  if (useTools) {
    options.tools = buildToolDefinitions();
    options.tool_choice = { type: 'auto' };
  }

  try {
    const response = await anthropic.messages.create(options);
    return { success: true, data: response };
  } catch (e) {
    return { error: e.message };
  }
}

// 调用 OpenAI API
async function callOpenAI(messages, useTools = false) {
  if (!openai) {
    return { error: 'OpenAI API 未配置' };
  }

  const toolDefs = useTools ? Object.values(tools).map(t => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: {
        type: 'object',
        properties: Object.entries(t.parameters).reduce((acc, [key, desc]) => {
          acc[key] = { type: 'string', description: desc };
          return acc;
        }, {}),
        required: Object.keys(t.parameters)
      }
    }
  })) : undefined;

  try {
    const response = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      messages: messages.map(m => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content
      })),
      tools: toolDefs,
      tool_choice: useTools ? 'auto' : undefined,
      max_tokens: 2000
    });
    return { success: true, data: response };
  } catch (e) {
    return { error: e.message };
  }
}

// 调用 DeepSeek API
async function callDeepSeek(messages, useTools = false) {
  if (!deepseek) {
    return { error: 'DeepSeek API 未配置' };
  }

  const toolDefs = useTools ? Object.values(tools).map(t => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: {
        type: 'object',
        properties: Object.entries(t.parameters).reduce((acc, [key, desc]) => {
          acc[key] = { type: 'string', description: desc };
          return acc;
        }, {}),
        required: Object.keys(t.parameters)
      }
    }
  })) : undefined;

  try {
    const response = await deepseek.chat.completions.create({
      model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
      messages: messages.map(m => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content
      })),
      tools: toolDefs,
      tool_choice: useTools ? 'auto' : undefined,
      max_tokens: 2000
    });
    return { success: true, data: response };
  } catch (e) {
    return { error: e.message };
  }
}

// 本地 Agent（无 API 时使用）
async function localAgent(messages, useTools = false, sessionId) {
  const lastMessage = messages[messages.length - 1];
  const content = lastMessage.content.toLowerCase();

  // 简单的本地处理逻辑
  const responses = [];

  // 工具调用检测
  if (useTools) {
    if (content.includes('计算') || /\d+[\+\-\*\/]/.test(content)) {
      const match = content.match(/(\d+[\+\-\*\/\d\s\(\)\.]+)/);
      if (match) {
        const result = await tools.calculator.execute({ expression: match[1] });
        if (result.result !== undefined) {
          responses.push(`计算结果：${result.expression} = ${result.result}`);
        }
      }
    }

    if (content.includes('天气')) {
      const cities = ['北京', '上海', '广州', '深圳', '杭州'];
      const city = cities.find(c => content.includes(c)) || '北京';
      const result = await tools.weather.execute({ city });
      responses.push(`${result.city}今天${result.weather}，气温 ${result.temperature}°C，湿度 ${result.humidity}`);
    }

    if (content.includes('几点') || content.includes('时间')) {
      const result = await tools.datetime.execute();
      responses.push(`现在是 ${result.datetime}`);
    }

    if (content.includes('待办') || content.includes('todo')) {
      const result = await tools.todo.execute({ action: 'list' }, sessionId);
      if (result.todos && result.todos.length > 0) {
        responses.push('你的待办事项：\n' + result.todos.map(t => `${t.index}. ${t.content}`).join('\n'));
      } else {
        responses.push('暂无待办事项');
      }
    }
  }

  // 默认回复
  if (responses.length === 0) {
    const defaults = [
      '我理解你的意思了。作为本地 Agent，我的能力有限，建议配置 AI API 获得更好的体验。',
      '这是个有趣的话题！试试让我"计算"、查询"天气"或管理"待办"事项。',
      '收到！需要我帮你记录什么信息吗？',
      '我在听，请继续说吧。'
    ];
    responses.push(defaults[Math.floor(Math.random() * defaults.length)]);
  }

  return {
    success: true,
    local: true,
    content: responses.join('\n\n')
  };
}

// ============ API 路由 ============

// 聊天接口
app.post('/api/chat', async (req, res) => {
  const { message, sessionId = 'default', useTools = true, provider = 'auto' } = req.body;

  if (!message) {
    return res.status(400).json({ error: '消息不能为空' });
  }

  // 保存用户消息到记忆
  memory.addMessage(sessionId, 'user', message);

  // 获取历史对话
  const history = memory.getHistory(sessionId, 20);

  let result;
  const selectedProvider = provider === 'auto'
    ? (anthropic ? 'claude' : openai ? 'openai' : deepseek ? 'deepseek' : 'local')
    : provider;

  // 根据 provider 调用相应的 AI
  switch (selectedProvider) {
    case 'claude':
      result = await callClaude(history, useTools);
      if (result.error) {
        result = await localAgent(history, useTools, sessionId);
      }
      break;

    case 'openai':
      result = await callOpenAI(history, useTools);
      if (result.error) {
        result = await localAgent(history, useTools, sessionId);
      }
      break;

    case 'deepseek':
      result = await callDeepSeek(history, useTools);
      if (result.error) {
        result = await localAgent(history, useTools, sessionId);
      }
      break;

    default:
      result = await localAgent(history, useTools, sessionId);
  }

  if (!result.success) {
    return res.status(500).json({ error: result.error });
  }

  // 处理 AI 响应
  let responseContent = '';
  let toolCalls = [];
  let toolResults = [];

  if (result.local) {
    // 本地 Agent 响应
    responseContent = result.content;
  } else if (selectedProvider === 'claude') {
    // Claude 响应处理
    const message = result.data.content;
    for (const block of message) {
      if (block.type === 'text') {
        responseContent += block.text;
      } else if (block.type === 'tool_use') {
        toolCalls.push({
          tool: block.name,
          parameters: block.input
        });
      }
    }
  } else {
    // OpenAI / DeepSeek 响应处理（格式相同）
    const choice = result.data.choices[0];
    responseContent = choice.message.content || '';

    if (choice.message.tool_calls) {
      for (const call of choice.message.tool_calls) {
        if (call.type === 'function') {
          toolCalls.push({
            tool: call.function.name,
            parameters: JSON.parse(call.function.arguments)
          });
        }
      }
    }
  }

  // 执行工具调用
  for (const toolCall of toolCalls) {
    const toolResult = await executeTool(toolCall, sessionId);
    toolResults.push(toolResult);

    // 将工具结果添加到上下文
    if (!toolResult.error) {
      responseContent += `\n\n[工具执行: ${toolCall.tool}]\n${JSON.stringify(toolResult.result, null, 2)}`;
    }
  }

  // 保存助手回复
  memory.addMessage(sessionId, 'assistant', responseContent, {
    toolCalls,
    toolResults,
    provider: selectedProvider
  });

  res.json({
    success: true,
    content: responseContent,
    toolCalls,
    toolResults,
    provider: selectedProvider,
    sessionId
  });
});

// 直接工具调用接口
app.post('/api/tool', async (req, res) => {
  const { tool, parameters, sessionId = 'default' } = req.body;

  const result = await executeTool({ tool, parameters }, sessionId);

  if (result.error) {
    return res.status(400).json({ error: result.error });
  }

  res.json({
    success: true,
    tool,
    result: result.result
  });
});

// 获取对话历史
app.get('/api/history/:sessionId?', async (req, res) => {
  const sessionId = req.params.sessionId || 'default';
  const history = memory.getHistory(sessionId, 50);
  const context = memory.getSession(sessionId).context;

  res.json({
    sessionId,
    messages: history,
    context
  });
});

// 清空对话
app.delete('/api/history/:sessionId?', async (req, res) => {
  const sessionId = req.params.sessionId || 'default';
  memory.clearSession(sessionId);

  res.json({
    success: true,
    message: '对话历史已清空'
  });
});

// 获取可用工具列表
app.get('/api/tools', async (req, res) => {
  const toolList = Object.values(tools).map(t => ({
    name: t.name,
    description: t.description,
    parameters: t.parameters
  }));

  res.json({ tools: toolList });
});

// 获取配置状态
app.get('/api/status', async (req, res) => {
  res.json({
    providers: {
      claude: !!anthropic,
      openai: !!openai,
      deepseek: !!deepseek,
      local: true
    },
    defaultProvider: anthropic ? 'claude' : openai ? 'openai' : deepseek ? 'deepseek' : 'local',
    models: {
      claude: process.env.CLAUDE_MODEL || 'claude-3-sonnet-20240229',
      openai: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      deepseek: process.env.DEEPSEEK_MODEL || 'deepseek-chat'
    }
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 Agent Server running at http://localhost:${PORT}`);
  console.log(`📊 Status: http://localhost:${PORT}/api/status`);
  console.log(`\n可用 AI 提供商:`);
  console.log(`  Claude:   ${anthropic ? '✅ 已配置' : '❌ 未配置'}`);
  console.log(`  OpenAI:   ${openai ? '✅ 已配置' : '❌ 未配置'}`);
  console.log(`  DeepSeek: ${deepseek ? '✅ 已配置' : '❌ 未配置'}`);
  console.log(`  Local:    ✅ 可用`);
});

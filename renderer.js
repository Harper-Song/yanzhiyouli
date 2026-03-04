const { ipcRenderer } = require('electron');
const fs = require('fs');
const path = require('path');

// ===== 持久化 API Key =====
const CONFIG_PATH = path.join(require('os').homedir(), '.yanzhiyouli.json');

function loadConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); } catch { return {}; }
}
function saveConfig(data) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(data, null, 2));
}

const config = loadConfig();

const apiKeyInput = document.getElementById('apiKeyInput');
const saveApiBtn = document.getElementById('saveApiBtn');
const savedTip = document.getElementById('savedTip');
const settingsToggle = document.getElementById('settingsToggle');
const settingsPanel = document.getElementById('settingsPanel');

if (config.apiKey) apiKeyInput.value = config.apiKey;

saveApiBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  if (!key) return;
  config.apiKey = key;
  saveConfig(config);
  savedTip.style.display = 'block';
  setTimeout(() => (savedTip.style.display = 'none'), 2000);
});

settingsToggle.addEventListener('click', () => {
  settingsPanel.classList.toggle('open');
});

// ===== 关闭窗口 =====
document.getElementById('closeBtn').addEventListener('click', () => {
  ipcRenderer.invoke('hide-window');
});

// ===== 剪贴板粘贴 =====
document.getElementById('pasteBtn').addEventListener('click', async () => {
  const text = await ipcRenderer.invoke('get-clipboard');
  if (text) document.getElementById('sourceText').value = text;
});

// ===== 风格按钮 =====
const styleButtons = document.querySelectorAll('.style-btn');
styleButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    styleButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    doOptimize(btn.dataset.style);
  });
});

// ===== 替换原文 =====
document.getElementById('replaceBtn').addEventListener('click', () => {
  const result = document.getElementById('resultText').textContent;
  document.getElementById('sourceText').value = result;
  document.getElementById('resultCard').style.display = 'none';
  styleButtons.forEach(b => b.classList.remove('active'));
});

// ===== 复制 =====
document.getElementById('copyBtn').addEventListener('click', async () => {
  const text = document.getElementById('resultText').textContent;
  await ipcRenderer.invoke('set-clipboard', text);
  const btn = document.getElementById('copyBtn');
  btn.textContent = '已复制 ✓';
  setTimeout(() => (btn.textContent = '复制'), 1500);
});

// ===== 优化逻辑 =====
const STYLE_PROMPTS = {
  report:   '向上汇报：结构清晰、逻辑严谨、措辞得体，突出重点和结论，语气恭敬但不谄媚',
  rational: '理性沟通：客观中立、就事论事，降低情绪化措辞，保持专业和建设性',
  decline:  '委婉拒绝：礼貌柔和，给对方留足面子，说明原因，必要时提供替代方案',
  encourage:'鼓励团队：积极正向、真诚有力，激发动力，增强凝聚力',
};

async function doOptimize(style) {
  const text = document.getElementById('sourceText').value.trim();
  if (!text) {
    showError('请先输入需要优化的文字');
    return;
  }

  const apiKey = config.apiKey || apiKeyInput.value.trim();
  if (!apiKey) {
    settingsPanel.classList.add('open');
    showError('请先填写通义千问 API Key');
    apiKeyInput.focus();
    return;
  }

  const target = document.getElementById('targetInput').value.trim();
  const styleDesc = STYLE_PROMPTS[style];
  const targetDesc = target ? `沟通对象是：${target}。` : '';

  setLoading(true);
  hideError();
  document.getElementById('resultCard').style.display = 'none';

  try {
    const systemPrompt = `你是一位职场沟通专家。用户会给你一段原始文字，请按照指定风格进行润色优化。
要求：
1. 保留核心意图，不改变事实内容
2. ${targetDesc}优化风格：${styleDesc}
3. 直接输出优化后的文字，不要任何前缀、解释或引号`;

    const resp = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'qwen-turbo',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: text },
        ],
      }),
    });

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err?.error?.message || `API请求失败 ${resp.status}`);
    }

    const data = await resp.json();
    const result = data.choices?.[0]?.message?.content?.trim() || '';

    document.getElementById('resultText').textContent = result;
    document.getElementById('resultCard').style.display = 'block';
  } catch (err) {
    showError(err.message || '优化失败，请稍后重试');
  } finally {
    setLoading(false);
  }
}

function setLoading(on) {
  document.getElementById('loading').style.display = on ? 'flex' : 'none';
}
function showError(msg) {
  const el = document.getElementById('errorBox');
  el.textContent = msg;
  el.style.display = 'block';
}
function hideError() {
  document.getElementById('errorBox').style.display = 'none';
}

// 初始化：如果没有 API Key 就展开设置
if (!config.apiKey) settingsPanel.classList.add('open');

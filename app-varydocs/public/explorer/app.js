const layers = {
  workspace: {label:'WORKSPACE / 人机交互', title:'人如何与 Agent 协作？', description:'提交任务、观察进度、提供反馈，让人的意图贯穿整个工作过程。', tags:['Context Rendering','Smart Composer','Message Queue','Task Dashboard','Canvas','Artifact','Plugin Center','Human-in-the-loop','Notification','Session UI','Computer Use Viewer','Context Continuity']},
  harness: {label:'HARNESS / 智能体逻辑', title:'Agent 如何思考与行动？', description:'组织上下文、调用工具、管理会话，并决定任务的下一步。', tags:['Agent Loop','Context Engine','Session','Compaction','Tool System','Skill','MCP','Plugin','Memory','Multi-Agent','Planning','Self-Verification','Model Routing','Hooks','Self-Improvement']},
  runtime: {label:'RUNTIME / 运行基础设施', title:'任务如何持续运行？', description:'管理执行、持久化、资源和权限，让工作能够被观察与恢复。', tags:['Task Lifecycle','Scheduler','Automation','Persistence','Checkpoint','Sandbox','Permission','Secrets','Observability','Fault Recovery','Concurrency','Resource Management']},
  environment: {label:'ENVIRONMENT / 环境与操作', title:'Agent 在哪里行动？', description:'通过终端、浏览器、文件系统和其他接口，感知并改变外部世界。', tags:['Terminal','Browser Use','Computer Use','Mobile Use','File System','API','Cloud VM','Container','Native OS']}
};
const tabs = [...document.querySelectorAll('[data-layer]')];
function selectLayer(tab) {
  const layer = layers[tab.dataset.layer];
  tabs.forEach(item => { item.setAttribute('aria-selected', String(item === tab)); item.tabIndex = item === tab ? 0 : -1; });
  document.querySelector('#layer-panel').setAttribute('aria-labelledby', tab.id);
  document.querySelector('#layer-label').textContent = layer.label;
  document.querySelector('#layer-title').textContent = layer.title;
  document.querySelector('#layer-description').textContent = layer.description;
  document.querySelector('#layer-tags').replaceChildren(...layer.tags.map(name => { const tag = document.createElement('span'); tag.textContent = name; return tag; }));
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectLayer(tab));
  tab.addEventListener('keydown', event => { if (!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return; event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (['ArrowDown','ArrowRight'].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length; selectLayer(tabs[next]); tabs[next].focus(); });
});
selectLayer(tabs[0]);
let compacted = false;
document.querySelector('#compact').addEventListener('click', event => {
  compacted = !compacted;
  document.querySelector('#messages').classList.toggle('compacted', compacted);
  document.querySelector('.history').innerHTML = compacted ? '压缩摘要 <span>任务目标与关键进展</span>' : '早期对话与工具结果 <span>文件、命令与决策</span>';
  document.querySelector('#demo-status').textContent = compacted ? '压缩后' : '压缩前';
  document.querySelector('#demo-note').textContent = compacted ? '本示意保留了用户约束与近期消息。实际保留内容取决于实现。' : '当前模型输入包含完整示例历史。';
  event.currentTarget.textContent = compacted ? '还原示意' : '压缩上下文';
});

const browserModes = {
  managed: {
    label: 'MANAGED / 独立管理', title: '由 Harness 启动与管理',
    description: 'Agent 启动自己的浏览器，并负责进程的启动、连接和关闭。',
    location: '本地环境', connection: '启动并控制', protocol: '例如 CDP', targetLabel: '独立进程', target: 'Agent 浏览器', storage: '可使用独立 Profile',
    session: '可配置专用数据目录，登录状态取决于持久化设置。', consideration: '进程生命周期、崩溃恢复和数据清理。'
  },
  attached: {
    label: 'ATTACHED / 连接已有浏览器', title: '连接正在运行的浏览器',
    description: 'Agent 通过可用的调试接口或经授权的扩展，连接现有浏览器会话。',
    location: '已有浏览器', connection: '连接已有会话', protocol: '调试接口或扩展', targetLabel: '现有进程', target: '用户浏览器', storage: '访问由连接权限决定',
    session: '可以使用连接所允许访问的已有登录状态。', consideration: '连接授权、可访问范围与用户接管。'
  },
  embedded: {
    label: 'EMBEDDED / 嵌入桌面应用', title: '浏览器成为应用的一部分',
    description: '浏览器视图嵌入桌面应用，用户和 Agent 可以围绕同一个页面协作。',
    location: '桌面应用内', connection: '应用内控制', protocol: '例如 Electron API', targetLabel: '应用内视图', target: '嵌入式浏览器', storage: 'Session 可配置',
    session: '视图使用的 Session 和持久化方式由应用配置。', consideration: '多标签页、权限管理与人机操作协调。'
  },
  remote: {
    label: 'REMOTE / 远程运行', title: '浏览器运行在远程环境',
    description: 'Agent 通过网络连接远程主机或容器中的浏览器，按需展示实时画面。',
    location: '远程主机 / 容器', connection: '远程连接', protocol: '例如远程 CDP', targetLabel: '远程环境', target: '远程浏览器', storage: '状态由远程环境管理',
    session: '登录状态和数据持久化由远程环境配置决定。', consideration: '连接认证、网络延迟与断线恢复。'
  }
};
const browserTabs = [...document.querySelectorAll('[data-browser-mode]')];
function selectBrowserMode(tab) {
  const mode = browserModes[tab.dataset.browserMode];
  browserTabs.forEach(item => {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
  });
  document.querySelector('#browser-panel').setAttribute('aria-labelledby', tab.id);
  const fields = {
    'browser-mode-label': mode.label, 'browser-title': mode.title, 'browser-description': mode.description,
    'browser-location': mode.location, 'browser-connection': mode.connection, 'browser-protocol': mode.protocol,
    'browser-target-label': mode.targetLabel, 'browser-target': mode.target, 'browser-storage': mode.storage,
    'browser-session': mode.session, 'browser-consideration': mode.consideration
  };
  for (const [id, value] of Object.entries(fields)) document.getElementById(id).textContent = value;
}
browserTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectBrowserMode(tab));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? browserTabs.length - 1 : (index + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + browserTabs.length) % browserTabs.length;
    selectBrowserMode(browserTabs[next]);
    browserTabs[next].focus();
  });
});
selectBrowserMode(browserTabs[0]);

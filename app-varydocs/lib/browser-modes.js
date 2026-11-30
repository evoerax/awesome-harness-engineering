export const browserModes = {
  managed: {
    name: 'Managed',
    subtitle: '独立管理',
    title: '由 Harness 启动与管理',
    description: 'Agent 启动自己的浏览器，并负责进程的启动、连接和关闭。',
    location: '本地环境',
    connection: '启动并控制',
    protocol: '例如 CDP',
    targetLabel: '独立进程',
    target: 'Agent 浏览器',
    storage: '可使用独立 Profile',
    session: '可配置专用数据目录，登录状态取决于持久化设置。',
    consideration: '进程生命周期、崩溃恢复和数据清理。'
  },
  attached: {
    name: 'Attached',
    subtitle: '连接已有浏览器',
    title: '连接正在运行的浏览器',
    description: 'Agent 通过可用的调试接口或经授权的扩展，连接现有浏览器会话。',
    location: '已有浏览器',
    connection: '连接已有会话',
    protocol: '调试接口或扩展',
    targetLabel: '现有进程',
    target: '用户浏览器',
    storage: '访问由连接权限决定',
    session: '可以使用连接所允许访问的已有登录状态。',
    consideration: '连接授权、可访问范围与用户接管。'
  },
  embedded: {
    name: 'Embedded',
    subtitle: '嵌入桌面应用',
    title: '浏览器成为应用的一部分',
    description: '浏览器视图嵌入桌面应用，用户和 Agent 可以围绕同一个页面协作。',
    location: '桌面应用内',
    connection: '应用内控制',
    protocol: '例如 Electron API',
    targetLabel: '应用内视图',
    target: '嵌入式浏览器',
    storage: 'Session 可配置',
    session: '视图使用的 Session 和持久化方式由应用配置。',
    consideration: '多标签页、权限管理与人机操作协调。'
  },
  remote: {
    name: 'Remote',
    subtitle: '远程运行',
    title: '浏览器运行在远程环境',
    description: 'Agent 通过网络连接远程主机或容器中的浏览器，按需展示实时画面。',
    location: '远程主机 / 容器',
    connection: '远程连接',
    protocol: '例如远程 CDP',
    targetLabel: '远程环境',
    target: '远程浏览器',
    storage: '状态由远程环境管理',
    session: '登录状态和数据持久化由远程环境配置决定。',
    consideration: '连接认证、网络延迟与断线恢复。'
  }
};

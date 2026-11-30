# Browser Use：Agent 如何观察和操作浏览器

浏览器让 Agent 可以读取网页、填写表单、操作应用并验证结果。一次任务通常经过 Harness、浏览器控制工具、浏览器和网页四个环节。本文以公开文档和源码为依据，资料核对日期为 2026-11-27。

```mermaid
flowchart LR
    U[用户] --> H[Agent Harness]
    H -->|观察与动作| T[浏览器工具 / Driver]
    T -->|CDP / WebDriver / 扩展 API| B[浏览器]
    B --> P[网页与 Web 应用]
    P -->|DOM / 无障碍树 / 截图| T
    T -->|结果和错误| H
```

Browser Use 横跨四层图谱。Workspace 展示页面与运行状态，Harness 管理工具调用和反馈，Runtime 管理进程、会话、权限与恢复，Environment 提供浏览器及网页。它们可以在同一个应用中实现，也可以分布在不同机器上。

## 一次操作的生命周期

1. **建立会话**。启动或连接浏览器，选择 profile、context 和 tab。
2. **观察**。获取页面 URL、截图、DOM 或无障碍树，提取可交互元素及其标识。
3. **选择动作**。Agent 根据目标选择导航、点击、输入、滚动或脚本等操作。
4. **执行并等待**。控制层定位元素、执行动作，并等待导航、元素状态或其他条件。
5. **验证**。重新观察页面，确认动作结果，处理弹窗、超时、页面变化和失败。

观察结果是某一时刻的快照。页面更新、导航或切换 tab 后，元素引用可能失效，应重新观察。提交表单等有副作用的操作尤其需要检查实际结果，避免盲目重试。

## 控制协议与驱动

| 技术 | 定位 | 能力与取舍 |
| --- | --- | --- |
| Chrome DevTools Protocol（CDP） | Chromium 系列的调试协议 | 覆盖 DOM、网络、运行时、输入与调试等领域，功能与浏览器版本相关，可通过 WebSocket 或其他传输方式使用。 |
| WebDriver Classic | W3C 浏览器自动化协议 | 提供跨浏览器的会话、元素和动作接口，主要使用请求与响应。 |
| WebDriver BiDi | W3C 双向浏览器自动化协议 | 通过双向连接发送命令并接收事件，支持情况需要按浏览器和驱动版本核对。 |
| 浏览器扩展 API | 在浏览器扩展权限模型内访问 tab 等能力 | 能力取决于扩展权限和 API。例如 Chrome 的 `chrome.debugger` 可作为调试协议的另一种传输方式。 |
| Playwright / Puppeteer / Selenium | 提供自动化 API 的工具或库 | 封装定位、等待和浏览器生命周期。底层协议依浏览器、工具及连接方式而定。 |

CDP 是一套协议，Playwright 是自动化库，WebSocket 和 pipe 是可能的传输方式。三者分别回答控制能力、编程接口和连接方式。Playwright 的 `connectOverCDP` 支持连接 Chromium 浏览器，官方说明其连接保真度低于 Playwright 自身协议的连接。Selenium 的 BiDi 文档描述了跨浏览器双向协议。[Playwright BrowserType](https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp) · [WebDriver BiDi](https://www.selenium.dev/documentation/webdriver/bidi/) · [Chrome debugger API](https://developer.chrome.com/docs/extensions/reference/api/debugger)

## 浏览器运行方式

| 方式 | 生命周期与连接 | 状态和主要设计问题 |
| --- | --- | --- |
| Managed | Harness 启动并管理浏览器。 | 可为 Agent 选择专用数据目录，需要管理启动、崩溃和清理。 |
| Attached | Harness 连接已经运行的浏览器或经授权的扩展。 | 能使用连接所允许访问的现有会话，权限范围与登录状态取决于具体配置。 |
| Embedded | 浏览器视图嵌入桌面应用。 | 应用可呈现交互画面，需要设计 session、窗口生命周期和人与 Agent 的操作协调。 |
| Remote | 浏览器运行在远程主机或容器中。 | 可集中管理环境，需要处理连接、延迟、认证及可选的实时画面。 |

这些是可组合的维度。远程浏览器也可能由 Harness 管理，内嵌视图也可能连接已有会话。后台运行和人工接管取决于具体 UI、浏览器及部署方案。

## Profile、Context 和隔离

Chrome 的 user data directory 保存浏览器数据，持久化的独立目录可供后续启动使用。Playwright 的 BrowserContext 则提供类似隐身会话的隔离，多个 context 可以在同一个浏览器进程中拥有独立 cookie 和存储。持久化 context、临时 context 和浏览器进程的生命周期各有区别。[Playwright 隔离模型](https://playwright.dev/docs/browser-contexts)

独立目录或 context 主要隔离浏览器数据。执行环境的进程权限、文件系统、网络权限和浏览器 sandbox 仍需要单独设计。共享已登录会话时，浏览器中的操作可能作用于相应账号。调试端口拥有很强的控制能力，应该限制到可信环境。

从 Chrome 136 起，常规 Chrome 对默认用户数据目录不再接受 `--remote-debugging-port` 和 `--remote-debugging-pipe`，需要指定非默认数据目录。Chrome for Testing 的行为有区别。[Chrome 官方说明](https://developer.chrome.com/blog/remote-debugging-port)

## 看懂自动化提示

Chrome 的“正受到自动测试软件的控制”提示与自动化启动设置有关。所查阅的 Chromium 源码检查 `--enable-automation`，并有对应的自动化信息栏实现。提示本身无法确定上层使用了哪一个框架，也无法判断具体任务。[Chromium 启动源码快照](https://chromium.googlesource.com/chromium/src/+/f2dbaeca6a701106946a48d725958d6094febb14/chrome/browser/ui/startup/infobar_utils.cc) · [信息栏声明](https://chromium.googlesource.com/chromium/src/+/lkgr/chrome/browser/ui/startup/automation_infobar_delegate.h)

排查本机实例时，可以查看该实例的 `chrome://version` 中的可执行文件、命令行和 profile 路径，再结合工具文档与进程关系确认连接方式。命令行参数通常不足以单独确定上层框架。

## 本地实验：连接独立 Chrome

以下示例面向 macOS 上安装在默认位置的 Google Chrome，使用独立临时数据目录。先在一个终端启动浏览器，保持终端运行。端口 9222 需要可用。

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/agent-anatomy-chrome \
  --enable-automation
```

然后在独立实验目录安装 Playwright。这里使用用户自行创建的目录，不改动本仓库依赖。

```bash
mkdir -p /tmp/agent-anatomy-browser-demo
cd /tmp/agent-anatomy-browser-demo
npm init -y
npm install playwright
```

创建 `browser.mjs`：

```js
import { chromium } from 'playwright';

const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
const context = browser.contexts()[0];
if (!context) throw new Error('No browser context available');
const page = await context.newPage();
try {
  await page.goto('https://example.com', { waitUntil: 'domcontentloaded' });
  console.log(await page.title());
  console.log(await page.locator('body').innerText());
} finally {
  await page.close();
  await browser.close();
}
```

运行 `node browser.mjs`。示例创建并关闭自己的 tab。结束后在启动 Chrome 的终端停止进程，临时数据目录保留在 `/tmp/agent-anatomy-chrome`。本专题未在用户机器上运行此实验，实际输出取决于本地 Chrome、网络和 Playwright 版本。

## 两个实现样本

**OpenClaw** 的浏览器控制文档描述了统一的浏览器工具接口、基于 CDP 的连接，以及部分高级操作通过 Playwright 完成。配置文档列出了 managed、existing-session、extension 和 remote 等配置。具体支持随版本变化。[控制接口](https://github.com/openclaw/openclaw/blob/main/docs/tools/browser-control.md) · [浏览器配置](https://github.com/openclaw/openclaw/blob/main/docs/tools/browser/configuration.md)

**Electron** 提供 `WebContentsView` 显示网页，也提供 `webContents.debugger` 发送调试协议命令。桌面 Agent 可以据此设计内嵌浏览器，但还需要处理多 tab、session、下载、权限、导航与人为接管等产品能力。[WebContentsView](https://www.electronjs.org/docs/latest/api/web-contents-view) · [Debugger](https://www.electronjs.org/docs/latest/api/debugger)

## 评测与开放问题

一次可靠的评测应固定测试站点、浏览器版本、视口、账号状态及任务，分别记录任务成功率、误操作、重试次数、耗时和 token 成本。可设计动态列表、iframe、弹窗、遮挡元素与登录失效等场景，并在每一步保存观察、动作和结果。涉及提交操作时，应在可重置的测试环境中验证状态。

- DOM、无障碍树和截图在动态页面、canvas 和复杂控件上分别能看到什么？
- 页面更新后，元素引用如何失效与重建？操作正在执行时用户接管如何协调？
- 浏览器或连接中断后，如何恢复 tab 和任务状态，并判断上一次提交是否已经生效？
- 什么状态保存在本地 profile、远程浏览器或 Harness 中？清理和授权边界如何表达？
- 如何评估网页中的不可信内容对 Agent 决策的影响？

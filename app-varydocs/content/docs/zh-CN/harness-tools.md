---
title: Harness 工具系统
description: 从工具定义到执行、权限与轨迹，实测比较 Pi、Codex、DeepSeek Harness、Hermes 和 OpenClaw。
---

# Harness 工具系统

用户说「把批处理的 worker 数改成 4」，模型可以提出要读哪个文件、搜索什么、如何修改。Harness 负责把这些意图变成调用，选择执行环境，检查权限，把结果送回模型，并记录实际发生的事。要还原一次文件修改，可以分别检查**模型提交的参数、执行器返回的结果、界面和会话历史保存的记录**。

本文用同一个 `jobs.toml` 对照五种实现。工具名称和默认值以文末的源码快照与实测环境为准。具体会话还会按模型、运行时、产品预设和权限筛选工具。

## 从工具定义到下一次模型请求

1. **注册与暴露。** 工具注册表把名称映射到参数 schema 和执行函数。Harness 决定本轮向模型声明哪些工具。有的直接声明，有的等模型先搜索工具再加载 schema，有的由 Code Mode 间接调用。
2. **接收调用。** 模型返回工具名、调用 ID 和参数。一轮模型响应可以提出多个调用。流式参数可能分段到达，界面可以预览，执行前仍需要拿到完整参数并验证。
3. **解析目标与授权。** 将相对路径解析到具体工作目录，确认执行位置和目标。工具策略决定当前 Agent 能用什么，权限和沙箱决定工具运行后可以访问什么，需要时等待用户审批。
4. **执行与报告。** 执行器可能在本进程读文件、启动子进程、通过 IPC 调用客户端，或访问外部服务。调用可返回立即结果，也可以返回后台任务 ID，后续再查询或停止。
5. **回填结果。** Harness 用调用 ID 关联结果，将模型需要的部分放进后续上下文，并向界面发送事件。模型根据成功、错误或未完成状态继续决定下一步。

例如，模型可以先发一个 `read`，再依据返回值发一个 `edit`。工具 schema 能验证 `oldText` 是字符串。目标是否唯一匹配、文件是否可写、改后内容是否有效，要到执行时才能知道。

### 工具、Skill、MCP 和客户端接口

| 名称 | 在调用链中的职责 |
| --- | --- |
| **原生工具** | 随 Harness 或其官方预设提供的模型接口。`read` 可以由本地代码实现，网页搜索也可能把实际工作交给服务端。 |
| **扩展与插件** | 注册新工具、替换实现、添加钩子，或改变哪些工具对模型可见。源码里有实现、预设里注册、当前轮可调用，是三个不同的状态。 |
| **Skill** | 提供任务相关的说明、模板和资源，可以指导模型如何调用工具。声明了一个 Skill 还需要实际工具与权限来执行操作。 |
| **MCP** | 用 `tools/list` 发现服务端工具，用 `tools/call` 调用。服务端可提供结果 schema 和结构化输出，宿主仍负责会话权限与批准策略。 |
| **ACP、App Server** | 连接 Agent 与客户端，传递工具进度、审批、会话操作等。客户端文件 API 和模型工具拥有各自的调用入口。 |

例如，Codex App Server 有客户端 RPC `fs/readFile`、`fs/writeFile`、`fs/readDirectory`。在这里核对的 Codex CLI 模型工具中，读取工作区普通文本文件通常通过 `exec_command`。同一个产品可以同时拥有这两条路径。 [MCP 工具规范](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) · [ACP 工具调用](https://agentclientprotocol.com/protocol/v1/tool-calls) · [Codex App Server](https://learn.chatgpt.com/docs/app-server)

## 用同一个文件追踪五种实现

起始文件含两个相同的设置项。任务是读第 4–5 行、找到所有 `workers`，最后只改 `[batch]`。

```toml
[api]
workers = 2

[batch]
workers = 2
```

读取范围给模型提供定位信息。替换工具实际使用旧文本或补丁上下文定位。只给 `workers = 2` 时，要求唯一匹配的工具会遇到歧义。下文把临时目录统一写作 `/demo`，只展示有关输出字段。

### Pi Coding Agent

Pi 有八个核心内置工具。默认启用 `read`、`bash`、`edit`、`write`，可按需增加搜索、列表和平台相关工具。这里讨论的是 **Coding Agent** 的工具集，底层 Agent Core 提供执行接口，由上层装配工具。 [Pi 工具设置](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/settings.md#tools)

| 工具 | 输入 | 输出 |
| --- | --- | --- |
| `read` | `path`，可选 `offset`、`limit` | 文本或支持的图片块。文本页超限时提示下一次读取位置。 |
| `edit` | `path`、`edits: [{oldText, newText}]` | 成功文本，另有 `details.diff`、`details.patch` 和首个变化行。 |
| `write` | `path`、`content` | 创建或覆盖整个文件，自动创建父目录，返回成功文本。 |
| `bash`／`powershell` | `command`、可选 `timeout`，单位为秒 | 合并的命令输出。SDK 还可读取退出码等结构化字段。该版本的内置 PowerShell 执行器用于 Windows。 |
| `grep` | `pattern`，可选 `path`、`glob`、`context`、`limit`，另有 `literal` 与 `ignoreCase` | 匹配文件、行号与文本。 |
| `find`／`ls` | `pattern` 加可选 `path`、`limit`／可选 `path`、`limit` | 匹配的相对路径／目录条目。 |

实测 `read({"path":"jobs.toml","offset":4,"limit":2})` 返回 `[batch]` 和 `workers = 2`。启用 `grep` 后，`grep({"path":"jobs.toml","pattern":"^workers"})` 命中第 2、5 行。修改参数如下。

```json
{"path":"jobs.toml","edits":[{"oldText":"[batch]\nworkers = 2","newText":"[batch]\nworkers = 4"}]}
```

Pi 先读现有 UTF-8 文件，将所有替换对照同一份原文定位，再从后往前应用，防止前一项修改改变后面的偏移。每处匹配要唯一，多个区间不能重叠。如果某项校验失败，这次调用不会进入写回阶段。源码也有处理换行、行尾空白及部分 Unicode 字符差异的匹配逻辑。`write` 则直接使用传入的全文。 [Pi 编辑执行](https://github.com/earendil-works/pi/blob/d5b3de22d0e24a3e9c38a9410d3329b099717283/packages/coding-agent/src/core/tools/edit.ts#L159) · [替换算法](https://github.com/earendil-works/pi/blob/d5b3de22d0e24a3e9c38a9410d3329b099717283/packages/coding-agent/src/core/tools/edit-diff.ts#L291)

### Codex CLI

Codex 的常规本地编码路径用 `exec_command` 读、搜和运行测试，用 `apply_patch` 修改文件。Shell 可以是当前环境的默认 Shell。源码里的部分模型提示词明确建议用 `rg` 搜索，并把编辑交给 `apply_patch`。 [Codex 文件操作提示词](https://github.com/openai/codex/blob/72f999edc7848961b99c4b98bf1e62d12fa35798/codex-rs/core/gpt_5_2_prompt.md#L250)

| 工具 | 输入 | 输出 |
| --- | --- | --- |
| `exec_command` | `cmd`，可选 `workdir`、`yield_time_ms`、`max_output_tokens` 等 | 命令输出。已结束可返回 `exit_code`，还在执行可返回 `session_id`。 |
| `write_stdin` | `session_id`，可选 `chars` 和等待时长 | 进程的近期输出。`chars: ""` 可轮询，不向标准输入写数据。 |
| `apply_patch` | 所核对的模型工具定义接收自由格式补丁文本 | 更新摘要或错误。一份补丁可新增、修改、删除或移动多个文件。 |
| `view_image` | 本地图片 `path` | 供模型查看的图片内容。 |

读和搜可以分别调用 `exec_command({"cmd":"sed -n '4,5p' jobs.toml"})` 与 `exec_command({"cmd":"rg -n '^workers' jobs.toml"})`。要按文件名匹配，可用 `rg --files -g '*.toml'`。修改使用以下补丁，`[batch]` 前的空格表示上下文行。本机 CLI 的补丁执行入口实测只修改了第 5 行。

```diff
*** Begin Patch
*** Update File: jobs.toml
@@
 [batch]
-workers = 2
+workers = 4
*** End Patch
```

这里由模型生成补丁，Harness 解析并应用。Pi 则由模型传旧、新文本，再由工具生成 diff。两条路径在轨迹中留下的参数形态不同。 [Codex Shell schema](https://github.com/openai/codex/blob/72f999edc7848961b99c4b98bf1e62d12fa35798/codex-rs/core/src/tools/handlers/shell_spec.rs#L36) · [补丁 schema](https://github.com/openai/codex/blob/72f999edc7848961b99c4b98bf1e62d12fa35798/codex-rs/core/src/tools/handlers/apply_patch_spec.rs#L18)

### DeepSeek Harness（DSH）

DSH 的文件工具经 `ctx.fs` 访问当前执行环境。`glob` 和 `grep` 是独立模型工具，底层直接启动打包的 ripgrep。调用里保留了搜索目标和过滤条件，模型无需拼出 Shell 命令。 [DSH 工具目录](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/tool-catalog.zh.md)

| 工具 | 输入 | 输出 |
| --- | --- | --- |
| `read` | `file_path`，可选 `offset`、`limit` | 有路径、行号和分页提示的 UTF-8 文本。默认一页最多 2,000 行，另受输出大小约束。 |
| `read_image` | `file_path` | 支持的图片附件，可缩小大图。取决于附件能力与当前模型。 |
| `edit` | `file_path`、`old_string`、`new_string`，可选 `replace_all` | 成功文本或明确的匹配错误，另有可供 UI 回放的差异元数据。 |
| `write` | `file_path`、`content` | 创建或整份覆盖，返回创建或更新确认。 |
| `glob`／`grep` | `pattern`、可选 `path`，`grep` 还接收 `include` | `glob` 返回匹配路径，可涵盖隐藏和被忽略的文件。`grep` 返回按文件分组的行号和匹配文本。 |
| `bash`／`pwsh` | `description`、`command`，可选工作目录、超时等 | 命令输出。支持后台执行的配置可返回 job ID，并用 `job_output` 或 `job_kill` 管理。 |
| `apply_patch` | `input` 为补丁字符串 | 变更路径摘要与差异元数据。是否注册由预设中的 `applyPatch` 控制。 |

实测 `read({"file_path":"jobs.toml","offset":4,"limit":2})` 的文本正文是 `4: [batch]` 和 `5: workers = 2`，还会提供独立的行号元数据。查内容用 `grep({"path":"jobs.toml","pattern":"^workers"})`，找路径用 `glob({"pattern":"*.toml"})`。修改用下面的参数。

```json
{"file_path":"jobs.toml","old_string":"[batch]\nworkers = 2","new_string":"[batch]\nworkers = 4"}
```

只传重复的旧文本，实测返回 `FS_AMBIGUOUS_EDIT`。显式传 `replace_all: true` 会替换所有匹配位置。源码中的本地后端先规范化换行，再做字面匹配。另有观察策略插件可强制先读取已有文件，并检查读取后的文件版本。本地检视的交付配置默认关闭该策略，沙箱仍是独立的检查。该快照的 `base` 和 Web `standard` 配置也关闭了 `apply_patch`，与工具目录文字中所述默认值有出入。测试多文件补丁时显式启用了它。 [DSH 文件工具说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/fs/tool-fs/README.zh.md) · [快照中的 Web 配置](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/bundle/web-app/presets/standard.patch.yml#L27)

### Hermes Agent

Hermes 的 `file` 工具集提供四个接口。`search_files` 同时承担内容搜索与文件名发现。运行在本地、容器或 SSH 环境时，文件工具会走对应环境的后端，因此路径属于具体的执行环境。 [Hermes 工具参考](https://hermes-agent.nousresearch.com/docs/reference/tools-reference) · [环境后端](https://hermes-agent.nousresearch.com/docs/developer-guide/terminal-environment-plugin)

| 工具 | 输入 | 输出 |
| --- | --- | --- |
| `read_file` | `path`，可选 `offset`、`limit`，行号从 1 开始 | JSON，含 `content`、`total_lines` 和文件大小等。正文使用 `行号\|内容`，分页可带 `next_offset`。部分文档格式还会提取为可读文本。 |
| `search_files` | `pattern`，可选 `target`、`path`、`file_glob`、`limit`、`offset`、`output_mode`、`context`、`order` | `target:"content"` 返回匹配、路径或计数，`target:"files"` 返回按 glob 匹配的文件路径。 |
| `patch` | `path`、`old_string`、`new_string`，可选 `replace_all` | 返回成功与否、统一 diff、变更路径和适用的语法检查。支持对空白、缩进等差异做模糊匹配。 |
| `write_file` | `path`、`content` | 创建或整份覆盖。可以返回写入字节数、校验与语法检查结果。 |
| `terminal`／`process_manage` | 命令、工作目录、超时等／进程操作与 ID | 命令输出、退出状态或后台进程 ID，后续可查日志、轮询或结束进程。 |

实测读取第 4–5 行返回 `content: "4|[batch]\n5|workers = 2"`。`search_files({"path":"jobs.toml","target":"content","pattern":"^workers"})` 返回 `total_count: 2` 和两条带 `line` 的匹配。`target:"files"` 配合 `"*.toml"` 返回文件路径。下面这次修改返回 `success: true`、diff 和 `lint.status: "ok"`。

```json
{"path":"jobs.toml","old_string":"[batch]\nworkers = 2","new_string":"[batch]\nworkers = 4"}
```

随后实测整份覆盖被 `write_file` 以 `stale_write_blocked: true` 拒绝。原因是本次任务只读了两行，局部修改成功也没有建立完整内容基线。Hermes 会检查整份覆盖依据的版本是否仍有效。`patch` 还可接收 `{mode:"patch", patch:"…"}` 的多文件补丁。所检视的源码按模型家族决定是否在 schema 中主动展示该形态。 [Hermes 文件工具实现](https://github.com/NousResearch/hermes-agent/blob/97a9ae8ee55d31bebce49f1fb6b5ef775323976a/tools/file_tools.py#L959) · [整份覆盖检查](https://github.com/NousResearch/hermes-agent/blob/97a9ae8ee55d31bebce49f1fb6b5ef775323976a/tools/file_tools_write_guards.py#L555)

### OpenClaw

OpenClaw 的文件接口和 Pi 接近。实测本机运行时构造出的内置工具为 `ls`、`read`、`edit`、`write`、`apply_patch`、`exec`、`process`。源码工具库中有 `grep` 和 `find`，此处实测的会话工具集合没有暴露这两个名字。工具配置、运行时类型、应用入口与沙箱状态都可能改变模型实际拿到的列表。 [OpenClaw 工具概览](https://docs.openclaw.ai/tools) · [快照中的注册代码](https://github.com/openclaw/openclaw/blob/f2a629ea05ce3f46c3d89a6d45866c50ad2c04cf/src/agents/core-coding-tools.ts#L116)

| 工具 | 输入 | 输出 |
| --- | --- | --- |
| `read` | `path`，可选 `offset`、`limit` | 所选范围的文本，或支持的图片内容。 |
| `ls` | 可选 `path`、`limit`、`after` | 目录条目，`after` 是分页游标。 |
| `edit` | `path`、`edits: [{oldText,newText}]` | 成功文本和差异信息，或匹配错误。支持同文件内多处独立替换。 |
| `write` | `path`、`content` | 创建或整份覆盖，自动创建父目录，结果可带变更状态与 diff。 |
| `exec`／`process` | `command`、可选工作目录等／`action`、可选 `sessionId` 等 | 命令输出和执行状态。后台进程用 `process` 轮询、读日志、写输入或结束。 |
| `apply_patch` | `input` 为补丁字符串 | 受影响文件列表。可用性受工具策略和配置控制。 |

实测 `read({"path":"jobs.toml","offset":4,"limit":2})` 返回 `"[batch]\nworkers = 2\n"`，`exec({"command":"rg -n '^workers' jobs.toml"})` 返回 `2:workers = 2` 和 `5:workers = 2`。`edit` 接收与 Pi 示例相同的 `edits[]`，重复旧文本报错，加上 `[batch]` 后成功，结果里有 `firstChangedLine: 5`。同一份 Codex 示例补丁放入 `apply_patch` 的 `input` 字段也能应用。 [OpenClaw 补丁文档](https://docs.openclaw.ai/tools/apply-patch) · [OpenClaw 工具策略](https://docs.openclaw.ai/gateway/config-tools/tool-policy)

## 五种接口如何取舍

| 操作 | Pi | Codex CLI | DSH | Hermes | OpenClaw |
| --- | --- | --- | --- | --- | --- |
| 读取文本 | `read` | `exec_command` | `read` | `read_file` | `read` |
| 搜内容／找路径 | `grep`／`find`，可启用 | `exec_command` 调 `rg` | `grep`／`glob` | `search_files` 的两种 `target` | 实测走 `exec`，`ls` 可直接列目录 |
| 单文件局部改动 | `edits[]` | `apply_patch` 的一个文件段 | 一组字面替换，支持全替换 | `patch` 的替换模式，支持全替换 | `edits[]` |
| 多文件补丁 | 可组合多次工具调用，或经 Shell 调用补丁程序 | `apply_patch` | 可配置 `apply_patch` | `patch` 的补丁模式 | `apply_patch`，受策略控制 |
| 工作区轨迹能直接区分的动作 | 独立文件调用 | Shell 调用与文件变更项 | 独立文件与搜索调用 | 搜索、局部改动、整份覆盖各有语义 | 文件操作独立，Shell 搜索意图在 `command` |

专用工具给出明确的目标与参数，便于做权限判断、展示和统计。Shell 适用于现有 CLI 和任意组合操作，精确理解其副作用需要结合命令、工作目录和实际执行结果。按旧文本修改只需要传有改动的区域。整份覆盖传完整正文，便于创建文档与生成文件，已有内容的保护取决于工具是否校验版本或要求先读取。补丁可以在一个调用里表达跨文件变更。能否保证事务、失败时是否已经改过部分文件，由执行器决定。

### 文本工具能改哪些文件

`edit` 或 `patch` 的传统文本形态按内容定位。工作区中可读取、可写入的 UTF-8 文本，例如 `.ts`、`.py`、`.toml`、`.json`、`.md` 和 `Dockerfile`，一般都可以编辑。匹配可跨多行，也可以只覆盖行中的一段。用空字符串替换可删除对应片段，保留原片段并追加新行可完成插入。工具按文本完成修改，改完后的语法是否有效取决于是否有后续检查。Hermes 这次实测对 TOML 返回了语法检查结果。

读取和编辑的格式范围需要分别确认。能够显示截图，或从 PDF、Word、Excel、SQLite 提取文本，只说明读取端支持这种输入。这些文件的编辑应使用对应格式的解析器、库或服务，避免拿解码后的文本覆盖原始字节。 [Pi 文本编辑工具](https://github.com/earendil-works/pi/blob/d5b3de22d0e24a3e9c38a9410d3329b099717283/packages/coding-agent/src/core/tools/edit.ts#L83) · [Hermes 文件格式说明](https://hermes-agent.nousresearch.com/docs/reference/tools-reference)

## 文件之外还有哪些工具

| 能力 | 常见输入 → 输出 | 产品示例 |
| --- | --- | --- |
| 提问、计划与目标 | 问题和候选项 → 用户答案。步骤与状态 → 任务进度。目标描述 → 持久目标状态。 | Codex 的 `request_user_input`、`update_plan`，DSH 的 `ask_user_question`、`todo_write`，Hermes 的 `clarify`、`todo_list`。Pi 可加载官方 `questionnaire` 示例。 |
| 子 Agent 与会话 | 自包含任务、工作目录、可选模型 → 子 Agent ID 或输出。后续通过消息、等待或取消更新状态。 | Codex 的 `spawn_agent` 系列，DSH 的 `subagent`，Hermes 的 `delegate_task`，OpenClaw 的 `sessions_spawn`。 |
| 网页与浏览器 | 查询 → 搜索结果。URL → 页面内容。浏览器操作 → 页面状态、截图或执行结果。 | Codex 网页搜索，DSH `web_search`／`web_fetch`，Hermes `web_search`／`web_extract`，OpenClaw `web_search`／`web_fetch`／`browser`。浏览器与桌面操作的路径见[浏览器控制与 Computer Use](browser-control.md)。 |
| 记忆、调度和消息 | 查询 → 记忆条目。时间与任务 → 调度 ID。收件人与正文 → 发送结果。 | Hermes 的 `memory`、`cronjob_manage`，OpenClaw 的 `memory_search`、`memory_get` 和消息工具，DSH 的 `schedule_*`。 |
| 工具发现与组合 | 查询 → 候选工具及 schema。脚本 → 一组嵌套调用的结果。 | Pi 的 `tool_search`／`codemode`，Codex 的工具发现与 Code Mode，DSH 的 `run_code`，Hermes 的 `execute_code`，OpenClaw 的 Code Mode。启用条件因产品而异。 |
| 媒体和产物 | 提示词、图片或文件 → 附件、路径、引用或预览 | 原生图片读取和独立生图工具是不同能力。文件路径或附件 ID 只是引用，界面还需渲染或分发对应产物。 |

各产品的完整目录随版本和预设变化。这里列出常见能力及其输入输出，文件例子用来解释可观察的实现差异。 [Pi SDK](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/sdk.md) · [Codex CLI](https://learn.chatgpt.com/docs/codex/cli) · [DSH 工具目录](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/tool-catalog.zh.md) · [Hermes Toolsets](https://hermes-agent.nousresearch.com/docs/reference/toolsets-reference) · [OpenClaw 工具目录](https://docs.openclaw.ai/tools)

## 权限、审批与后台执行

- **工具可见性与执行权限。** 注册表与 allow/deny 决定模型能发起哪些调用。沙箱、工作区根路径、远程身份和服务端权限决定调用实际能触及什么。例如，允许 Shell 工具的同时仍可把工作区挂成只读。反过来，只禁用 `write` 也需要检查 `edit`、补丁、Shell 及其他可写入口。 [Codex 权限](https://learn.chatgpt.com/docs/permissions) · [OpenClaw 工具权限](https://docs.openclaw.ai/gateway/security/tool-permissions)
- **提问与审批。** 「选几个 worker？」用于补全参数。「是否允许执行这条命令？」请求对具体动作的授权。审批记录需要关联会话、当前轮、工具调用、目标、用户决策与授权范围。Codex App Server 将命令审批和文件变更审批作为可独立关联的请求。 [Codex 审批协议](https://learn.chatgpt.com/docs/app-server#approvals)
- **网络和 IPC。** 工具可以在本机执行，模型调用仍可能走网络。远程 MCP、云搜索、SSH 工具和本机浏览器也各有网络或 IPC 路径。命令沙箱的网络规则只覆盖相应执行路径，需要另外核对浏览器、连接器和外部服务的授权。 [Codex 安全说明](https://learn.chatgpt.com/docs/agent-approvals-security)
- **并行、排队与取消。** 同一轮模型可能发出多个工具调用。相同文件上的写入需要考虑顺序，跨文件调用也可能失败一半。后台进程返回 ID 后可以继续活着，模型一轮结束或用户插话都不能证明它已经停止。出现超时、取消或连接断开时，把「是否已生效」与「是否收到成功结果」分开记录，才能判断是否可以重试。

## 工具结果和轨迹该怎么看

工具系统通常同时服务模型、SDK、界面与事后审计。不同消费方所需的内容不同。

| 数据 | 在一次 `edit` 中可能包含什么 |
| --- | --- |
| **原始调用** | 工具名、调用 ID、`path` 或 `file_path`、旧文本、新文本、执行环境与调用时间。 |
| **模型可见结果** | 成功短句、错误原因、读到的文本、图片或下一页位置。长输出可以截断，并给可继续读取的引用。 |
| **供 SDK 或界面使用的数据** | 结构化匹配列表、退出码、diff、变化行、后台 ID、附件引用。Pi 有 `details` 与程序化 `structuredContent`，DSH 的文件工具带有展示元数据。 |
| **会话和外部产物** | 工具调用、执行状态、审批决定和结果事件。完整输出或二进制文件可能单独保存，轨迹中只留引用。 |

实际排查时，可以沿着调用 ID 检查原始参数、审批、执行结果和下一次模型输入，再对照磁盘变化。Pi 将工具结果关联为 `role: "toolResult"`，DSH 用 `tool/call` 与 `tool/result` 事件记录调用及结果，Codex App Server 则向客户端发出 `commandExecution`、`fileChange` 等项目。客户端事件、磁盘会话记录和模型 HTTP 报文各有自己的字段和持久化策略。看到成功气泡只证明界面收到了可展示的结果，核实副作用仍要看执行结果或实际资源状态。 [Pi 工具结果组装](https://github.com/earendil-works/pi/blob/d5b3de22d0e24a3e9c38a9410d3329b099717283/packages/agent/src/agent-loop.ts#L940) · [DSH 持久化目录](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/persistence-catalog.zh.md) · [Codex App Server 事件](https://learn.chatgpt.com/docs/app-server)

长任务还需要区分完整历史、模型上下文和外部产物。截断决定一次工具结果能带回多少数据，上下文压缩决定后续请求如何保留已发生的调用与结果。 [上下文压缩](context-compaction.md)

## 验证范围

| Harness | 本文所用证据 |
| --- | --- |
| Pi | Coding Agent `1.4.0` SDK 实测，源码快照 `d5b3de22d`。 |
| Codex | 本机 CLI `0.143.0` 实测补丁执行入口，注册和参数来自源码 `72f999e`。Shell 读取和搜索示例说明接口用法。 |
| DSH | `0.2.2-rc.1` 源码 `fcc0ad4621`，直接调用工具执行器验证读、改、写、补丁。文件与搜索相关的四个测试文件共 275 项通过。 |
| Hermes | `97a9ae8ee5` 源码，隔离环境中实测带行号读取、搜索两种目标、歧义、局部修改和整份覆盖拒绝。 |
| OpenClaw | 本机 `2026.10.1 (0859b50)` 发布包实测，另核对源码快照 `f2a629ea05c` 的注册与参数。 |

这些实验调用真实工具或补丁入口，检查了输出和文件字节。要比较模型选工具的稳定性，可以固定模型、工具可见集、提示词、权限和工作区，多次运行同一任务并统计读错文件、误改、工具重试、延迟和 token 用量。

---
title: Agent 系统提示词
description: 对比八种 Harness 的基础提示词、项目指令、工具描述和运行时上下文，追踪它们如何进入模型请求。
---

从仓库根目录打开一个编码 Agent，让它修改 `packages/billing`。仓库根目录和计费子目录都有 `AGENTS.md`。**模型在第一次改文件之前看到了哪些规则？** 答案取决于 Harness 找到了哪些文件、把内容放进了哪里、何时更新，以及模型提供商最终收到了什么。

同一句规则可以进入系统提示词，也可以作为单独的开发者或用户消息传入。下文对比的是公开源码和官方文档。Claude Code 的完整默认系统提示词未公开，因此只描述官方确认的行为。各项目源码和文档核对于 2026 年 12 月 3 日。

## 一条模型请求有哪些输入

| 输入 | 决定什么 | 常见来源 |
| --- | --- | --- |
| **基础指令** | Agent 的角色、工作方式、工具使用习惯与交付要求 | 产品内置模板、模型配置、Agent 定义、用户覆盖文件 |
| **项目指令** | 在这个仓库或目录怎么工作，例如测试命令和编辑约定 | `AGENTS.md`、`CLAUDE.md`、目录规则或配置的指令文件 |
| **运行时上下文** | 当前在哪个目录、使用哪个模式、有哪些渠道和运行限制 | 会话状态、工具注册表、工作区、记忆快照、插件贡献 |
| **工具定义** | 模型能发出哪些结构化调用，每个参数是什么 | 原生工具、MCP、插件提供的 schema |
| **对话内容** | 用户当前要做什么、此前做过什么、工具返回了什么 | 历史、用户消息、工具结果、会话压缩摘要 |

Harness 可以把多层文本装进一个缓存前缀，也可以保留独立的请求项。**工具的提示说明、提供商收到的工具 schema、执行器的权限判定是三份不同的证据。** 例如 Plan 模式可以在提示词里要求先分析，但能否写文件要看实际工具权限。 [Harness 工具系统](harness-tools.mdx) · [上下文压缩](context-compaction.md)

## 八种 Harness 的组成与装配

| Harness | 基础提示词的设计 | 项目规则和运行时内容如何加入 |
| --- | --- | --- |
| **Codex** | 公开的 `default.md` 像一份编码工作规范，包含怎样搜仓库、编辑、验证、反馈进度和引用文件。基础指令也可来自模型配置，不能从单个模板推断所有模型的完整提示词。 | `AGENTS.md` 走独立的目录发现流程。所查 `main` 的请求构造把基础指令写成请求输入前部的片段并分别处理工具定义。具体线格式需要看客户端版本和传输路径。 [基础模板](https://github.com/openai/codex/blob/main/codex-rs/protocol/src/prompts/base_instructions/default.md) · [模型指令](https://github.com/openai/codex/blob/main/codex-rs/core/src/session/world_state.rs) · [请求构造](https://github.com/openai/codex/blob/main/codex-rs/core/src/client.rs#L1284-L1309) · [目录指令](https://learn.chatgpt.com/docs/agent-configuration/agents-md) |
| **Claude Code** | 出厂提示词包含软件工程指令。Output Style 改角色、语气和格式，自定义样式可以用 `keep-coding-instructions` 保留工程指令。CLI 和 Agent SDK 分别提供追加方式。 | 官方 SDK 文档说明，`CLAUDE.md`、当前目录、平台和 shell 等经对话传入。某些动态数据如 Auto Memory 路径默认在 preset 内。SDK 可配置把这类内容移到首条用户消息，便于复用静态前缀。 [Output Styles](https://code.claude.com/docs/en/output-styles) · [Agent SDK 提示词和缓存](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts) |
| **Pi** | 编码身份简短，工具简介和操作规则随实际可用工具生成。`SYSTEM.md` 替换默认基础文本，`APPEND_SYSTEM.md` 提供补充。 | 项目规则、可用 Skills 索引和 `cwd` 有独立的命名 section。更新可按 section 计算差异。支持对话中途 system 消息的模型可原位收到更新，其他路径由适配器映射。 [组装函数](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/src/core/system-prompt.ts#L128-L228) · [配置文件](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/configuration.md) · [模型消息表示](https://github.com/earendil-works/pi/blob/main/packages/ai/README.md#system-messages) |
| **Oh My Pi** | 默认是一份更细的工程工作说明，涵盖探索、委派、编辑前检查、验证和收尾。可用 `SYSTEM.md` 替换默认正文，也可以用 `SYSTEM_TEMPLATE.md` 控制渲染。 | 静态指令在前，仓库规则、目录结构、工作树等放入后置的 `<project-context>`。使用自定义基础提示时，生成的项目块仍可能存在。Anthropic 路径可在项目块前设缓存断点。 [默认模板](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/prompts/system/system-prompt.md) · [自定义与缓存布局](https://github.com/can1357/oh-my-pi/blob/main/docs/system-prompt-customization.md) |
| **DeepSeek Harness** | 由 Cordis 插件贡献有序的 section，包含 Harness 身份、部署 persona 与工具使用指导。同名 section 可按 Agent 作用域覆盖。 | 第一份系统提示写为 `system/message`，普通修改追加变更片段，压缩后再重建系统头。工作区规则作为带来源的 `user/message` 写入。适配器按路由支持映射这些系统更新，工具定义随该 step 的可见工具集交付。 [系统提示词包](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/system-prompt/README.md) · [规则加载](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/context/agent-instructions/README.md) |
| **Hermes** | `SOUL.md` 或默认身份先给出 Agent 的行为设定，再放工具、模型和编码指导。系统提示同时服务个人 Agent 和编码任务。 | 把稳定指导、项目上下文与易变信息分层。`MEMORY.md` 和 `USER.md` 按会话加载快照。插件在 `pre_llm_call` 增加的临时上下文可走当前用户消息，保留已经缓存的系统前缀。 [组装源码](https://github.com/NousResearch/hermes-agent/blob/main/agent/system_prompt.py) · [Prompt Assembly](https://hermes-agent.nousresearch.com/docs/developer-guide/prompt-assembly) |
| **OpenClaw** | 面向常驻和多渠道 Agent，系统提示包含身份、工具、工作区、记忆和渠道交付。主 Agent 和子 Agent 可采用不同的提示词模式。 | 运行时采集工具、沙箱、渠道和工作区信息，再调用渲染器。`SOUL.md`、`IDENTITY.md`、`USER.md` 各自提供上下文。使用外接 Codex 时，Codex 还可能加入自己管理的上下文。 [系统提示词架构](https://docs.openclaw.ai/concepts/system-prompt) · [Agent 工作区](https://docs.openclaw.ai/concepts/agent) |
| **OpenCode** | 由所选 Agent 决定基础提示。Markdown Agent 的正文可作为 `system`，替换该 Agent 的 provider 基础提示。Build、Plan 或自定义角色可以各配工具权限。 | 基础段落后还有 Code Mode、MCP、Skills、项目指令、环境和会话级指令。运行中可识别已加载规则的更新，源码分开保存初始指令状态和后续差异。 [Agent 定义](https://opencode.ai/docs/agents/) · [装配顺序](https://opencode.ai/docs/instructions/#ordering) · [指令状态源码](https://github.com/anomalyco/opencode/blob/d21b0790a6c146815f28fea604e41e922f009590/packages/core/src/session/instruction-state.ts#L40-L77) |

## 项目规则何时进入模型输入

以 `packages/billing/AGENTS.md` 为例，里面写着「修改计费代码后，运行该包的测试」。

- **Pi 按启动目录向上发现规则。** 从仓库根目录启动和从计费子目录启动，初始提示词可见的规则链不同。 [Pi 项目规则](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/configuration.md#context-files)
- **DeepSeek Harness 可以在文件操作触达下级目录后补充规则。** 规则、来源和新的会话消息都可沿轨迹检查。要判断是否影响某次调用，需要确认那次调用前的模型请求已经收到它。 [DSH 发现与刷新](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/context/agent-instructions/README.md)
- **OpenCode 会在探索中加入下级规则。** 对已适用的规则文件，运行中修改后可以在下一次模型请求前生成更新。提交回退会清空规则状态并触发重新加载。 [OpenCode 发现](https://opencode.ai/docs/instructions/#discovery) · [规则更新](https://opencode.ai/docs/instructions/#updates)

同一个模型在不同 Harness 中漏跑测试，可能源于规则没被发现、加载得太晚、后续更新尚未交付，或者测试工具不可用。先验证输入和权限，再把差异归因于模型。

## 固定前缀与动态片段

前缀缓存关注请求序列化后的内容与顺序。把日期、临时路径或轮次状态塞进靠前的位置，可能让后面原本稳定的文本失去前缀复用。把稳定规则放前面、变化频繁的内容放后面，可以把重算范围限制在发生变化的位置。实际能否命中还要看提供商的前缀匹配、缓存断点和模型路由。

Oh My Pi 把项目上下文放到静态提示后面，适合多个工作树共享编码指导。Hermes 保留稳定的会话前缀，把临时插件信息放进当轮用户消息。DSH 能保留提示词更新的历史，在压缩后重建系统头。它们优化的是不同的变化来源。 [Oh My Pi 提示词块](https://github.com/can1357/oh-my-pi/blob/main/docs/system-prompt-customization.md#block-layout-and-prompt-caching) · [Hermes 缓存层](https://hermes-agent.nousresearch.com/docs/developer-guide/prompt-assembly) · [DSH 系统提示词](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/system-prompt/README.md)

## 怎样验证某条指令真的生效

1. **固定实验条件。** 使用同一个模型、项目和善后可控的测试任务。命令、版本、工作目录和工具权限尽量保持一致。
2. **检查第一轮请求。** 找到基础指令、项目规则和工具定义。记录它们的来源和实际位置，例如 provider 系统字段、开发者输入项或带来源的用户消息。
3. **触发一次变化。** 让 Agent 读取下级目录，或修改一份已加载的规则。检查下一轮请求里出现的是新片段、完整重建后的提示词，还是旧快照。
4. **把请求和执行串起来。** 找到模型据此发出的工具调用，并确认工具执行器决定了什么。如果只有本地轨迹，就记录能验证到的最后一个节点。本地事件和调试快照能说明 Harness 装配了什么。要核对提供商实际收到的字段，还需要可用的请求诊断。

OpenClaw 的 `/context detail` 可查看注入文件和工具 schema 的占用。对于记忆导致的行为变化，可以用相同方法区分「条目进入记忆库」和「条目进入本轮模型输入」。 [OpenClaw 上下文诊断](https://docs.openclaw.ai/concepts/context) · [Agent 记忆](agent-memory.mdx)

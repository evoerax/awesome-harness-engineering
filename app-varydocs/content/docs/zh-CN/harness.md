---
title: Harness 概览
description: Agent 如何组织模型输入、发起工具调用并根据结果继续执行。
---

Harness 把用户意图、模型响应和工具反馈串成执行循环。它决定模型能看到哪些指令、历史和工具，以及一次工具调用结束后如何继续。

![组装上下文并请求模型。工具结果回到下一轮模型请求，最终回复返回给用户。](/images/anatomy/harness.svg)

- [Agent 系统提示词](agent-system-prompt.md)比较八种 Harness 怎样组装基础指令、项目规则与运行时上下文。
- [Context Compaction 上下文压缩](context-compaction.md)比较长任务中的会话历史、模型输入和外部状态。
- [Agent 记忆](agent-memory.mdx)追踪经验如何跨会话写入、筛选、召回并进入模型请求。
- [Harness 工具系统](harness-tools.mdx)通过五种实现对比工具注册、参数、执行权限和运行轨迹。

一次工具调用可以由 Harness 发起，由 Runtime 调度，在 Environment 中产生实际变化。工具结果、界面状态与环境变化之间可以用同一个调用 ID 关联。

---
title: Context Compaction 上下文压缩
description: 理解长会话如何压缩历史、保留状态并评估信息损失。
---

# Context Compaction

上下文压缩在长会话中缩减后续模型请求携带的信息，为继续执行留出空间。它需要同时处理信息保留、工具调用完整性、存储与恢复。本文基于 2026-11-27 可访问的公开资料和下述源码快照，具体行为会随版本和配置改变。

## 一个压缩周期

1. 检测上下文预算，或由用户手动触发。
2. 选择压缩范围和需要原样保留的近期消息，保持工具调用及其结果的关系。
3. 生成摘要或其他压缩表示，并构造下一次模型输入。
4. 将压缩结果与边界写入会话状态，必要时支持重建或重试。

会话历史、模型输入和文件系统是不同的状态。聊天记录可以留存，但后续模型请求未必包含全部记录。压缩摘要可能丢失早期约束、决策原因、精确标识符或工具结果。

## 设计选择

| 维度 | 需要回答的问题 |
| --- | --- |
| 触发 | 手动、预算阈值、任务边界还是溢出后恢复？ |
| 保留 | 原样保留近期消息、指令、工具调用还是结构化任务状态？ |
| 生成 | 截断、编辑、模型摘要或服务端压缩？ |
| 会话 | 原始记录是否保存，Agent 能否检索？ |
| 恢复 | 压缩失败、重复压缩或工具运行中收到消息时如何处理？ |
| 评测 | 完成率、约束遵守、精确字段保留、延迟和 token 成本如何变化？ |

## 实现样本

**Pi** 根据 token 预算选择切点，摘要旧消息并保留近期消息。它写入带 `firstKeptEntryId` 的 compaction entry，构建后续上下文时结合摘要和保留部分。切点不能拆开工具调用与结果。源码快照：[压缩逻辑](https://github.com/earendil-works/pi/blob/9a4dcacb77e6103b4b096380ab5f2e35cb99368b/packages/coding-agent/src/core/compaction/compaction.ts#L391)、[会话重建](https://github.com/earendil-works/pi/blob/9a4dcacb77e6103b4b096380ab5f2e35cb99368b/packages/coding-agent/src/core/session-manager.ts#L473)。

**Codex** 在所核对的快照中，手动压缩按 provider 能力选择远端或本地路径，远端压缩结果经客户端安装到会话历史。源码快照：[任务入口](https://github.com/openai/codex/blob/d7ebabf7b7bbd2b4b1004ba2fdd908a7c67971d1/codex-rs/core/src/tasks/compact.rs#L65)、[历史安装](https://github.com/openai/codex/blob/d7ebabf7b7bbd2b4b1004ba2fdd908a7c67971d1/codex-rs/core/src/compact_remote_v2_installation.rs#L226)。

**Claude Code** 官方文档描述自动压缩，以及通过 `CLAUDE.md` 中的 Compact Instructions 或 `/compact` 指定摘要重点。文档提醒早期详细指令可能丢失。[官方文档](https://code.claude.com/docs/en/how-claude-code-works#when-context-fills-up)

## 评测方案

下面是建议实验，尚未执行。在同一个小型代码仓库中，用户在会话开头提出“不要修改公共 API”，工具返回后续步骤必需的精确 ID。比较完整历史、截断、摘要加近期消息、摘要加显式保留约束和字段。压缩组使用相同目标 token 预算，分别检查一次和三次压缩后的任务通过率、API 变更、ID 保留、延迟及总 token 成本。每组记录模型、版本、提示词、输入轨迹和重复次数。

一项长任务研究报告，最终任务成绩可能掩盖早期约束的丢失，尤其当任务进度可以从磁盘恢复时。[Benchmarks Are Surprisingly Compaction-Friendly](https://arxiv.org/abs/2610.31778v2)。另一项研究考察了压缩结果对后续未知问题和精确标识符的影响。[Evaluating Context Compaction on the Questions That Come Later](https://arxiv.org/abs/2610.27301)。

## 待研究

- 多次摘要之后，哪些约束更容易退化？
- 压缩期间收到的用户纠正如何排序、持久化和注入？
- 在固定预算下，回查历史能否降低错误，以及额外延迟是多少？
- 附件、长工具输出和尚未完成的副作用如何被安全地表示？

---
title: Agent Anatomy 四层技术图谱
description: 从 Workspace、Harness、Runtime 和 Environment 理解 Agent 的组成。
---

# Agent Anatomy · 四层技术图谱

这份图谱用来组织研究问题，层次按主要职责划分。实际系统可能把多个职责放在同一个进程或组件中。每个模块可以关联多个层次。

[![Agent 四层结构示意。Workspace、Harness、Runtime 与底部的执行环境相互交互。](/images/anatomy/four-layer-reference.png)](/images/anatomy/four-layer-reference.png)

图中底行的 Local OS、Cloud VM、Container 和 Mobile 是 Environment 的示例。

| 层 | 核心问题 | 模块 |
| --- | --- | --- |
| Workspace | 人如何发起、观察和纠正工作？ | Context Rendering、Smart Composer、Message Queue、Task Dashboard、Canvas、Artifact、Plugin Center、Human-in-the-loop、Notification、Session UI、Computer Use Viewer、Context Continuity |
| Harness | 模型如何获取上下文、选择行动并继续任务？ | Agent Loop、Context Engine、Session、Compaction、Tool System、Skill、MCP、Plugin、Memory、Multi-Agent、Planning、Self-Verification、Model Routing、Hooks、Self-Improvement |
| Runtime | 任务如何执行、保存、恢复和受到约束？ | Task Lifecycle、Scheduler、Automation、Persistence、Checkpoint、Sandbox、Permission、Secrets、Observability、Fault Recovery、Concurrency、Resource Management |
| Environment | Agent 在哪些环境中感知和行动？ | Terminal、Browser Use、Computer Use、Mobile Use、File System、API、Cloud VM、Container、Native OS |

## 交界处

- **Message Queue** 的输入与反馈属于 Workspace，消息何时进入模型请求属于 Harness，持久化和重启恢复涉及 Runtime。
- **Session** 记录交互与执行历史。模型当前输入是从历史与其他信息构建的视图，二者可能不同。
- **Compaction** 更改未来模型请求使用的上下文。原始历史能否回查取决于会话存储和检索实现。
- **Sandbox 和 Permission** 分别涉及执行隔离与动作授权，可能由不同进程和平台共同实现。
- **Memory** 涉及写入、存储、检索和注入。会话摘要、长期记忆与磁盘中的任务状态应分别考察。

专题见 [Context Compaction](context-compaction.md) 和 [Browser Use](browser-use.mdx)。

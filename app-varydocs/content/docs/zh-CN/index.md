---
title: Agent Anatomy
description: 一份持续更新的 AI Agent 工程研究手册。
---

# Agent Anatomy

一份开放的 AI Agent 解剖手册。我们从人与 Agent 的交互出发，研究模型调用、工具执行、上下文管理，以及让长期任务持续运行的基础设施。

这里以技术机制为线索，通过源码、官方文档和实验理解各个模块的设计取舍。

## 从哪里开始

- [四层技术图谱](agent-anatomy.md)介绍 Workspace、Harness、Runtime 和 Environment 的职责与交界。
- [交互图谱](explorer.mdx)可以逐层探索架构，试用上下文压缩演示，并切换浏览器的运行方式。

## 按模块阅读

- [Workspace](workspace.md)关注人怎样发起任务、观察进度和接管操作。
- [Harness](harness.md)关注模型输入、工具调用与执行反馈。
- [Runtime](runtime.md)关注任务调度、持久化与故障恢复。
- [Environment](environment.md)关注 Agent 在终端、浏览器等环境中的动作与反馈。

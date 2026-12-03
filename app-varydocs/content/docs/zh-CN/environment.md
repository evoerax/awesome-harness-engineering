---
title: Environment 概览
description: Agent 通过哪些执行环境观察状态并改变外部系统。
---

Environment 提供 Agent 实际行动的场所与接口，包括浏览器、终端、文件系统、API 和容器。选择执行环境会影响能观察到的状态、能执行的动作，以及结果保存的位置。

![执行器在浏览器、终端或 API 中操作，并返回各环境中的观察结果。](/images/anatomy/environment.svg)

- [Browser Use 浏览器使用](browser-use.mdx)介绍控制协议、运行方式、会话隔离与本地实验。
- [浏览器控制与 Computer Use](browser-control.md)比较内置浏览器、Chrome 扩展与原生应用窗口的操作路径。
- [Computer Use 架构专题](computer-use-architecture.mdx)对比 Codex、WorkBuddy、TryCua 和 DeepSeek Harness 的桌面执行链路。
- [Shell 执行与权限](shell-permissions.mdx)介绍命令执行位置、系统授权及步骤恢复。
- [远程控制与 macOS 权限](computer-use-permissions.mdx)区分远程任务、实时桌面、键鼠接管与磁盘访问。

浏览器中的同一次点击可以通过浏览器工具定位网页元素，也可以通过原生应用工具操作窗口。比较实现时，应同时记录控制对象、观察接口和权限范围。

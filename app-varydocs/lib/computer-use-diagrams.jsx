'use client';

import { useId, useState } from 'react';
import styles from './computer-use-diagrams.module.css';

const architectures = {
  Codex: {
    nodes: [
      ['Codex Agent', 'Decides what to do'],
      ['Persistent JS REPL', 'Calls Sky'],
      ['Sky helper', 'Captures and acts'],
      ['Target app', 'Native window'],
    ],
    returns: 'Screenshot and AX tree return to the main agent.',
    note: '当前 macOS 的常规入口按应用绑定。Agent 可以在一次脚本里组合多个已知动作，再读取状态。',
  },
  WorkBuddy: {
    nodes: [
      ['Main agent', 'Sets the goal and calls tools'],
      ['Rust MCP + advisor', 'Chooses one GUI action'],
      ['Swift helper', 'Captures and acts'],
      ['Target app', 'Selected window'],
    ],
    returns: 'Pixels go to the advisor. A view ID and an action suggestion go to the main agent.',
    note: '视觉顾问通过 get_next_action 判断一步，主 Agent 调用动作工具。截图的底层网络去向尚未验证。',
  },
  TryCua: {
    nodes: [
      ['External harness', 'Chooses the action'],
      ['MCP / SDK / CLI', 'Calls the driver'],
      ['Cua Driver', 'Platform backend'],
      ['Target app', 'Host or guest desktop'],
    ],
    returns: 'Snapshot, action route, and evidence go back to the harness.',
    note: '驱动负责观察与投递。Sandbox SDK 可另外创建或连接有独立桌面的运行环境。',
  },
  DSH: {
    nodes: [
      ['DSH agent', 'Writes a program'],
      ['PTC or CUA REPL', 'Retains app and window handles'],
      ['Native provider', 'Swift or .NET helper'],
      ['Target app', 'Explicit window for pointer input'],
    ],
    returns: 'State, image attachments, and dispatch results return to the program.',
    note: '官方组合包使用 DSH 原生 provider。自定义 profile 也可以显式加载 TryCua provider。',
  },
};

const outcomes = {
  verified: {
    label: '已验证',
    nodes: [
      ['Dispatched', 'Input reached the execution path'],
      ['Verify new state', 'Expected result is visible'],
      ['Continue', 'Keep the receipt and evidence'],
    ],
    note: '例如点击「=」后重新读取显示值，确认它确实变成 15。',
  },
  rejected: {
    label: '派发前拒绝',
    nodes: [
      ['Rejected', 'No input was sent'],
      ['Refresh target', 'Get the current window and state'],
      ['Check authorization', 'Review the new action and scope'],
    ],
    note: '例如截图后窗口缩放，旧坐标失效。重新观察，再按新目标和参数检查授权。',
  },
  uncertain: {
    label: '派发后结果未知',
    nodes: [
      ['Outcome unknown', 'Input may have taken effect'],
      ['Observe again', 'Inspect current state without input'],
      ['Reconcile', 'Resume from verified state'],
    ],
    note: '例如点击之后连接断开。先看当前界面，再决定是否还有动作要做。',
  },
};

function DiagramOptions({ label, options, selected, onSelect }) {
  const name = useId();

  return (
    <fieldset className={styles.options}>
      <legend>{label}</legend>
      {options.map(([id, nameForDisplay]) => (
        <label key={id}>
          <input type="radio" name={name} value={id} checked={selected === id} onChange={() => onSelect(id)} />
          {nameForDisplay}
        </label>
      ))}
    </fieldset>
  );
}

function Path({ label, nodes }) {
  return (
    <ol className={styles.path} aria-label={label} lang="en">
      {nodes.map(([name, detail]) => (
        <li key={name}>
          <strong>{name}</strong>
          <span>{detail}</span>
        </li>
      ))}
    </ol>
  );
}

export function ComputerUseArchitecture() {
  const [selected, setSelected] = useState('Codex');
  const architecture = architectures[selected];

  return (
    <figure className={styles.diagram} aria-label="四套 Computer Use 的调用架构">
      <DiagramOptions
        label="选择执行链路"
        options={Object.keys(architectures).map(name => [name, name])}
        selected={selected}
        onSelect={setSelected}
      />
      <div className={styles.output} aria-live="polite" aria-atomic="true">
        <Path label="Action path" nodes={architecture.nodes} />
        <div className={styles.returnPath} lang="en">
          <span aria-hidden="true">↶</span>
          <span>{architecture.returns}</span>
        </div>
        <p>{architecture.note}</p>
      </div>
    </figure>
  );
}

const beforeDispatch = [
  ['Observe', 'Bind an app, window, and snapshot'],
  ['Propose', 'Choose the action and inputs'],
  ['Authorize', 'Check the target and permission'],
];

export function ComputerUseActionFlow() {
  const [selected, setSelected] = useState('verified');
  const outcome = outcomes[selected];

  return (
    <figure className={styles.diagram} aria-label="Computer Use 动作派发和恢复流程">
      <Path label="Before dispatch" nodes={beforeDispatch} />
      <div className={styles.branch}>
        <DiagramOptions
          label="查看动作结果"
          options={Object.entries(outcomes).map(([id, { label }]) => [id, label])}
          selected={selected}
          onSelect={setSelected}
        />
        <div className={styles.output} aria-live="polite" aria-atomic="true">
          <Path label="Outcome and next steps" nodes={outcome.nodes} />
          <p>{outcome.note}</p>
        </div>
      </div>
    </figure>
  );
}

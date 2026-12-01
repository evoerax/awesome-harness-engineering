'use client';

import { useId, useState } from 'react';
import styles from './agent-steering-flow.module.css';

const modes = {
  queue: {
    label: '排到下一轮',
    events: [
      ['Run A', '测试正在运行'],
      ['Queue', '补充指令已收下，等待当前任务结束'],
      ['Run A', '当前任务结束'],
      ['Run B', '模型读到补充指令，开始下一轮'],
    ],
  },
  steer: {
    label: '插入当前轮',
    events: [
      ['Run A', '测试正在运行'],
      ['Steer', '补充指令已收下，等待工具返回'],
      ['Run A', '测试返回结果'],
      ['Run A', '模型在同一次执行中读到补充指令'],
    ],
  },
  interrupt: {
    label: '停止后再发',
    events: [
      ['Run A', '测试正在运行'],
      ['Stop', '收到停止请求'],
      ['Run A', '当前执行结束，已完成的操作保留'],
      ['Run B', '重新发送后，模型读到补充指令'],
    ],
  },
};

export function AgentSteeringFlow() {
  const id = useId();
  const [mode, setMode] = useState('queue');

  return (
    <div className={styles.demo}>
      <fieldset className={styles.modes}>
        <legend>发送「接下来先别改配置」</legend>
        {Object.entries(modes).map(([key, { label }]) => (
          <label key={key}>
            <input checked={mode === key} name={id} onChange={() => setMode(key)} type="radio" />
            {label}
          </label>
        ))}
      </fieldset>
      <div aria-live="polite" aria-atomic="true">
        <ol className={styles.events} aria-label="模拟执行轨迹">
          {modes[mode].events.map(([source, event]) => (
            <li key={event}>
              <span lang="en">{source}</span>
              {event}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

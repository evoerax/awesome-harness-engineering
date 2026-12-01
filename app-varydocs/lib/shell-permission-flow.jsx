'use client';

import { useId, useRef, useState } from 'react';
import styles from './shell-permission-flow.module.css';

const scenarios = {
  screenshot: {
    name: '截取指定窗口',
    request: 'Capture a window',
    executor: 'Computer Use helper',
    permission: 'Screen recording',
    result: 'Local PNG preview',
    blocked: '采集组件缺少录屏权限。当前截图步骤还未开始。',
    resumed: '采集组件确认录屏授权后，继续截取原窗口。右侧可以预览 PNG。',
    reused: '录屏权限仍有效，直接截取窗口并预览。',
  },
  documents: {
    name: '读取 Documents',
    request: 'Read Documents',
    executor: 'Local file tool',
    permission: 'Folder access',
    result: 'File contents',
    blocked: '本次任务还没有目标文件夹的读取授权。当前读取步骤还未开始。',
    resumed: '选择文件夹后继续原读取步骤。之前完成的步骤保留。',
    reused: '当前任务的目录授权覆盖这次读取，直接返回文件内容。',
  },
};

export function ShellPermissionFlow() {
  const id = useId();
  const primaryAction = useRef(null);
  const [selected, setSelected] = useState('screenshot');
  const [runs, setRuns] = useState({ screenshot: 0, documents: 0 });
  const scenario = scenarios[selected];
  const count = runs[selected];
  const granted = count > 0;
  const result = count === 0 ? scenario.blocked : count === 1 ? scenario.resumed : scenario.reused;

  return (
    <div className={styles.lab} role="group" aria-label="Shell 权限流程演示">
      <fieldset className={styles.scenarios}>
        <legend>选择任务</legend>
        {Object.entries(scenarios).map(([key, option]) => (
          <label key={key}>
            <input
              type="radio"
              name={id}
              value={key}
              checked={selected === key}
              onChange={() => setSelected(key)}
            />
            <span>{option.name}</span>
          </label>
        ))}
      </fieldset>

      <ol className={styles.trace} lang="en" aria-label="Permission flow">
        <li>
          <span>Request</span>
          <strong>{scenario.request}</strong>
        </li>
        <li>
          <span>Executor</span>
          <strong>{scenario.executor}</strong>
        </li>
        <li data-state={granted ? 'granted' : 'blocked'}>
          <span>Permission</span>
          <strong>{scenario.permission}</strong>
          <small>{granted ? 'Granted' : 'Awaiting permission'}</small>
        </li>
        <li data-state={granted ? 'granted' : 'pending'}>
          <span>Result</span>
          <strong>{scenario.result}</strong>
          <small>{granted ? 'Completed' : 'Not started'}</small>
        </li>
      </ol>

      <div className={styles.controls}>
        <div className={styles.outcome} role="status">
          <strong>{granted ? `第 ${count} 次操作已完成` : '等待授权'}</strong>
          <p>{result}</p>
        </div>
        <div className={styles.actions}>
          <button ref={primaryAction} type="button" onClick={() => setRuns(previous => ({
            ...previous,
            [selected]: previous[selected] + 1,
          }))}>
            {granted ? '再次执行' : '模拟授权'}
          </button>
          {granted && (
            <button type="button" onClick={() => {
              setRuns(previous => ({ ...previous, [selected]: 0 }));
              primaryAction.current?.focus();
            }}>
              重置演示
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import { useId, useState } from 'react';
import styles from './agent-memory-lab.module.css';

const signals = {
  project: {
    label: '明确的项目约定',
    quote: '以后在 billing 仓库用 pnpm test 跑测试。',
    record: 'billing 的测试命令是 pnpm test。',
    scope: 'billing',
    topic: 'test',
    decision: '保留为项目记忆。用户明确给了长期意图、仓库范围和具体命令。',
  },
  preference: {
    label: '明确的个人偏好',
    quote: '以后给我的测试结果都先说结论，再列失败项。',
    record: '汇报测试结果时，先给结论，再列失败项。',
    scope: 'user',
    topic: 'test',
    decision: '保留为用户偏好。用户明确要求在以后同类任务中继续使用。',
  },
  temporary: {
    label: '只限这一次的请求',
    quote: '这次先跳过集成测试。',
    decision: '留在任务轨迹。用户把这条指令限定在本次任务。',
  },
  hypothesis: {
    label: '助手未验证的推测',
    quote: '我猜 billing 也许用 yarn test。',
    decision: '留在任务轨迹。它是助手尚未验证的猜测。',
  },
};

const prompts = {
  test: { label: 'billing · 跑一下测试', repo: 'billing', text: '跑一下测试。', topic: 'test' },
  docs: { label: 'billing · 查发布文档', repo: 'billing', text: '找一下发布流程的文档。', topic: 'docs' },
  other: { label: 'web-app · 跑一下测试', repo: 'web-app', text: '跑一下测试。', topic: 'test' },
};

const strategies = {
  snapshot: { label: '启动摘要', description: '同作用域的记忆在新会话启动时加载。' },
  prefetch: { label: '首轮检索', description: '构造首轮模型请求前，以当前问题检索。' },
  tool: { label: '工具检索', description: '模拟模型发起搜索，结果进入下一次模型请求。' },
};

export function AgentMemoryLab() {
  const id = useId();
  const [signalKey, setSignalKey] = useState('project');
  const [promptKey, setPromptKey] = useState('test');
  const [strategy, setStrategy] = useState('snapshot');
  const [searched, setSearched] = useState(false);

  const signal = signals[signalKey];
  const prompt = prompts[promptKey];
  const inScope = signal.scope === 'user' || signal.scope === prompt.repo;
  const topicMatches = signal.topic === prompt.topic;
  const searchReady = strategy !== 'tool' || searched;
  const included = Boolean(signal.record && inScope && searchReady && (strategy === 'snapshot' || topicMatches));

  let recall = strategies[strategy].description;
  if (!signal.record) {
    recall = '记忆库中没有这条记录。';
  } else if (!inScope) {
    recall = `新会话在 ${prompt.repo}。这条记录只适用于 ${signal.scope}，被作用域过滤。`;
  } else if (!searchReady) {
    recall = '首轮只有用户提问。触发搜索后，再查看工具结果如何进入下一次请求。';
  } else if (strategy !== 'snapshot' && !topicMatches) {
    recall = '作用域匹配，主题没有命中。';
  } else if (strategy === 'snapshot') {
    recall = '作用域匹配，随摘要加载。启动摘要不对每道问题重新做相关性排序。';
  } else {
    recall = '作用域和主题均匹配，返回记忆及其来源。';
  }

  const userInput = `user\n${prompt.text}`;
  const memoryText = included ? `${signal.record}\nsource: session-a#msg-12` : '[]';
  const searchedWithTool = strategy === 'tool' && searched;
  let payload = userInput;
  if (searchedWithTool) {
    payload += `\n\nassistant tool_call\nmemory_search(${JSON.stringify(prompt.text)})\n\ntool result\n${memoryText}`;
  } else if (included) {
    payload = `context\n${memoryText}\n\n${userInput}`;
  }

  return (
    <section className={styles.lab} aria-label="Agent 记忆实验台">
      <div className={styles.controls}>
        <label>
          旧会话里发生了什么
          <select value={signalKey} onChange={event => {
            setSignalKey(event.target.value);
            setSearched(false);
          }}>
            {Object.entries(signals).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
          </select>
        </label>
        <label>
          新会话问什么
          <select value={promptKey} onChange={event => {
            setPromptKey(event.target.value);
            setSearched(false);
          }}>
            {Object.entries(prompts).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
          </select>
        </label>
      </div>

      <fieldset className={styles.strategies}>
        <legend>召回方式</legend>
        <div className={styles.options}>
          {Object.entries(strategies).map(([key, item]) => (
            <label key={key}>
              <input type="radio" name={id} checked={strategy === key} onChange={() => {
                setStrategy(key);
                setSearched(false);
              }} />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.pipeline}>
        <ol className={styles.ledger}>
          <li>
            <strong>旧会话轨迹</strong>
            <p>「{signal.quote}」</p>
          </li>
          <li>
            <strong>{signal.record ? '写入记忆' : '仅保留轨迹'}</strong>
            <p>{signal.decision}</p>
          </li>
          <li>
            <strong>新会话召回</strong>
            <p>{recall}</p>
            {strategy === 'tool' && <button type="button" disabled={searched} onClick={() => setSearched(true)}>
              {searched ? '已完成检索' : '调用记忆检索'}
            </button>}
          </li>
        </ol>
        <div className={styles.inspector}>
          <div className={styles.inspectorHeader}>
            <strong>{searchedWithTool ? '检索后的模型输入' : '新会话首轮模型输入'}</strong>
            <span className={included ? styles.hit : undefined} role="status">{included ? '含记忆' : '无记忆条目'}</span>
          </div>
          <pre tabIndex={0} aria-label="模拟模型输入">{payload}</pre>
        </div>
      </div>
    </section>
  );
}

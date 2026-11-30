'use client';

import { useId, useRef, useState } from 'react';
import { browserModes } from './browser-modes.js';
import styles from './browser-architecture.module.css';

const modes = Object.values(browserModes);

export function BrowserArchitecture() {
  const [selected, setSelected] = useState(0);
  const tabRefs = useRef([]);
  const id = useId();
  const mode = modes[selected];
  const panelId = `${id}-panel`;

  function handleTabKey(event, index) {
    let next;
    switch (event.key) {
      case 'ArrowLeft':
        next = (index - 1 + modes.length) % modes.length;
        break;
      case 'ArrowRight':
        next = (index + 1) % modes.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = modes.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    setSelected(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className={styles.explorer}>
      <p className={styles.intro}>切换运行方式，查看 Agent 如何连接浏览器，以及会话状态由谁管理。</p>
      <div className={styles.frame}>
        <div className={styles.tabs} role="tablist" aria-label="浏览器运行方式">
          {modes.map(({ name, subtitle }, index) => (
            <button
              key={name}
              ref={node => { tabRefs.current[index] = node; }}
              id={`${id}-tab-${index}`}
              type="button"
              role="tab"
              aria-selected={selected === index}
              aria-controls={panelId}
              tabIndex={selected === index ? 0 : -1}
              onClick={() => setSelected(index)}
              onKeyDown={event => handleTabKey(event, index)}
            >
              <strong>{name}</strong>
              <span>{subtitle}</span>
            </button>
          ))}
        </div>
        <div
          className={styles.panel}
          id={panelId}
          role="tabpanel"
          aria-labelledby={`${id}-tab-${selected}`}
          tabIndex={0}
        >
          <div className={styles.diagram} role="group" aria-label="浏览器连接架构">
            <div className={styles.legend}><span>连接架构</span><span>{mode.location}</span></div>
            <div className={styles.flow}>
              <div className={styles.node}>
                <span>控制方</span>
                <strong>Agent Harness</strong>
                <small>观察 · 决策 · 行动</small>
              </div>
              <div className={styles.connection}>
                <span>{mode.connection}</span>
                <span className={styles.line} aria-hidden="true" />
                <small>{mode.protocol}</small>
              </div>
              <div className={`${styles.node} ${styles.target}`}>
                <span>{mode.targetLabel}</span>
                <strong>{mode.target}</strong>
                <small>{mode.storage}</small>
              </div>
            </div>
            <div className={styles.feedback}>
              <span>网页</span>
              <span>DOM / 无障碍树 / 截图</span>
              <span>观察结果返回 Agent</span>
            </div>
          </div>
          <div className={styles.details}>
            <h3 className={styles.title}>{mode.title}</h3>
            <p className={styles.description}>{mode.description}</p>
            <dl className={styles.facts}>
              <div><dt>会话状态</dt><dd>{mode.session}</dd></div>
              <div><dt>设计关注</dt><dd>{mode.consideration}</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

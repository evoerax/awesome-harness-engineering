'use client';

import { useId, useState } from 'react';
import styles from './harness-tool-lab.module.css';

const file = 'jobs.toml';
const oldText = '[batch]\nworkers = 2';
const newText = '[batch]\nworkers = 4';
const readWindow = { offset: 4, limit: 2 };
const searchPattern = '^workers';
const shellSearch = "rg -n '^workers' jobs.toml";
const shellMatches = '2:workers = 2\n5:workers = 2';
const replacements = [{ oldText, newText }];
const patch = [
  '*** Begin Patch',
  '*** Update File: jobs.toml',
  '@@',
  ' [batch]',
  '-workers = 2',
  '+workers = 4',
  '*** End Patch',
].join('\n');
const editResult = { content: 'Successfully replaced 1 block(s).', details: { firstChangedLine: 5 } };

const examples = {
  pi: {
    label: 'Pi',
    read: ['read', { path: file, ...readWindow }, oldText, '返回文本和分页提示。'],
    search: ['grep', { path: file, pattern: searchPattern },
      'jobs.toml:2: workers = 2\njobs.toml:5: workers = 2', '这个示例已启用 Pi 的 grep。'],
    edit: ['edit', { path: file, edits: replacements }, editResult, '传入旧文本和新文本，工具生成 diff。'],
  },
  codex: {
    label: 'Codex CLI',
    read: ['exec_command', { cmd: "sed -n '4,5p' jobs.toml" }, oldText,
      '行范围写在 Shell 命令里。'],
    search: ['exec_command', { cmd: shellSearch }, shellMatches, '轨迹中用 cmd 识别搜索意图。'],
    edit: ['apply_patch', patch, 'Success. Updated the following files:\nM jobs.toml',
      '提交自由格式补丁，段落名为上下文。'],
  },
  dsh: {
    label: 'DSH',
    read: ['read', { file_path: file, ...readWindow }, '4: [batch]\n5: workers = 2',
      '正文带行号，这里略去外层路径和分页信息。'],
    search: ['grep', { path: file, pattern: searchPattern }, 'jobs.toml\nLine 2: workers = 2\nLine 5: workers = 2',
      '独立 grep 调用，底层启动 ripgrep。'],
    edit: ['edit', { file_path: file, old_string: oldText, new_string: newText },
      'The file /demo/jobs.toml has been updated successfully.', '默认要求唯一匹配，diff 单独保存在元数据中。'],
  },
  hermes: {
    label: 'Hermes',
    read: ['read_file', { path: file, ...readWindow }, { content: '4|[batch]\n5|workers = 2', total_lines: 5 },
      '带行号的正文包含在 JSON 结果中。'],
    search: ['search_files', { path: file, target: 'content', pattern: searchPattern },
      { total_count: 2, matches: [{ line: 2, content: 'workers = 2' }, { line: 5, content: 'workers = 2' }] },
      'target 决定搜内容还是查文件名。'],
    edit: ['patch', { path: file, old_string: oldText, new_string: newText },
      { success: true, diff: '-workers = 2\n+workers = 4', lint: { status: 'ok' } },
      '局部替换可在只读过文件一部分时执行。'],
  },
  openclaw: {
    label: 'OpenClaw',
    read: ['read', { path: file, ...readWindow }, oldText, '返回所选范围的文本。'],
    search: ['exec', { command: shellSearch }, shellMatches, '实测的内置工具集合用 exec 执行内容搜索。'],
    edit: ['edit', { path: file, edits: replacements }, editResult,
      '与 Pi 一样支持在同一文件中提交多处替换。'],
  },
};

const actions = [
  ['read', '读第 4–5 行'],
  ['search', '搜索 workers'],
  ['edit', '修改 batch'],
];

function renderValue(value) {
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

export function HarnessToolLab() {
  const id = useId();
  const [harness, setHarness] = useState('pi');
  const [action, setAction] = useState('read');
  const [tool, input, output, detail] = examples[harness][action];

  return (
    <figure className={styles.lab} aria-label="五个 Harness 的文件工具对照">
      <div className={styles.controls}>
        <fieldset className={styles.choices}>
          <legend>Harness</legend>
          {Object.entries(examples).map(([key, { label }]) => (
            <label key={key}>
              <input type="radio" name={id + '-harness'} checked={harness === key} onChange={() => setHarness(key)} />
              {label}
            </label>
          ))}
        </fieldset>
        <fieldset className={styles.choices}>
          <legend>操作</legend>
          {actions.map(([key, label]) => (
            <label key={key}>
              <input type="radio" name={id + '-action'} checked={action === key} onChange={() => setAction(key)} />
              {label}
            </label>
          ))}
        </fieldset>
      </div>
      <div className={styles.inspector}>
        <p className={styles.summary} aria-live="polite" aria-atomic="true">
          <code>{tool}</code><span>{detail}</span>
        </p>
        <div className={styles.payloads}>
          <div>
            <p className={styles.label} id={id + '-input'}>调用参数</p>
            <pre aria-labelledby={id + '-input'} tabIndex={0}><code>{renderValue(input)}</code></pre>
          </div>
          <div>
            <p className={styles.label} id={id + '-output'}>结果节选</p>
            <pre aria-labelledby={id + '-output'} tabIndex={0}><code>{renderValue(output)}</code></pre>
          </div>
        </div>
      </div>
    </figure>
  );
}

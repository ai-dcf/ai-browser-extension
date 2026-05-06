# GitHub 目录递归下载设计

## 背景

当前插件在 `popup.js` 中对可解析的 GitHub URL 直接调用 `getDownloadUrl()`，目录页会落到：

- `https://github.com/{owner}/{repo}/archive/refs/heads/{branch}.zip`

这会下载整个仓库分支 ZIP，而不是当前浏览器页签所在目录。

用户希望当当前页为 GitHub 目录页，例如：

- `https://github.com/anthropics/skills/tree/main/skills/skill-creator`

插件只下载 `skills/skill-creator` 这一层目录及其子目录、文件，并打包成 ZIP。

## 范围

本次仅修改普通 GitHub 仓库目录页下载行为：

- 支持：`https://github.com/{owner}/{repo}/tree/{branch}/{path}`
- 不修改：仓库根页 `https://github.com/{owner}/{repo}`
- 不修改：文件页 `blob`
- 不修改：`gist.github.com`

ZIP 内部结构保留当前目录名作为根目录。例如：

```text
skill-creator/
skill-creator/LICENSE.txt
skill-creator/SKILL.md
skill-creator/agents/...
```

下载文件名为当前目录名加 `.zip`，例如 `skill-creator.zip`。

## 方案对比

### 方案 A：继续使用 GitHub 原生 ZIP

优点：

- 实现最简单

缺点：

- 无法限制到当前目录
- 不满足需求

结论：不采用。

### 方案 B：使用 `contents` API 递归遍历目录并用 `JSZip` 打包

优点：

- 与需求和已有方案完全一致
- 目录范围明确
- 易于在现有代码中局部改造

缺点：

- 目录层级深时会有多次 API 请求
- 受 GitHub 匿名 API 速率限制影响

结论：采用。

### 方案 C：使用 `git trees` API 获取整棵树后筛选

优点：

- 请求次数可能更少

缺点：

- 逻辑更绕
- 与现有方案不一致
- 对当前需求属于过度设计

结论：不采用。

## 设计

### URL 识别

保留 `github-downloader.js` 中现有 `parseUrl()` 逻辑，不改变 URL 识别格式。

目录页识别条件仍为：

- `parsed.type === 'tree'`
- `parsed.path` 非空

这样可以将“目录页递归下载”和“仓库根页整仓下载”分开。

### 下载策略

当点击下载按钮时：

1. 获取当前页 URL
2. 调用 `parseUrl()`
3. 若为目录页且 `path` 非空，则走“目录递归下载”分支
4. 若为其他类型，则保持现有行为

目录递归下载分支通过 GitHub Contents API 拉取目录内容：

```text
GET https://api.github.com/repos/{owner}/{repo}/contents/{path}?ref={branch}
```

返回结果中：

- `type === "file"`：读取 `download_url`，抓取文件内容后写入 ZIP
- `type === "dir"`：再次请求该目录内容，继续递归

### ZIP 路径规则

设当前目录页路径为 `skills/skill-creator`。

ZIP 根目录使用最后一段目录名：

- 根目录名：`skill-creator`

ZIP 条目路径示例：

- `skill-creator/LICENSE.txt`
- `skill-creator/SKILL.md`
- `skill-creator/agents/sub-agent.md`

不把仓库名作为 ZIP 根目录，不把上级路径 `skills/` 写入 ZIP。

### 文件命名

目录页下载完成后生成：

- `skill-creator.zip`

### 组件改动

#### `github-downloader.js`

新增或调整以下能力：

- `getContents(owner, repo, path, branch)`：请求 GitHub Contents API
- `downloadBinary(url)`：下载文件二进制内容
- `addDirectoryToZip(...)`：递归遍历目录并写入 ZIP
- `downloadDirectoryAsZip(parsed, onProgress)`：生成目录 ZIP，并返回 `{ blob, fileName }`

保留现有：

- `parseUrl()`
- 仓库根页整仓 ZIP URL 生成逻辑
- Gist 逻辑

#### `popup.js`

点击下载时区分两类路径：

- 目录页：调用下载器生成 ZIP Blob，再通过浏览器下载接口落盘
- 非目录页：保留现有下载方式

同时增加：

- 下载中禁用按钮
- 失败时提示错误信息

### 进度处理

本次只做轻量级进度反馈，不改动 UI 结构。

策略：

- 开始递归前设置“下载中”状态
- 每下载一个文件，推进一次计数
- 成功或失败后恢复按钮状态

如现有 popup UI 不展示详细进度条，则至少通过按钮禁用和报错提示体现状态变化。

### 错误处理

需要处理以下场景：

- GitHub API 请求失败
- `download_url` 为空或文件下载失败
- GitHub API 速率限制
- 页面 URL 可识别但目录为空
- 网络异常

错误文案原则：

- 对用户展示简短、可理解的信息
- 在控制台保留详细错误，便于调试

## 验收标准

### 成功标准

当用户位于目录页时：

- 不再下载整个仓库 ZIP
- 只下载当前目录及其全部子目录、文件
- ZIP 内保留当前目录名作为根目录
- 下载文件名为当前目录名加 `.zip`

### 回归要求

以下行为保持不变：

- 非 GitHub 页面时按钮不可用
- 仓库根页仍使用当前整仓下载逻辑
- 文件页逻辑不变
- Gist 逻辑不变

## 测试计划

手动验证以下场景：

1. 目录页：`/tree/main/skills/skill-creator`
2. 多层子目录页：确认递归打包正确
3. 空目录或异常目录：确认有合理错误提示
4. 仓库根页：确认仍下载整仓 ZIP
5. 文件页：确认行为不回归
6. Gist：确认行为不回归

## 自检

- 无占位符、无 TODO
- 范围已限定为目录页，不扩散到其他下载类型
- ZIP 根目录规则、下载文件名规则、错误处理规则已明确
- 当前目录不是 git 仓库，因此无法执行“提交设计文档”步骤

# GitHub 目录下载决策记录

## 决策

目录页下载改为递归调用 GitHub `contents` API，并在插件侧使用 `JSZip` 生成 ZIP。

## 原因

- GitHub 原生仓库 ZIP 只能按分支下载，不能限制为当前目录
- `contents` API 能自然表达“当前目录 + 子目录递归”需求
- 当前插件已经引入 `JSZip`，不需要新增依赖

## 放弃的方案

- 继续使用 GitHub 原生 ZIP：无法满足目录级下载
- 改用 `git trees` API：实现复杂度更高，对当前需求属于过度设计

## 回滚方式

- 回退 `popup.js` 中目录页分支，恢复统一使用 `getDownloadUrl()`
- 回退 `github-downloader.js` 中目录递归下载相关方法

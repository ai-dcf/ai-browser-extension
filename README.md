# AI Browser Extension

浏览器插件合集，收录各类实用 Chrome 扩展。

## 插件列表

| 插件 | 说明 |
|------|------|
| [github-zip-downloader](./github-zip-downloader/) | GitHub 目录/文件/Gist 下载为 ZIP，目录页递归下载并并发加速 |

## 开发约定

- 每个插件独立存放在根目录下的子文件夹中
- 使用 Chrome Extension Manifest V3
- 插件文件夹内包含完整的 `manifest.json`、图标、页面和逻辑文件
- 通用依赖（如 JSZip）放在各自插件目录内，不跨插件共享

## 安装方式

1. 打开 Chrome，访问 `chrome://extensions/`
2. 开启右上角"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择目标插件的文件夹（如 `github-zip-downloader`）

## 许可证

MIT License

# GitHub ZIP Downloader

一个Chrome浏览器插件，用于将GitHub上的目录、文件或Gist下载为ZIP压缩文件。

## 功能特性

- ✅ 自动检测 GitHub 链接
- ✅ 目录页仅下载当前目录，并递归包含全部子目录和文件
- ✅ 多线程并发下载，默认 3 路并发加速打包
- ✅ 仓库根页保持整仓 ZIP 下载
- ✅ 支持下载单个文件
- ✅ 支持下载 Gist
- ✅ 智能图标状态（GitHub 页面高亮，其他页面置灰）

## 支持的URL格式

- 仓库根目录：`https://github.com/{owner}/{repo}`
- 目录页面：`https://github.com/{owner}/{repo}/tree/{branch}/{path}`
- 文件页面：`https://github.com/{owner}/{repo}/blob/{branch}/{path}`
- Gist：`https://gist.github.com/{owner}/{gist-id}`

## 安装步骤

1. 打开Chrome浏览器
2. 访问 `chrome://extensions/`
3. 开启右上角的"开发者模式"
4. 点击"加载已解压的扩展程序"
5. 选择 `github-zip-downloader` 文件夹

## 使用方法

1. 安装插件后，在Chrome工具栏会显示插件图标
2. 访问任意GitHub页面（仓库、目录、文件或Gist）
3. 图标会自动高亮，表示当前页面可下载
4. 点击图标打开popup界面
5. 在目录页点击“下载为 ZIP”时，只会下载当前目录
6. 在仓库根页点击“下载为 ZIP”时，会继续下载整个仓库分支
7. 文件页和 Gist 维持原有下载方式

## 技术架构

- **Manifest V3**: 使用最新的Chrome扩展API
- **GitHub REST API**: 通过官方API获取文件内容
- **JSZip**: 客户端ZIP打包
- **Service Worker**: 后台服务，处理URL检测和图标状态

## 文件结构

```
github-zip-downloader/
├── manifest.json          # 扩展配置
├── background.js          # 后台服务
├── popup.html            # 弹出界面
├── popup.js              # 界面逻辑
├── popup.css             # 界面样式
├── github-downloader.js  # 核心下载逻辑
├── jszip.min.js          # ZIP打包库
└── icons/                # 图标
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

## 注意事项

- 目录页递归下载依赖 GitHub API，未登录状态有速率限制（60 次/小时）
- 仅支持公开仓库和 Gist
- 目录层级较深或文件较多时，打包时间会变长
- 目录页 ZIP 会保留当前目录名作为根目录
- 默认 3 路并发下载文件，在 `GitHubDownloader` 构造函数中可通过 `concurrency` 调整并发数；匿名 API 建议不超过 5，配置 Token 后可适当提高

## 许可证

MIT License

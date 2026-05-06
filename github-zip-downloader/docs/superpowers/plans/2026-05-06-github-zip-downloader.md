# GitHub ZIP下载器浏览器插件实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 开发一个Chrome浏览器插件，自动检测GitHub链接，支持将目录或文件下载为ZIP压缩文件

**Architecture:** 使用Chrome Extension Manifest V3，通过GitHub REST API获取文件内容，使用JSZip库打包下载

**Tech Stack:**
- Chrome Extension Manifest V3
- JavaScript (ES6+)
- JSZip (ZIP打包)
- GitHub REST API

---

## 文件结构

```
github-zip-downloader/
├── manifest.json          # 扩展配置文件
├── background.js          # 后台服务工作者
├── popup.html             # 弹出界面
├── popup.js               # 弹出界面逻辑
├── popup.css              # 弹出界面样式
├── github-downloader.js   # 核心下载逻辑
└── icons/                 # 图标目录
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

---

### Task 1: 创建图标文件

**Files:**
- Create: `github-zip-downloader/icons/icon16.png`
- Create: `github-zip-downloader/icons/icon32.png`
- Create: `github-zip-downloader/icons/icon48.png`
- Create: `github-zip-downloader/icons/icon128.png`

- [ ] **Step 1: 创建图标目录**

```bash
mkdir -p github-zip-downloader/icons
```

- [ ] **Step 2: 创建简单的base64图标**

使用简单的PNG图标（1x1像素占位，后续可替换）

- [ ] **Step 3: 验证图标文件创建成功**

---

### Task 2: 创建manifest.json配置文件

**Files:**
- Create: `github-zip-downloader/manifest.json`

- [ ] **Step 1: 编写manifest配置**

```json
{
  "manifest_version": 3,
  "name": "GitHub ZIP Downloader",
  "version": "1.0.0",
  "description": "下载GitHub目录或文件为ZIP压缩文件",
  "permissions": ["activeTab", "storage", "downloads"],
  "host_permissions": ["https://api.github.com/*", "https://github.com/*", "https://gist.github.com/*"],
  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "32": "icons/icon32.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "background": {
    "service_worker": "background.js"
  },
  "icons": {
    "16": "icons/icon16.png",
    "32": "icons/icon32.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
}
```

- [ ] **Step 2: 验证配置文件语法正确**

---

### Task 3: 创建background.js后台服务

**Files:**
- Create: `github-zip-downloader/background.js`

- [ ] **Step 1: 编写后台服务逻辑**

```javascript
const GITHUB_URL_PATTERNS = [
  /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/(blob|tree)\/([^\/]+)\/(.+)$/,
  /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)$/,
  /^https:\/\/gist\.github\.com\/([^\/]+)\/([^\/]+)$/
];

function isGitHubUrl(url) {
  return GITHUB_URL_PATTERNS.some(pattern => pattern.test(url));
}

async function updateIcon(tabId, url) {
  if (isGitHubUrl(url)) {
    chrome.action.setIcon({
      tabId: tabId,
      path: {
        "16": "icons/icon16.png",
        "32": "icons/icon32.png",
        "48": "icons/icon48.png",
        "128": "icons/icon128.png"
      }
    });
    chrome.action.enable(tabId);
  } else {
    chrome.action.disable(tabId);
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    updateIcon(tabId, changeInfo.url);
  }
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  chrome.tabs.get(activeInfo.tabId, (tab) => {
    if (tab.url) {
      updateIcon(activeInfo.tabId, tab.url);
    }
  });
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      if (tab.url) {
        updateIcon(tab.id, tab.url);
      }
    });
  });
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getCurrentUrl') {
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
      if (tabs[0]?.url) {
        sendResponse({url: tabs[0].url});
      }
    });
    return true;
  }
});
```

---

### Task 4: 创建github-downloader.js核心下载逻辑

**Files:**
- Create: `github-zip-downloader/github-downloader.js`

- [ ] **Step 1: 编写GitHub API交互和ZIP打包逻辑**

```javascript
export class GitHubDownloader {
  constructor() {
    this.baseApiUrl = 'https://api.github.com';
  }

  parseUrl(url) {
    const repoMatch = url.match(/^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/(blob|tree)\/([^\/]+)\/(.+)$/);
    const repoRootMatch = url.match(/^https:\/\/github\.com\/([^\/]+)\/([^\/]+)$/);
    const gistMatch = url.match(/^https:\/\/gist\.github\.com\/([^\/]+)\/([^\/]+)$/);

    if (repoMatch) {
      return {
        type: repoMatch[3],
        owner: repoMatch[1],
        repo: repoMatch[2],
        branch: repoMatch[4],
        path: repoMatch[5]
      };
    } else if (repoRootMatch) {
      return {
        type: 'tree',
        owner: repoRootMatch[1],
        repo: repoRootMatch[2],
        branch: 'main',
        path: ''
      };
    } else if (gistMatch) {
      return {
        type: 'gist',
        owner: gistMatch[1],
        gistId: gistMatch[2]
      };
    }
    return null;
  }

  async getContents(owner, repo, path, branch = 'main') {
    const url = `${this.baseApiUrl}/repos/${owner}/${repo}/contents/${path}?ref=${branch}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch ${path}: ${response.status}`);
    }
    return await response.json();
  }

  async getGist(gistId) {
    const url = `${this.baseApiUrl}/gists/${gistId}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch gist: ${response.status}`);
    }
    return await response.json();
  }

  async downloadFile(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to download file: ${response.status}`);
    }
    return await response.arrayBuffer();
  }

  async downloadTree(owner, repo, path, branch, onProgress) {
    const zip = new JSZip();
    const contents = await this.getContents(owner, repo, path, branch);
    
    let totalFiles = 0;
    let downloadedFiles = 0;

    const countFiles = async (items) => {
      for (const item of items) {
        if (item.type === 'file') {
          totalFiles++;
        } else if (item.type === 'dir') {
          const subContents = await this.getContents(owner, repo, item.path, branch);
          await countFiles(subContents);
        }
      }
    };

    await countFiles(contents);
    onProgress?.(0, totalFiles);

    const addToZip = async (items, basePath = '') => {
      for (const item of items) {
        if (item.type === 'file') {
          const content = await this.downloadFile(item.download_url);
          const fileName = item.path.split('/').pop();
          zip.file(fileName, content);
          downloadedFiles++;
          onProgress?.(downloadedFiles, totalFiles);
        } else if (item.type === 'dir') {
          const subContents = await this.getContents(owner, repo, item.path, branch);
          await addToZip(subContents, basePath + item.name + '/');
        }
      }
    };

    await addToZip(contents);
    return zip;
  }

  async downloadFileAsZip(owner, repo, path, branch, onProgress) {
    const zip = new JSZip();
    const content = await this.getContents(owner, repo, path, branch);
    
    if (content.type === 'file') {
      const fileContent = await this.downloadFile(content.download_url);
      const fileName = path.split('/').pop();
      zip.file(fileName, fileContent);
      onProgress?.(1, 1);
    }
    
    return zip;
  }

  async downloadGist(gistId, onProgress) {
    const zip = new JSZip();
    const gist = await this.getGist(gistId);
    
    const files = Object.values(gist.files);
    const totalFiles = files.length;
    let downloadedFiles = 0;

    for (const file of files) {
      const content = await this.downloadFile(file.raw_url);
      zip.file(file.filename, content);
      downloadedFiles++;
      onProgress?.(downloadedFiles, totalFiles);
    }

    return zip;
  }

  async download(url, onProgress) {
    const parsed = this.parseUrl(url);
    if (!parsed) {
      throw new Error('Invalid GitHub URL');
    }

    let zip;
    let fileName;

    if (parsed.type === 'gist') {
      zip = await this.downloadGist(parsed.gistId, onProgress);
      fileName = `${parsed.gistId}.zip`;
    } else if (parsed.type === 'blob') {
      zip = await this.downloadFileAsZip(parsed.owner, parsed.repo, parsed.path, parsed.branch, onProgress);
      fileName = parsed.path.split('/').pop() + '.zip';
    } else {
      zip = await this.downloadTree(parsed.owner, parsed.repo, parsed.path, parsed.branch, onProgress);
      const pathParts = parsed.path.split('/');
      fileName = (pathParts.length > 0 && parsed.path) ? pathParts.pop() : parsed.repo;
      fileName = fileName + '.zip';
    }

    const blob = await zip.generateAsync({type: 'blob'});
    return {blob, fileName};
  }
}
```

---

### Task 5: 创建popup.html界面

**Files:**
- Create: `github-zip-downloader/popup.html`

- [ ] **Step 1: 编写弹出界面HTML**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>GitHub ZIP Downloader</title>
  <link rel="stylesheet" href="popup.css">
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>GitHub ZIP Downloader</h1>
    </div>
    
    <div class="url-section">
      <input type="text" id="currentUrl" readonly placeholder="当前GitHub链接">
    </div>
    
    <div class="info-section" id="infoSection">
      <div class="info-item">
        <span class="label">类型:</span>
        <span id="itemType">-</span>
      </div>
      <div class="info-item">
        <span class="label">名称:</span>
        <span id="itemName">-</span>
      </div>
    </div>
    
    <button id="downloadBtn" disabled>
      <span id="btnText">下载为ZIP</span>
      <span id="btnLoading" class="loading">下载中...</span>
    </button>
    
    <div class="progress-section" id="progressSection" style="display: none;">
      <div class="progress-bar">
        <div class="progress-fill" id="progressFill"></div>
      </div>
      <span class="progress-text" id="progressText"></span>
    </div>
    
    <div class="error-section" id="errorSection" style="display: none;">
      <span id="errorMessage"></span>
    </div>
  </div>
  
  <script type="module" src="popup.js"></script>
</body>
</html>
```

---

### Task 6: 创建popup.css样式文件

**Files:**
- Create: `github-zip-downloader/popup.css`

- [ ] **Step 1: 编写弹出界面样式**

```css
body {
  width: 320px;
  min-height: 200px;
  margin: 0;
  padding: 16px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
  background-color: #f6f8fa;
}

.container {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.header {
  text-align: center;
  padding-bottom: 12px;
  border-bottom: 1px solid #e1e4e8;
}

.header h1 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #24292e;
}

.url-section input {
  width: 100%;
  padding: 8px 12px;
  font-size: 12px;
  border: 1px solid #d1d5da;
  border-radius: 4px;
  background-color: #fff;
  color: #586069;
  box-sizing: border-box;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-section {
  background-color: #fff;
  border: 1px solid #d1d5da;
  border-radius: 4px;
  padding: 12px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
}

.info-item:first-child {
  padding-top: 0;
}

.info-item:last-child {
  padding-bottom: 0;
}

.label {
  font-size: 12px;
  color: #586069;
}

#itemType, #itemName {
  font-size: 12px;
  color: #24292e;
  font-weight: 500;
}

button {
  width: 100%;
  padding: 10px;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background-color: #2ea44f;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
  display: flex;
  justify-content: center;
  align-items: center;
}

button:hover:not(:disabled) {
  background-color: #22863a;
}

button:disabled {
  background-color: #94d3a2;
  cursor: not-allowed;
}

.loading {
  display: none;
}

button.loading #btnText {
  display: none;
}

button.loading .loading {
  display: inline;
}

.progress-section {
  background-color: #fff;
  border: 1px solid #d1d5da;
  border-radius: 4px;
  padding: 12px;
}

.progress-bar {
  height: 8px;
  background-color: #e1e4e8;
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background-color: #2ea44f;
  width: 0%;
  transition: width 0.2s;
}

.progress-text {
  display: block;
  text-align: center;
  margin-top: 8px;
  font-size: 12px;
  color: #586069;
}

.error-section {
  background-color: #ffeef0;
  border: 1px solid #ffdce0;
  border-radius: 4px;
  padding: 12px;
  text-align: center;
}

#errorMessage {
  font-size: 12px;
  color: #cb2431;
}
```

---

### Task 7: 创建popup.js逻辑文件

**Files:**
- Create: `github-zip-downloader/popup.js`

- [ ] **Step 1: 编写弹出界面逻辑**

```javascript
import { GitHubDownloader } from './github-downloader.js';

const downloader = new GitHubDownloader();

function showError(message) {
  const errorSection = document.getElementById('errorSection');
  const errorMessage = document.getElementById('errorMessage');
  errorMessage.textContent = message;
  errorSection.style.display = 'block';
}

function hideError() {
  const errorSection = document.getElementById('errorSection');
  errorSection.style.display = 'none';
}

function showProgress(current, total) {
  const progressSection = document.getElementById('progressSection');
  const progressFill = document.getElementById('progressFill');
  const progressText = document.getElementById('progressText');
  
  progressSection.style.display = 'block';
  const percentage = total > 0 ? Math.round((current / total) * 100) : 0;
  progressFill.style.width = `${percentage}%`;
  progressText.textContent = `${current}/${total} 文件`;
}

function hideProgress() {
  const progressSection = document.getElementById('progressSection');
  progressSection.style.display = 'none';
}

function updateButtonLoading(isLoading) {
  const btn = document.getElementById('downloadBtn');
  if (isLoading) {
    btn.classList.add('loading');
    btn.disabled = true;
  } else {
    btn.classList.remove('loading');
    btn.disabled = false;
  }
}

function download(url) {
  const parsed = downloader.parseUrl(url);
  if (!parsed) {
    showError('无效的GitHub链接');
    return;
  }

  const itemType = parsed.type === 'gist' ? 'Gist' : 
                   parsed.type === 'blob' ? '文件' : '目录';
  const itemName = parsed.type === 'gist' ? parsed.gistId : 
                   parsed.type === 'blob' ? parsed.path.split('/').pop() : 
                   (parsed.path ? parsed.path.split('/').pop() : parsed.repo);

  document.getElementById('itemType').textContent = itemType;
  document.getElementById('itemName').textContent = itemName;

  hideError();
  updateButtonLoading(true);
  showProgress(0, 1);

  downloader.download(url, (current, total) => {
    showProgress(current, total);
  }).then(({blob, fileName}) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    updateButtonLoading(false);
    hideProgress();
  }).catch((error) => {
    console.error('Download failed:', error);
    showError('下载失败: ' + error.message);
    updateButtonLoading(false);
    hideProgress();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  chrome.runtime.sendMessage({action: 'getCurrentUrl'}, (response) => {
    const url = response?.url || '';
    document.getElementById('currentUrl').value = url;
    
    const downloadBtn = document.getElementById('downloadBtn');
    const parsed = downloader.parseUrl(url);
    
    if (parsed) {
      downloadBtn.disabled = false;
      
      const itemType = parsed.type === 'gist' ? 'Gist' : 
                       parsed.type === 'blob' ? '文件' : '目录';
      const itemName = parsed.type === 'gist' ? parsed.gistId : 
                       parsed.type === 'blob' ? parsed.path.split('/').pop() : 
                       (parsed.path ? parsed.path.split('/').pop() : parsed.repo);

      document.getElementById('itemType').textContent = itemType;
      document.getElementById('itemName').textContent = itemName;
    } else {
      downloadBtn.disabled = true;
      document.getElementById('itemType').textContent = '不支持';
      document.getElementById('itemName').textContent = '-';
    }
  });

  document.getElementById('downloadBtn').addEventListener('click', () => {
    const url = document.getElementById('currentUrl').value;
    download(url);
  });
});
```

---

### Task 8: 添加JSZip库

**Files:**
- Create: `github-zip-downloader/jszip.min.js`

- [ ] **Step 1: 下载并添加JSZip库**

需要引入JSZip库用于ZIP打包

---

### Task 9: 测试和验证

**Files:**
- Modify: `github-zip-downloader/github-downloader.js`

- [ ] **Step 1: 在github-downloader.js中添加JSZip的引入**

```javascript
import JSZip from './jszip.min.js';
```

- [ ] **Step 2: 测试扩展安装**

在Chrome中加载已解压的扩展，测试各个功能

- [ ] **Step 3: 测试不同类型的GitHub链接**

测试仓库根目录、目录、文件、Gist等各种链接

---

### Task 10: 完善和优化

**Files:**
- Modify: `github-zip-downloader/popup.html`
- Modify: `github-zip-downloader/popup.css`

- [ ] **Step 1: 添加下载完成提示**
- [ ] **Step 2: 优化UI细节**
- [ ] **Step 3: 添加错误处理边界情况**

---

## 依赖说明

| 依赖 | 版本 | 用途 |
|------|------|------|
| JSZip | 3.x | ZIP文件打包 |

## 部署说明

1. 在Chrome浏览器中打开 `chrome://extensions/`
2. 开启"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择 `github-zip-downloader` 目录

---

**Plan complete.**
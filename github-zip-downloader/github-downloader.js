export class GitHubDownloader {
  constructor() {
    this.baseApiUrl = 'https://api.github.com';
    this.concurrency = 3;
  }

  parseUrl(url) {
    try {
      const parsed = new URL(url);
      const pathname = parsed.pathname;
      const cleanPath = pathname.split('?')[0].split('#')[0];
      const segments = cleanPath.split('/').filter(Boolean);

      if (segments.length >= 2 && parsed.hostname === 'github.com') {
        const owner = segments[0];
        const repo = segments[1];

        if (segments.length >= 5 && (segments[2] === 'blob' || segments[2] === 'tree')) {
          const branch = segments[3];
          const path = segments.slice(4).join('/');
          return {
            type: segments[2],
            owner,
            repo,
            branch,
            path
          };
        }

        return {
          type: 'tree',
          owner,
          repo,
          branch: 'main',
          path: ''
        };
      }

      if (parsed.hostname === 'gist.github.com' && segments.length >= 2) {
        return {
          type: 'gist',
          owner: segments[0],
          gistId: segments[1]
        };
      }

      return null;
    } catch {
      return null;
    }
  }

  getDownloadUrl(parsed) {
    if (parsed.type === 'gist') {
      return `https://gist.github.com/${parsed.owner}/${parsed.gistId}/archive/master.zip`;
    }
    return `https://github.com/${parsed.owner}/${parsed.repo}/archive/refs/heads/${parsed.branch}.zip`;
  }

  isDirectoryPage(parsed) {
    return parsed?.type === 'tree' && Boolean(parsed.path);
  }

  getDirectoryName(path) {
    const segments = (path || '').split('/').filter(Boolean);
    return segments[segments.length - 1] || 'download';
  }

  buildContentsUrl(owner, repo, path, branch) {
    const encodedPath = (path || '')
      .split('/')
      .filter(Boolean)
      .map(segment => encodeURIComponent(segment))
      .join('/');
    const basePath = encodedPath ? `/contents/${encodedPath}` : '/contents';
    return `${this.baseApiUrl}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}${basePath}?ref=${encodeURIComponent(branch)}`;
  }

  async fetchJson(url, defaultErrorMessage) {
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/vnd.github+json'
      }
    });

    if (!response.ok) {
      throw new Error(this.getApiErrorMessage(response, defaultErrorMessage));
    }

    return response.json();
  }

  getApiErrorMessage(response, defaultErrorMessage) {
    if (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0') {
      return 'GitHub API 请求已达到未登录速率限制，请稍后再试';
    }

    if (response.status === 404) {
      return '当前目录不存在，或仓库内容暂时无法访问';
    }

    if (response.status === 401) {
      return '当前仓库需要授权访问，插件暂不支持登录态下载';
    }

    return `${defaultErrorMessage}（HTTP ${response.status}）`;
  }

  async getContents(owner, repo, path, branch) {
    const url = this.buildContentsUrl(owner, repo, path, branch);
    return this.fetchJson(url, '获取 GitHub 目录内容失败');
  }

  async downloadBinary(url) {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`下载文件失败（HTTP ${response.status}）`);
    }

    return response.arrayBuffer();
  }

  createZip() {
    const JSZipConstructor = globalThis.JSZip;

    if (!JSZipConstructor) {
      throw new Error('JSZip 未加载，无法创建压缩包');
    }

    return new JSZipConstructor();
  }

  async collectDirectoryFiles(owner, repo, path, branch, zipBasePath) {
    const contents = await this.getContents(owner, repo, path, branch);
    const items = Array.isArray(contents) ? contents : [contents];
    const files = [];

    for (const item of items) {
      if (item.type === 'file') {
        if (!item.download_url) {
          throw new Error(`文件 ${item.path} 缺少下载地址`);
        }

        files.push({
          repoPath: item.path,
          zipPath: `${zipBasePath}${item.name}`,
          downloadUrl: item.download_url
        });
        continue;
      }

      if (item.type === 'dir') {
        const nestedFiles = await this.collectDirectoryFiles(
          owner,
          repo,
          item.path,
          branch,
          `${zipBasePath}${item.name}/`
        );
        files.push(...nestedFiles);
      }
    }

    return files;
  }

  async runWithConcurrency(tasks, concurrency, onTaskComplete) {
    let nextIndex = 0;
    let completedCount = 0;

    const worker = async () => {
      while (nextIndex < tasks.length) {
        const index = nextIndex;
        nextIndex += 1;
        const result = await tasks[index]();
        completedCount += 1;
        onTaskComplete?.(completedCount, result);
      }
    };

    const workerCount = Math.min(concurrency, tasks.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
  }

  async downloadDirectoryAsZip(parsed, onProgress) {
    if (!this.isDirectoryPage(parsed)) {
      throw new Error('当前页面不是可递归下载的目录页');
    }

    const rootDirectoryName = this.getDirectoryName(parsed.path);
    onProgress?.({ phase: 'scanning', current: 0, total: 0, message: '正在扫描目录结构...' });

    const files = await this.collectDirectoryFiles(
      parsed.owner,
      parsed.repo,
      parsed.path,
      parsed.branch,
      `${rootDirectoryName}/`
    );

    if (files.length === 0) {
      throw new Error('当前目录下没有可下载的文件');
    }

    const zip = this.createZip();
    const total = files.length;

    onProgress?.({
      phase: 'downloading',
      current: 0,
      total,
      message: `准备并发下载 ${total} 个文件...`
    });

    const downloadTasks = files.map((file) => async () => {
      const data = await this.downloadBinary(file.downloadUrl);
      return { zipPath: file.zipPath, data, repoPath: file.repoPath };
    });

    await this.runWithConcurrency(downloadTasks, this.concurrency, (completed, result) => {
      zip.file(result.zipPath, result.data);
      onProgress?.({
        phase: 'downloading',
        current: completed,
        total,
        message: `正在打包 ${completed}/${total}: ${result.repoPath}`
      });
    });

    onProgress?.({
      phase: 'zipping',
      current: total,
      total,
      message: '正在生成 ZIP 文件...'
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    return {
      blob,
      fileName: `${rootDirectoryName}.zip`
    };
  }
}

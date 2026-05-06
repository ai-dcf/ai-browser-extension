import { GitHubDownloader } from './github-downloader.js';

const downloader = new GitHubDownloader();
let currentParsed = null;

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

function setStatus(message) {
  document.getElementById('statusText').textContent = message;
}

function showInactiveView() {
  document.getElementById('inactiveNotice').style.display = 'block';
  document.getElementById('activeContent').style.display = 'none';
}

function showActiveView() {
  document.getElementById('inactiveNotice').style.display = 'none';
  document.getElementById('activeContent').style.display = 'block';
}

function updateButtonState(isLoading) {
  const downloadBtn = document.getElementById('downloadBtn');
  const buttonText = document.getElementById('btnText');

  downloadBtn.disabled = isLoading || !currentParsed;
  buttonText.textContent = isLoading ? '下载中...' : '下载为 ZIP';
}

function triggerBlobDownload(blob, fileName) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}

function getReadyMessage(parsed) {
  if (downloader.isDirectoryPage(parsed)) {
    return `将递归下载当前目录：${downloader.getDirectoryName(parsed.path)}`;
  }

  if (parsed?.type === 'blob') {
    return '当前是文件页，将保持现有下载方式';
  }

  if (parsed?.type === 'gist') {
    return '当前是 Gist，将保持现有下载方式';
  }

  if (parsed?.type === 'tree') {
    return '当前是仓库根页，将保持整仓下载方式';
  }

  return '当前页面可下载';
}

function setCurrentTarget(url) {
  currentParsed = downloader.parseUrl(url);
  updateButtonState(false);

  if (currentParsed) {
    setStatus(getReadyMessage(currentParsed));
    hideError();
    return;
  }

  setStatus('当前 GitHub 页面暂不支持下载');
}

async function handleDownload() {
  if (!currentParsed) {
    showError('当前页面不是可下载的 GitHub 地址');
    return;
  }

  hideError();
  updateButtonState(true);

  try {
    if (downloader.isDirectoryPage(currentParsed)) {
      const result = await downloader.downloadDirectoryAsZip(currentParsed, (progress) => {
        setStatus(progress.message);
      });

      triggerBlobDownload(result.blob, result.fileName);
      setStatus(`下载已开始：${result.fileName}`);
      window.close();
      return;
    }

    const downloadUrl = downloader.getDownloadUrl(currentParsed);
    chrome.downloads.download({ url: downloadUrl });
    setStatus('下载已开始');
    window.close();
  } catch (error) {
    console.error('Download failed:', error);
    showError(error.message || '下载失败，请稍后重试');
    setStatus(getReadyMessage(currentParsed));
    updateButtonState(false);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  chrome.runtime.sendMessage({ action: 'getCurrentUrl' }, (response) => {
    const url = response?.url || '';
    const isGitHub = response?.isGitHub ?? false;

    if (!isGitHub) {
      showInactiveView();
      return;
    }

    showActiveView();
    setCurrentTarget(url);
  });

  document.getElementById('downloadBtn').addEventListener('click', handleDownload);
});

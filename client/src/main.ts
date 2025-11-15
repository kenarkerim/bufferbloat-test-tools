import './style.css';

const API_BASE_URL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000';

type TestStep = 'idle' | 'download' | 'upload' | 'done';

interface TestState {
  step: TestStep;
  idleLatencies: number[];
  downloadLatencies: number[];
  uploadLatencies: number[];
  idleAverage: number | null;
  downloadAverage: number | null;
  uploadAverage: number | null;
  downloadIncrease: number | null;
  uploadIncrease: number | null;
  maxIncrease: number | null;
  grade: string | null;
  downloadSpeed: number | null;
  uploadSpeed: number | null;
}

let state: TestState = {
  step: 'done',
  idleLatencies: [],
  downloadLatencies: [],
  uploadLatencies: [],
  idleAverage: null,
  downloadAverage: null,
  uploadAverage: null,
  downloadIncrease: null,
  uploadIncrease: null,
  maxIncrease: null,
  grade: null,
  downloadSpeed: null,
  uploadSpeed: null,
};

let startButton: HTMLButtonElement;
let statusDiv: HTMLDivElement;
let resultsDiv: HTMLDivElement;

async function measureLatency(): Promise<number> {
  const startTime = performance.now();
  
  try {
    const response = await fetch(`${API_BASE_URL}/latency`);
    const endTime = performance.now();
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const rtt = endTime - startTime;
    return rtt;
  } catch (error) {
    console.error('Latency ölçümü hatası:', error);
    return -1;
  }
}

async function startDownload(size: number = 5_000_000): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/download?size=${size}`);
    if (!response.ok) {
      throw new Error(`Download failed: ${response.status}`);
    }
    await response.arrayBuffer();
  } catch (error) {
    console.error('Download hatası:', error);
  }
}

async function startUpload(size: number = 5_000_000): Promise<void> {
  try {
    const dummyData = new Uint8Array(size);
    const response = await fetch(`${API_BASE_URL}/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
      },
      body: dummyData,
    });
    if (!response.ok) {
      throw new Error(`Upload failed: ${response.status}`);
    }
  } catch (error) {
    console.error('Upload hatası:', error);
  }
}

async function measureIdleLatency(onUpdate?: (latencies: number[]) => void): Promise<number[]> {
  const latencies: number[] = [];
  const duration = 5000;
  const interval = 100;
  const startTime = Date.now();
  
  updateStatus('Idle ölçülüyor...');
  
  while (Date.now() - startTime < duration) {
    const latency = await measureLatency();
    if (latency > 0) {
      latencies.push(latency);
      if (onUpdate) {
        onUpdate([...latencies]);
      }
    }
    await sleep(interval);
  }
  
  return latencies;
}

async function measureLatencyUnderDownload(onUpdate?: (latencies: number[]) => void): Promise<number[]> {
  const latencies: number[] = [];
  const duration = 15000;
  const interval = 100;
  
  updateStatus('Download yükü oluşturuluyor...');
  
  const downloadPromises: Promise<void>[] = [];
  const maxConcurrentDownloads = 4;
  let totalDownloadedBytes = 0;
  const speedTestStartTime = performance.now();
  
  const downloadInterval = setInterval(async () => {
    if (downloadPromises.length < maxConcurrentDownloads) {
      const promise = startDownload(5_000_000).then(() => {
        totalDownloadedBytes += 5_000_000;
        const index = downloadPromises.indexOf(promise);
        if (index > -1) {
          downloadPromises.splice(index, 1);
        }
      });
      downloadPromises.push(promise);
    }
  }, 100);
  
  const latencyInterval = setInterval(async () => {
    const latency = await measureLatency();
    if (latency > 0) {
      latencies.push(latency);
      if (onUpdate) {
        onUpdate([...latencies]);
      }
    }
    
    const elapsed = (performance.now() - speedTestStartTime) / 1000;
    if (elapsed > 0) {
      const speedMbps = (totalDownloadedBytes * 8) / (elapsed * 1_000_000);
      state.downloadSpeed = speedMbps;
      updateSpeedDisplay();
    }
  }, interval);
  
  await sleep(duration);
  
  clearInterval(downloadInterval);
  clearInterval(latencyInterval);
  
  await Promise.all(downloadPromises);
  
  const totalTime = (performance.now() - speedTestStartTime) / 1000;
  if (totalTime > 0) {
    state.downloadSpeed = (totalDownloadedBytes * 8) / (totalTime * 1_000_000);
    updateSpeedDisplay();
  }
  
  return latencies;
}

async function measureLatencyUnderUpload(onUpdate?: (latencies: number[]) => void): Promise<number[]> {
  const latencies: number[] = [];
  const duration = 15000;
  const interval = 100;
  
  updateStatus('Upload yükü oluşturuluyor...');
  
  const uploadPromises: Promise<void>[] = [];
  const maxConcurrentUploads = 4;
  let totalUploadedBytes = 0;
  const speedTestStartTime = performance.now();
  
  const uploadInterval = setInterval(async () => {
    if (uploadPromises.length < maxConcurrentUploads) {
      const promise = startUpload(5_000_000).then(() => {
        totalUploadedBytes += 5_000_000;
        const index = uploadPromises.indexOf(promise);
        if (index > -1) {
          uploadPromises.splice(index, 1);
        }
      });
      uploadPromises.push(promise);
    }
  }, 100);
  
  const latencyInterval = setInterval(async () => {
    const latency = await measureLatency();
    if (latency > 0) {
      latencies.push(latency);
      if (onUpdate) {
        onUpdate([...latencies]);
      }
    }
    
    const elapsed = (performance.now() - speedTestStartTime) / 1000;
    if (elapsed > 0) {
      const speedMbps = (totalUploadedBytes * 8) / (elapsed * 1_000_000);
      state.uploadSpeed = speedMbps;
      updateSpeedDisplay();
    }
  }, interval);
  
  await sleep(duration);
  
  clearInterval(uploadInterval);
  clearInterval(latencyInterval);
  
  await Promise.all(uploadPromises);
  
  const totalTime = (performance.now() - speedTestStartTime) / 1000;
  if (totalTime > 0) {
    state.uploadSpeed = (totalUploadedBytes * 8) / (totalTime * 1_000_000);
    updateSpeedDisplay();
  }
  
  return latencies;
}

function calculateAverage(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, val) => acc + val, 0);
  return sum / values.length;
}

function calculateIncrease(idleAvg: number, loadAvg: number): number {
  return loadAvg - idleAvg;
}

function calculateGrade(maxIncreaseMs: number): string {
  if (maxIncreaseMs < 5) {
    return 'A+';
  } else if (maxIncreaseMs < 30) {
    return 'A';
  } else if (maxIncreaseMs < 60) {
    return 'B';
  } else if (maxIncreaseMs < 200) {
    return 'C';
  } else if (maxIncreaseMs < 400) {
    return 'D';
  } else {
    return 'F';
  }
}

function getGradeColor(grade: string): string {
  switch (grade) {
    case 'A+':
      return '#10b981';
    case 'A':
      return '#3b82f6';
    case 'B':
      return '#8b5cf6';
    case 'C':
      return '#f59e0b';
    case 'D':
      return '#ef4444';
    case 'F':
      return '#dc2626';
    default:
      return '#666';
  }
}

async function runTest(): Promise<void> {
  state = {
    step: 'idle',
    idleLatencies: [],
    downloadLatencies: [],
    uploadLatencies: [],
    idleAverage: null,
    downloadAverage: null,
    uploadAverage: null,
    downloadIncrease: null,
    uploadIncrease: null,
    maxIncrease: null,
    grade: null,
    downloadSpeed: null,
    uploadSpeed: null,
  };
  
  startButton.disabled = true;
  
  initializeResultsPage();
  updateSpeedDisplay();
  
  try {
    state.step = 'idle';
    state.idleLatencies = await measureIdleLatency((latencies) => {
      state.idleLatencies = latencies;
      state.idleAverage = calculateAverage(latencies);
      updateLatencyDisplay();
    });
    state.idleAverage = calculateAverage(state.idleLatencies);
    updateLatencyDisplay();
    
    state.step = 'download';
    state.downloadLatencies = await measureLatencyUnderDownload((latencies) => {
      state.downloadLatencies = latencies;
      state.downloadAverage = calculateAverage(latencies);
      if (state.idleAverage !== null) {
        state.downloadIncrease = calculateIncrease(state.idleAverage, state.downloadAverage);
      }
      updateLatencyDisplay();
    });
    state.downloadAverage = calculateAverage(state.downloadLatencies);
    state.downloadIncrease = calculateIncrease(
      state.idleAverage!,
      state.downloadAverage
    );
    updateLatencyDisplay();
    
    state.step = 'upload';
    state.uploadLatencies = await measureLatencyUnderUpload((latencies) => {
      state.uploadLatencies = latencies;
      state.uploadAverage = calculateAverage(latencies);
      if (state.idleAverage !== null) {
        state.uploadIncrease = calculateIncrease(state.idleAverage, state.uploadAverage);
      }
      updateLatencyDisplay();
    });
    state.uploadAverage = calculateAverage(state.uploadLatencies);
    state.uploadIncrease = calculateIncrease(
      state.idleAverage!,
      state.uploadAverage
    );
    updateLatencyDisplay();
    
    state.step = 'done';
    state.maxIncrease = Math.max(
      state.downloadIncrease!,
      state.uploadIncrease!
    );
    state.grade = calculateGrade(state.maxIncrease);
    
    updateStatus('Sonuç hesaplanıyor...');
    await sleep(500);
    
    displayFinalResults();
  } catch (error) {
    console.error('Test hatası:', error);
    updateStatus('Test sırasında bir hata oluştu.');
  } finally {
    startButton.disabled = false;
    updateStatus('');
  }
}

function initializeResultsPage(): void {
  resultsDiv.innerHTML = `
    <div class="results-page">
      <h1 class="results-title">Your Results</h1>
      
      <div class="cards-grid-top">
        <div class="card card-grade" style="background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);">
          <div class="card-title">BUFFERBLOAT GRADE</div>
          <div class="grade-large" style="color: white;">-</div>
          <div class="card-description" style="color: rgba(255,255,255,0.9);">Test devam ediyor...</div>
          <a href="#" class="card-link" style="color: rgba(255,255,255,0.8);">Read about how to fix bufferbloat issues.</a>
        </div>
        
        <div class="card card-latency" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%);">
          <div class="card-title">LATENCY</div>
          <div class="latency-grid">
            <div class="latency-col">
              <div class="latency-label">Unloaded:</div>
              <div class="latency-value" id="unloaded-latency">-</div>
            </div>
            <div class="latency-col">
              <div class="latency-label">Download Active:</div>
              <div class="latency-value" id="download-increase">-</div>
            </div>
            <div class="latency-col">
              <div class="latency-label">Upload Active:</div>
              <div class="latency-value" id="upload-increase">-</div>
            </div>
          </div>
        </div>
        
        <div class="card card-speed" style="background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);">
          <div class="card-title">SPEED</div>
          <div class="speed-grid">
            <div class="speed-item">
              <div class="speed-label">↓ Download</div>
              <div class="speed-value" id="download-speed">-</div>
            </div>
            <div class="speed-item">
              <div class="speed-label">↑ Upload</div>
              <div class="speed-value" id="upload-speed">-</div>
            </div>
          </div>
        </div>
      </div>
      
      <div class="cards-grid-bottom">
        <div class="card card-connection" style="background: linear-gradient(135deg, #06b6d4 0%, #0891b2 100%);">
          <div class="card-title">YOUR CONNECTION</div>
          <div class="connection-table">
            <div class="connection-header">
              <span></span>
              <span>Under Ideal Conditions</span>
              <span>Currently, Due To Bufferbloat</span>
            </div>
            <div class="connection-row">
              <span>Web Browsing</span>
              <span class="checkmark">✓</span>
              <span class="checkmark">✓</span>
            </div>
            <div class="connection-row">
              <span>Audio Calls</span>
              <span class="checkmark">✓</span>
              <span class="checkmark">✓</span>
            </div>
            <div class="connection-row">
              <span>4K Video Streaming</span>
              <span class="checkmark">✓</span>
              <span class="checkmark">✓</span>
            </div>
            <div class="connection-row">
              <span>Video Conferencing</span>
              <span class="checkmark">✓</span>
              <span class="checkmark">✓</span>
            </div>
            <div class="connection-row">
              <span>Low Latency Gaming</span>
              <span class="checkmark">✓</span>
              <span class="checkmark">✓</span>
            </div>
          </div>
          <a href="#" class="card-link" style="color: rgba(255,255,255,0.8);">Read More</a>
        </div>
      </div>
      
      <div class="latency-details">
        <h2 class="details-title">Detailed Latency Statistics</h2>
        
        <div id="latency-box-unloaded"></div>
        <div id="latency-box-download"></div>
        <div id="latency-box-upload"></div>
      </div>
      
      <div class="results-footer" style="display: none;">
        <div class="share-section">
          <div class="share-label">Share Your Results:</div>
          <div class="share-url">${window.location.href}</div>
          <div class="share-buttons">
            <button class="btn-copy" onclick="navigator.clipboard.writeText('${window.location.href}')">Copy</button>
            <button class="btn-download" onclick="window.print()">📥</button>
          </div>
        </div>
        <button class="btn-test-again" onclick="location.reload()">Test Again</button>
      </div>
    </div>
  `;
}

function updateLatencyDisplay(): void {
  const unloadedEl = document.getElementById('unloaded-latency');
  const downloadIncreaseEl = document.getElementById('download-increase');
  const uploadIncreaseEl = document.getElementById('upload-increase');
  
  if (unloadedEl && state.idleAverage !== null) {
    unloadedEl.textContent = `${state.idleAverage.toFixed(0)} ms`;
  }
  
  if (downloadIncreaseEl && state.downloadIncrease !== null) {
    downloadIncreaseEl.textContent = `+${state.downloadIncrease.toFixed(0)} ms`;
  }
  
  if (uploadIncreaseEl && state.uploadIncrease !== null) {
    uploadIncreaseEl.textContent = `+${state.uploadIncrease.toFixed(0)} ms`;
  }
  
  updateBoxPlot('unloaded', state.idleLatencies, state.idleAverage);
  updateBoxPlot('download', state.downloadLatencies, state.downloadAverage);
  updateBoxPlot('upload', state.uploadLatencies, state.uploadAverage);
}

function updateSpeedDisplay(): void {
  const downloadSpeedEl = document.getElementById('download-speed');
  const uploadSpeedEl = document.getElementById('upload-speed');
  
  if (downloadSpeedEl) {
    if (state.downloadSpeed !== null) {
      downloadSpeedEl.textContent = `${state.downloadSpeed.toFixed(1)} Mbps`;
    } else {
      downloadSpeedEl.textContent = '-';
    }
  }
  
  if (uploadSpeedEl) {
    if (state.uploadSpeed !== null) {
      uploadSpeedEl.textContent = `${state.uploadSpeed.toFixed(1)} Mbps`;
    } else {
      uploadSpeedEl.textContent = '-';
    }
  }
}

function updateBoxPlot(type: 'unloaded' | 'download' | 'upload', latencies: number[], average: number | null): void {
  const containerId = `latency-box-${type}`;
  const container = document.getElementById(containerId);
  if (!container) return;
  
  if (latencies.length === 0 || average === null) {
    container.innerHTML = '';
    return;
  }
  
  const title = type === 'unloaded' ? 'Unloaded' : 
                type === 'download' ? '↓ Active (Download)' : 
                '↑ Active (Upload)';
  
  container.innerHTML = generateLatencyBoxPlot(title, latencies, average);
}

function displayFinalResults(): void {
  if (
    state.idleAverage === null ||
    state.downloadAverage === null ||
    state.uploadAverage === null ||
    state.downloadIncrease === null ||
    state.uploadIncrease === null ||
    state.maxIncrease === null ||
    state.grade === null
  ) {
    return;
  }
  
  const gradeDescription = getGradeDescription(state.grade, state.maxIncrease);
  
  const canDoGaming = state.maxIncrease < 60;
  
  const gradeCard = document.querySelector('.card-grade');
  if (gradeCard) {
    const gradeLarge = gradeCard.querySelector('.grade-large');
    const gradeDesc = gradeCard.querySelector('.card-description');
    if (gradeLarge) gradeLarge.textContent = state.grade;
    if (gradeDesc) gradeDesc.textContent = gradeDescription;
  }
  
  const connectionRows = document.querySelectorAll('.connection-row');
  if (connectionRows.length > 0) {
    const gamingRow = connectionRows[connectionRows.length - 1];
    const checkmarks = gamingRow.querySelectorAll('.checkmark');
    checkmarks.forEach((el, idx) => {
      if (idx > 0) {
        if (canDoGaming) {
          el.textContent = '✓';
          el.className = 'checkmark';
        } else {
          el.textContent = '⚠';
          el.className = 'warning';
        }
      }
    });
  }
  
  const footer = document.querySelector('.results-footer');
  if (footer) {
    (footer as HTMLElement).style.display = 'flex';
  }
  
  updateBoxPlot('unloaded', state.idleLatencies, state.idleAverage);
  updateBoxPlot('download', state.downloadLatencies, state.downloadAverage);
  updateBoxPlot('upload', state.uploadLatencies, state.uploadAverage);
  
  updateLatencyDisplay();
}

function getGradeDescription(grade: string, _increase: number): string {
  switch (grade) {
    case 'A+':
      return 'Your latency increased slightly under load.';
    case 'A':
      return 'Your latency increased slightly under load.';
    case 'B':
      return 'Your latency increased moderately under load.';
    case 'C':
      return 'Your latency increased significantly under load.';
    case 'D':
      return 'Your latency increased substantially under load.';
    case 'F':
      return 'Your latency increased dramatically under load.';
    default:
      return '';
  }
}

function generateLatencyBoxPlot(title: string, latencies: number[], average: number): string {
  if (latencies.length === 0) return '';
  
  const sorted = [...latencies].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const median = sorted[Math.floor(sorted.length / 2)];
  const q25 = sorted[Math.floor(sorted.length * 0.25)];
  const q75 = sorted[Math.floor(sorted.length * 0.75)];
  const q95 = sorted[Math.floor(sorted.length * 0.95)];
  
  const mean = average;
  const variance = latencies.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / latencies.length;
  const jitter = Math.sqrt(variance);
  
  const range = max - min;
  const padding = Math.max(range * 0.1, 5);
  const plotMin = Math.max(0, min - padding);
  const plotMax = max + padding;
  const plotRange = plotMax - plotMin;
  
  const scale = (value: number) => ((value - plotMin) / plotRange) * 100;
  
  const minPercent = scale(min);
  const q25Percent = scale(q25);
  const medianPercent = scale(median);
  const q75Percent = scale(q75);
  const maxPercent = scale(max);
  const boxLeft = q25Percent;
  const boxWidth = q75Percent - q25Percent;
  const medianLeft = medianPercent;
  
  const dots = latencies.map(lat => {
    const dotPercent = scale(lat);
    return `<div class="latency-dot" style="left: ${dotPercent}%;"></div>`;
  }).join('');
  
  return `
    <div class="latency-box">
      <h3 class="box-title">${title}</h3>
      <div class="box-plot-container">
        <div class="box-plot">
          <div class="box-plot-line">
            <div class="box-plot-whisker-left" style="left: ${minPercent}%;"></div>
            <div class="box-plot-box" style="left: ${boxLeft}%; width: ${boxWidth}%;"></div>
            <div class="box-plot-median" style="left: ${medianLeft}%;"></div>
            <div class="box-plot-whisker-right" style="left: ${maxPercent}%;"></div>
            ${dots}
          </div>
        </div>
      </div>
      <div class="box-stats">
        <div class="stat-item"><strong>Min:</strong> ${min.toFixed(1)} ms</div>
        <div class="stat-item"><strong>Median:</strong> ${median.toFixed(1)} ms</div>
        <div class="stat-item"><strong>Max:</strong> ${max.toFixed(1)} ms</div>
        <div class="stat-item"><strong>Mean:</strong> ${mean.toFixed(1)} ms</div>
        <div class="stat-item"><strong>25th %ile:</strong> ${q25.toFixed(1)} ms</div>
        <div class="stat-item"><strong>75th %ile:</strong> ${q75.toFixed(1)} ms</div>
        <div class="stat-item"><strong>95th %ile:</strong> ${q95.toFixed(1)} ms</div>
        <div class="stat-item"><strong>Jitter:</strong> ${jitter.toFixed(1)} ms</div>
      </div>
    </div>
  `;
}

function updateStatus(message: string): void {
  statusDiv.textContent = message;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function initApp(): void {
  const app = document.getElementById('app');
  if (!app) {
    console.error('App element bulunamadı!');
    return;
  }
  
  app.innerHTML = `
    <div class="container">
      <h1>Bufferbloat Testi</h1>
      <p class="description">
        Bu test, internet bağlantınızın yük altındayken gecikme (latency) 
        performansını ölçer. Test download ve upload yükleri altında ölçüm yapar 
        ve DSLReports grading sistemine göre bir not verir. Test yaklaşık 35 saniye sürer.
      </p>
      
      <button id="start-btn" class="start-button">Testi Başlat</button>
      
      <div id="status" class="status"></div>
      <div id="results" class="results"></div>
    </div>
  `;
  
  startButton = document.getElementById('start-btn') as HTMLButtonElement;
  statusDiv = document.getElementById('status') as HTMLDivElement;
  resultsDiv = document.getElementById('results') as HTMLDivElement;
  
  startButton.addEventListener('click', runTest);
}

document.addEventListener('DOMContentLoaded', initApp);

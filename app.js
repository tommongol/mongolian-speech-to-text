// ── SELECTORS & DOM ELEMENTS ─────────────────────────────────────────────────
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const copyBtn = document.getElementById('copyBtn');
const saveBtn = document.getElementById('saveBtn');
const clearBtn = document.getElementById('clearBtn');
const output = document.getElementById('output');

const wordCountEl = document.getElementById('wordCount');
const charCountEl = document.getElementById('charCount');
const tokenCountEl = document.getElementById('tokenCount');

const usageText = document.getElementById('usageText');
const usageBar = document.getElementById('usageBar');
const usagePercent = document.getElementById('usagePercent');
const usageRemain = document.getElementById('usageRemain');
const resetUsageBtn = document.getElementById('resetUsageBtn');

const statusBar = document.getElementById('statusBar');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const micHint = document.getElementById('micHint');
const browserWarning = document.getElementById('browserWarning');

// History Drawer
const historyBtn = document.getElementById('historyBtn');
const closeHistoryBtn = document.getElementById('closeHistoryBtn');
const historyDrawer = document.getElementById('historyDrawer');
const historyOverlay = document.getElementById('historyOverlay');
const historyList = document.getElementById('historyList');

// Help Modal
const helpBtn = document.getElementById('helpBtn');
const closeModalBtn = document.getElementById('closeModalBtn');
const closeModalBtn2 = document.getElementById('closeModalBtn2');
const instructionModal = document.getElementById('instructionModal');

// AI Section
const fixGrammarBtn = document.getElementById('fixGrammarBtn');
const summarizeBtn = document.getElementById('summarizeBtn');
const translateEnBtn = document.getElementById('translateEnBtn');
const translateJpBtn = document.getElementById('translateJpBtn');
const translateZhBtn = document.getElementById('translateZhBtn');
const aiOutputContainer = document.getElementById('aiOutputContainer');
const aiOutput = document.getElementById('aiOutput');
const copyAiBtn = document.getElementById('copyAiBtn');
const aiLoading = document.getElementById('aiLoading');
const aiLoadingText = document.getElementById('aiLoadingText');

const aiWordCountEl = document.getElementById('aiWordCount');
const aiCharCountEl = document.getElementById('aiCharCount');
const aiTokenCountEl = document.getElementById('aiTokenCount');

// Toast
const saveToast = document.getElementById('saveToast');
const toastText = document.getElementById('toastText');
const toastIcon = document.getElementById('toastIcon');

// ── APP VARIABLES & SETUP ───────────────────────────────────────────────────
let recognition = null;
let recognizing = false;
let finalTranscript = '';
const DAILY_LIMIT = 1000000;

// ── INITIALIZATION ───────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
    // 1. Browser compatibility check
    const isChrome = /Chrome/.test(navigator.userAgent) && /Google Inc/.test(navigator.vendor);
    if (!isChrome) {
        browserWarning.classList.remove('hidden');
    }

    // 2. Initialize Web Speech API
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        updateStatus('error', 'Уучлаарай, таны хөтөч Яриа таних системийг дэмжихгүй байна. Chrome ашиглана уу.');
        startBtn.disabled = true;
    } else {
        recognition = new SpeechRecognition();
        recognition.lang = 'mn-MN';
        recognition.continuous = true;
        recognition.interimResults = true;

        setupSpeechListeners();
    }

    // 3. Initialize Daily Token Tracker
    updateTokenUsageUI();

    // 4. Register Event Listeners
    registerEventListeners();
});

// ── SPEECH RECOGNITION LISTENERS ──────────────────────────────────────────────
function setupSpeechListeners() {
    recognition.onstart = () => {
        recognizing = true;
        updateStatus('recording', 'Бичиж байна... Ярина уу');
        toggleRecordingButtons(true);
    };

    recognition.onresult = (event) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
            const transcriptChunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalTranscript += transcriptChunk + ' ';
            } else {
                interimTranscript += transcriptChunk;
            }
        }
        
        output.value = finalTranscript + interimTranscript;
        output.scrollTop = output.scrollHeight;
        updateTextStats();
    };

    recognition.onerror = (event) => {
        console.error('Speech Recognition Error:', event.error);
        if (event.error === 'not-allowed') {
            updateStatus('error', 'Микрофоны зөвшөөрөл олгогдоогүй байна.');
        } else if (event.error === 'no-speech') {
            // Silence warning, but keep listening since continuous is true
        } else {
            updateStatus('error', 'Алдаа гарлаа: ' + event.error);
        }
    };

    recognition.onend = () => {
        // If it stopped but we are still in recording mode (due to browser silence timeouts), restart it!
        if (recognizing) {
            try {
                recognition.start();
            } catch (e) {
                console.error('Failed to restart speech recognition:', e);
            }
        } else {
            updateStatus('ready');
            toggleRecordingButtons(false);
        }
    };
}

// ── EVENT REGISTRATION ────────────────────────────────────────────────────────
function registerEventListeners() {
    // Recording controls
    startBtn.addEventListener('click', startRecording);
    stopBtn.addEventListener('click', stopRecording);
    clearBtn.addEventListener('click', clearText);
    copyBtn.addEventListener('click', () => copyToClipboard(output.value, 'Бичвэрийг санах ойд хууллаа!'));
    saveBtn.addEventListener('click', saveToHistory);

    // Text area listener
    output.addEventListener('input', updateTextStats);

    // History Drawer
    historyBtn.addEventListener('click', openHistoryDrawer);
    closeHistoryBtn.addEventListener('click', closeHistoryDrawer);
    historyOverlay.addEventListener('click', closeHistoryDrawer);

    // Modal
    helpBtn.addEventListener('click', () => toggleModal(true));
    closeModalBtn.addEventListener('click', () => toggleModal(false));
    closeModalBtn2.addEventListener('click', () => toggleModal(false));
    instructionModal.addEventListener('click', (e) => {
        if (e.target === instructionModal) toggleModal(false);
    });

    // Reset usage counter
    resetUsageBtn.addEventListener('click', resetTokenUsage);

    // AI Actions
    fixGrammarBtn.addEventListener('click', () => processWithAI('fix'));
    summarizeBtn.addEventListener('click', () => processWithAI('summarize'));
    translateEnBtn.addEventListener('click', () => processWithAI('translate-en'));
    translateJpBtn.addEventListener('click', () => processWithAI('translate-jp'));
    translateZhBtn.addEventListener('click', () => processWithAI('translate-zh'));

    // Copy AI response
    copyAiBtn.addEventListener('click', () => copyToClipboard(aiOutput.value, 'AI-ын хариуг хууллаа!'));
}

// ── BUTTON ACTIONS ────────────────────────────────────────────────────────────
function startRecording() {
    if (!recognition) return;
    // Keep existing text and continue appending to it
    finalTranscript = output.value ? output.value.trim() + ' ' : '';
    try {
        recognition.start();
    } catch (e) {
        console.error('Error starting speech recognition:', e);
    }
}

function stopRecording() {
    if (!recognition) return;
    recognizing = false;
    recognition.stop();
    updateStatus('ready');
}

function clearText() {
    if (confirm('Агуулгыг арилгах уу?')) {
        output.value = '';
        finalTranscript = '';
        updateTextStats();
        updateStatus('ready');
    }
}

function toggleRecordingButtons(isRecording) {
    startBtn.disabled = isRecording;
    stopBtn.disabled = !isRecording;
}

// ── UTILITIES & TEXT STATS ────────────────────────────────────────────────────
function countWords(str) {
    if (!str || !str.trim()) return 0;
    return str.trim().split(/\s+/).filter(w => w).length;
}

function estimateTokens(str) {
    if (!str || !str.trim()) return 0;
    // Rough estimate matching mongol.guru logic: length / 3.5
    return Math.ceil(str.length / 3.5);
}

function updateTextStats() {
    const text = output.value;
    wordCountEl.textContent = countWords(text).toLocaleString();
    charCountEl.textContent = text.length.toLocaleString();
    tokenCountEl.textContent = estimateTokens(text).toLocaleString();
}

function updateAiStats() {
    const text = aiOutput.value;
    aiWordCountEl.textContent = countWords(text).toLocaleString();
    aiCharCountEl.textContent = text.length.toLocaleString();
    aiTokenCountEl.textContent = estimateTokens(text).toLocaleString();
}

// ── STATUS BAR ────────────────────────────────────────────────────────────────
function updateStatus(state, msg = '') {
    // Remove all state classes
    statusBar.className = 'status-bar';

    if (state === 'ready') {
        statusBar.classList.add('state-ready');
        statusText.textContent = msg || 'Бэлэн';
        micHint.classList.remove('hidden');
    } else if (state === 'recording') {
        statusBar.classList.add('state-recording');
        statusText.textContent = msg || 'Бичиж байна...';
        micHint.classList.add('hidden');
    } else if (state === 'processing') {
        statusBar.classList.add('state-processing');
        statusText.textContent = msg || 'Ачааллаж байна...';
    } else if (state === 'success') {
        statusBar.classList.add('state-success');
        statusText.textContent = msg || 'Амжилттай';
    } else if (state === 'error') {
        statusBar.classList.add('state-error');
        statusText.textContent = msg || 'Алдаа гарлаа';
    }
}

// ── DAILY TOKEN TRACKING ──────────────────────────────────────────────────────
function getDailyUsage() {
    const today = new Date().toDateString();
    const storageData = localStorage.getItem('sttDailyTokens');
    
    if (storageData) {
        try {
            const data = JSON.parse(storageData);
            if (data.date === today) {
                return data.tokens || 0;
            }
        } catch (e) {
            console.error('Error parsing token storage:', e);
        }
    }
    
    // Default / reset for a new day
    const newDayData = { date: today, tokens: 0 };
    localStorage.setItem('sttDailyTokens', JSON.stringify(newDayData));
    return 0;
}

function addTokenUsage(amount) {
    const today = new Date().toDateString();
    const currentTokens = getDailyUsage();
    const updatedData = { date: today, tokens: currentTokens + amount };
    localStorage.setItem('sttDailyTokens', JSON.stringify(updatedData));
    updateTokenUsageUI();
}

function updateTokenUsageUI() {
    const used = getDailyUsage();
    const percent = Math.min(100, (used / DAILY_LIMIT) * 100);
    const remaining = Math.max(0, DAILY_LIMIT - used);

    usageText.textContent = `${used.toLocaleString()} / 1,000,000 токен`;
    usageBar.style.width = `${percent}%`;
    usagePercent.textContent = `${percent.toFixed(2)}% ашигласан`;
    usageRemain.textContent = `${remaining.toLocaleString()} токен үлдсэн`;

    // Adjust color indicator of progress bar
    if (percent > 90) {
        usageBar.style.background = 'var(--danger)';
    } else if (percent > 70) {
        usageBar.style.background = 'var(--warning)';
    } else {
        usageBar.style.background = 'linear-gradient(90deg, var(--primary) 0%, #818cf8 100%)';
    }
}

function resetTokenUsage() {
    if (confirm('Өдрийн токений тоолуурыг дахин тохируулах уу?')) {
        const today = new Date().toDateString();
        localStorage.setItem('sttDailyTokens', JSON.stringify({ date: today, tokens: 0 }));
        updateTokenUsageUI();
        showToast('Тоолуурыг дахин тохирууллаа!', true);
    }
}

// ── LOCAL STORAGE HISTORY (DATABASE-FREE) ─────────────────────────────────────
function getHistory() {
    const historyData = localStorage.getItem('sttHistory');
    if (historyData) {
        try {
            return JSON.parse(historyData);
        } catch (e) {
            console.error('Error parsing history:', e);
            return [];
        }
    }
    return [];
}

function saveToHistory() {
    const text = output.value.trim();
    if (!text) {
        showToast('Хадгалах бичвэр байхгүй байна.', false);
        return;
    }

    const history = getHistory();
    const newRecord = {
        id: 'rec_' + Date.now(),
        text: text,
        wordCount: countWords(text),
        charCount: text.length,
        createdAt: new Date().toISOString()
    };

    history.unshift(newRecord);
    localStorage.setItem('sttHistory', JSON.stringify(history));
    showToast('Хөтөчийн санах ойд хадгалагдлаа!', true);
}

function deleteHistoryItem(id) {
    let history = getHistory();
    history = history.filter(item => item.id !== id);
    localStorage.setItem('sttHistory', JSON.stringify(history));
    renderHistoryList();
    showToast('Бичлэгийг устгалаа', true);
}

function openHistoryDrawer() {
    historyDrawer.classList.remove('hidden');
    historyOverlay.classList.remove('hidden');
    renderHistoryList();
}

function closeHistoryDrawer() {
    historyDrawer.classList.add('hidden');
    historyOverlay.classList.add('hidden');
}

function renderHistoryList() {
    const history = getHistory();
    if (history.length === 0) {
        historyList.innerHTML = '<p class="empty-state">Хадгалсан бичвэр одоогоор байхгүй байна.</p>';
        return;
    }

    historyList.innerHTML = '';
    history.forEach(item => {
        const date = new Date(item.createdAt);
        const dateStr = date.toLocaleDateString('mn-MN', { 
            month: 'short', 
            day: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit' 
        });

        const itemEl = document.createElement('div');
        itemEl.className = 'history-item';
        itemEl.innerHTML = `
            <div class="item-meta">
                <span class="item-date">${dateStr}</span>
                <span class="item-badge">${item.wordCount} үг</span>
            </div>
            <p class="item-preview">${escapeHtml(item.text)}</p>
            <button class="btn-delete" title="Устгах">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
            </button>
        `;

        // Load content on click
        itemEl.addEventListener('click', (e) => {
            if (e.target.closest('.btn-delete')) return;
            output.value = item.text;
            finalTranscript = item.text;
            updateTextStats();
            closeHistoryDrawer();
            showToast('Бичвэрийг ачааллаа!', true);
        });

        // Delete content on click
        itemEl.querySelector('.btn-delete').addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm('Энэ бичлэгийг устгах уу?')) {
                deleteHistoryItem(item.id);
            }
        });

        historyList.appendChild(itemEl);
    });
}

function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ── TOAST NOTIFICATIONS ──────────────────────────────────────────────────────
function showToast(msg, isSuccess = true) {
    toastText.textContent = msg;
    if (isSuccess) {
        toastIcon.setAttribute('stroke', '#10b981');
    } else {
        toastIcon.setAttribute('stroke', '#ef4444');
    }
    
    saveToast.classList.remove('hidden');
    setTimeout(() => {
        saveToast.classList.add('hidden');
    }, 3000);
}

// ── MODAL TOGGLER ────────────────────────────────────────────────────────────
function toggleModal(show) {
    if (show) {
        instructionModal.classList.remove('hidden');
    } else {
        instructionModal.classList.add('hidden');
    }
}

// ── CLIPBOARD COPY ────────────────────────────────────────────────────────────
function copyToClipboard(text, successMsg) {
    if (!text || !text.trim()) {
        showToast('Хуулах бичвэр байхгүй байна.', false);
        return;
    }
    
    navigator.clipboard.writeText(text)
        .then(() => {
            showToast(successMsg, true);
        })
        .catch(err => {
            console.error('Clipboard copy failed:', err);
            showToast('Хуулж чадсангүй.', false);
        });
}

// ── GEMINI AI API WORKFLOW ─────────────────────────────────────────────────────
async function processWithAI(action) {
    const text = output.value.trim();
    if (!text) {
        alert('Эхлээд боловсруулах текст оруулна уу!');
        return;
    }

    // Prepare UI for processing
    aiOutputContainer.classList.remove('hidden');
    aiLoading.classList.remove('hidden');
    aiOutput.value = '';
    updateAiStats();
    updateStatus('processing', 'AI ажиллаж байна...');
    toggleAiButtons(true);

    try {
        const response = await fetch('/api/ai', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ text, action })
        });

        const data = await response.json();
        
        if (!response.ok || !data.ok) {
            throw new Error(data.error || `Алдаа гарлаа: ${response.status}`);
        }

        aiOutput.value = data.result;
        updateAiStats();
        updateStatus('ready');
        showToast('Боловсруулалт амжилттай дууслаа!', true);

        // Track token usage
        // AI call counts: Input tokens (prompt + text) + Output tokens (result)
        const promptEstimate = 100; // rough prompt template cost
        const inputTokens = estimateTokens(text) + promptEstimate;
        const outputTokens = estimateTokens(data.result);
        addTokenUsage(inputTokens + outputTokens);

    } catch (error) {
        console.error('AI Processing error:', error);
        aiOutput.value = `Алдаа гарлаа: ${error.message}`;
        updateStatus('error', 'AI алдаа гарлаа');
        showToast('AI боловсруулалт амжилтгүй боллоо.', false);
    } finally {
        aiLoading.classList.add('hidden');
        toggleAiButtons(false);
    }
}

function toggleAiButtons(disable) {
    const aiButtons = [fixGrammarBtn, summarizeBtn, translateEnBtn, translateJpBtn, translateZhBtn];
    aiButtons.forEach(btn => {
        btn.disabled = disable;
        btn.style.opacity = disable ? '0.5' : '1';
    });
}

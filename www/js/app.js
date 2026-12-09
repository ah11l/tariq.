import { soundEngine } from './audio/soundEngine.js';
import { adManager, AD_CONFIG } from './ads/adManager.js';
import { GENERAL_QUESTIONS, GENERAL_QUESTIONS_EN, pickGeneralQuestions } from './data/generalQuestions.js';
import { applyLanguage, getMsg } from './i18n.js';
import { GameEngine } from './engine/gameEngine.js';
import { loadPdfFile, parsePageRange, extractTextFromSelectedPages } from './processors/pdfProcessor.js';
import { BookScannerSession } from './processors/ocrProcessor.js';
import { generateQuestionsFromText, smartCleanOcrText } from './processors/questionGenerator.js';

// ضع هنا رابط Cloudflare Worker الخاص بك مرة واحدة ليعمل الذكاء الاصطناعي لجميع اللاعبين تلقائيًا:
const DEFAULT_AI_ENDPOINT = 'https://dawn-boat-b054majnon.majnon-studio.workers.dev';
const STORAGE_KEY = 'tariq_al_maarifa_state_v1';
let revivedThisRound = false;
let pendingEndResult = null;

const state = {
  source: 'general', // 'general' | 'pdf' | 'camera'
  questionCount: 10,
  durationSec: 300,
  difficulty: 'medium',
  thinkTime: 4.5,
  soundEnabled: true,
  aiEndpoint: DEFAULT_AI_ENDPOINT,
  geminiApiKey: '',
  bestScore: 0,
  totalStars: 0,
  roundsPlayed: 0,
  pdfQuestions: [],
  pdfPagesMeta: [],
  cameraQuestions: [],
  ocrPagesMeta: [],
  lang: 'ar'
};

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (typeof saved.bestScore === 'number') state.bestScore = saved.bestScore;
    if (typeof saved.totalStars === 'number') state.totalStars = saved.totalStars;
    if (typeof saved.roundsPlayed === 'number') state.roundsPlayed = saved.roundsPlayed;
    if (typeof saved.soundEnabled === 'boolean') state.soundEnabled = saved.soundEnabled;
    if (typeof saved.thinkTime === 'number') state.thinkTime = saved.thinkTime;
    state.aiEndpoint = (typeof saved.aiEndpoint === 'string' && saved.aiEndpoint.trim()) ? saved.aiEndpoint.trim() : DEFAULT_AI_ENDPOINT;
    if (typeof saved.geminiApiKey === 'string') state.geminiApiKey = saved.geminiApiKey;
    if (saved.lang === 'en' || saved.lang === 'ar') state.lang = saved.lang;
  } catch (_) {}
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      bestScore: state.bestScore,
      totalStars: state.totalStars,
      roundsPlayed: state.roundsPlayed,
      soundEnabled: state.soundEnabled,
      thinkTime: state.thinkTime,
      aiEndpoint: state.aiEndpoint,
      geminiApiKey: state.geminiApiKey,
      lang: state.lang
    }));
  } catch (_) {}
}

// عناصر DOM
const $ = (id) => document.getElementById(id);
const screens = {
  home: $('screen-home'),
  game: $('screen-game')
};

const scanner = new BookScannerSession();
let engine = null;
let lastPdfTotalPages = 0;

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
}

function openModal(id) {
  $(id).classList.remove('hidden');
}

function closeModal(id) {
  $(id).classList.add('hidden');
  if (id === 'modal-study') {
    scanner.stopCamera();
    $('live-camera-box').classList.add('hidden');
  }
}

function syncHomeUI() {
  $('home-best-score').textContent = state.bestScore.toLocaleString('en-US');
  $('home-total-stars').textContent = state.totalStars.toLocaleString('en-US');
  $('btn-home-sound').textContent = state.soundEnabled ? '🔊' : '🔇';
  $('setting-sound-toggle').checked = state.soundEnabled;
  $('setting-think-time').value = state.thinkTime;
  $('range-think-time').value = state.thinkTime;
  $('label-think-time').textContent = state.thinkTime;
  if ($('setting-ai-endpoint')) $('setting-ai-endpoint').value = state.aiEndpoint || '';
  if ($('setting-gemini-key')) $('setting-gemini-key').value = state.geminiApiKey || '';
  soundEngine.setEnabled(state.soundEnabled);

  document.querySelectorAll('.source-buttons-grid .btn-3d').forEach(b => {
    b.classList.toggle('selected-mode', b.dataset.source === state.source);
  });

  const studyCount = state.source === 'pdf' ? state.pdfQuestions.length : state.cameraQuestions.length;
  const labels = {
    general: getMsg(state.lang, 'sourceGeneral'),
    pdf: state.lang === 'en' ? `Source: PDF File (${studyCount} Qs)` : `المصدر: ملف PDF (${studyCount} سؤال)`,
    camera: state.lang === 'en' ? `Source: Book Photos (${studyCount} Qs)` : `المصدر: صور الكتاب (${studyCount} سؤال)`
  };
  document.querySelectorAll('.source-buttons-grid .btn-3d').forEach(b => {
    const active = (state.source === 'general' && b.dataset.source === 'general') || (state.source !== 'general' && b.dataset.source === 'study');
    b.classList.toggle('selected-mode', active);
  });
  $('active-source-label').textContent = labels[state.source];
}

function formatMMSS(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function initChips(containerId, onSelect) {
  const container = $(containerId);
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    soundEngine.playClick();
    container.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    onSelect(btn.dataset.val);
  });
}

// ==================== تهيئة محرك اللعب ====================
function initGameEngine() {
  engine = new GameEngine($('game-canvas'), {
    onHudUpdate: (() => {
      let lastH = -1, lastS = -1, lastD = -1, lastT = -1;
      return ({ hearts, score, distance, timeLeft }) => {
        if (hearts !== lastH) {
          lastH = hearts;
          const iconsEl = $('hud-hearts').querySelector('.heart-icons');
          const countEl = $('hud-hearts').querySelector('.heart-count');
          const heartsStr = hearts > 0 ? '❤️'.repeat(hearts) : '💔';
          if (iconsEl && countEl) {
            iconsEl.textContent = heartsStr;
            countEl.textContent = `× ${hearts}`;
          }
        }
        if (score !== lastS) {
          lastS = score;
          $('hud-score').textContent = score.toLocaleString('en-US');
        }
        if (distance !== lastD) {
          lastD = distance;
          $('hud-distance').textContent = `${distance}m`;
        }
        if (timeLeft !== lastT) {
          lastT = timeLeft;
          $('hud-round-timer').textContent = formatMMSS(timeLeft);
        }
      };
    })(),
    onQuestionShow: ({ index, total, text, sourceLabel, thinkLeft, totalThink }) => {
      $('hud-q-number').textContent = state.lang === 'en' ? `Q ${index} / ${total}` : `سؤال ${index} / ${total}`;
      $('hud-q-source').textContent = sourceLabel;
      $('hud-question-text').textContent = text;
      $('hud-think-seconds').textContent = thinkLeft.toFixed(1);
      $('hud-slowmo-bar').style.transform = 'scaleX(1)';
      $('hud-slowmo-badge').classList.remove('urgent');
      $('hud-question-card').classList.remove('hidden');
    },
    onQuestionTimerTick: (() => {
      let lastSecStr = '', lastUrgent = null;
      return (thinkLeft, totalThink) => {
        const secStr = thinkLeft.toFixed(1);
        if (secStr !== lastSecStr) {
          lastSecStr = secStr;
          $('hud-think-seconds').textContent = secStr;
        }
        const ratio = Math.max(0, Math.min(1, thinkLeft / totalThink));
        $('hud-slowmo-bar').style.transform = `scaleX(${ratio.toFixed(3)})`;
        const isUrg = thinkLeft <= 2.5;
        if (isUrg !== lastUrgent) {
          lastUrgent = isUrg;
          $('hud-slowmo-badge').classList.toggle('urgent', isUrg);
        }
      };
    })(),
    onQuestionHide: () => {
      $('hud-question-card').classList.add('hidden');
    },
    onLaneChange: (lane) => {
      document.querySelectorAll('.lane-dot').forEach(d => {
        d.classList.toggle('active', Number(d.dataset.lane) === lane);
      });
    },
    onFeedback: (msg, type) => {
      const toast = $('hud-feedback-toast');
      toast.textContent = msg;
      toast.className = `hud-feedback-toast ${type}`;
      clearTimeout(toast._tid);
      toast._tid = setTimeout(() => toast.classList.add('hidden'), 1350);
    },
    onRequestPause: () => pauseGame(),
    onGameEnd: (res) => {
      if (res.reason === 'no_hearts' && !revivedThisRound) {
        pendingEndResult = res;
        openModal('modal-revive');
        return;
      }
      finalizeRoundEnd(res);
    }
  });

  window.addEventListener('resize', () => {
    if (screens.game.classList.contains('active')) engine.resize();
  });
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildRoundQuestions() {
  if (state.source === 'pdf') {
    if (state.pdfQuestions.length === 0) {
      openModal('modal-study');
      return null;
    }
    return shuffleArray(state.pdfQuestions).slice(0, state.questionCount);
  }
  if (state.source === 'camera') {
    if (state.cameraQuestions.length === 0) {
      openModal('modal-study');
      return null;
    }
    return shuffleArray(state.cameraQuestions).slice(0, state.questionCount);
  }
  return shuffleArray(pickGeneralQuestions(state.questionCount, state.difficulty, state.lang));
}

function startRound() {
  revivedThisRound = false;
  pendingEndResult = null;
  const customChip = document.querySelector('#chips-duration .chip.active');
  if (customChip && customChip.dataset.val === 'custom') {
    const mins = Math.max(1, Math.min(60, parseInt($('input-custom-minutes').value, 10) || 5));
    state.durationSec = mins * 60;
  }

  const questions = buildRoundQuestions();
  if (!questions) return;

  soundEngine.playClick();
  showScreen('game');
  engine.start({
    questions,
    durationSec: state.durationSec,
    difficulty: state.difficulty,
    thinkTime: state.thinkTime
  });
}

function pauseGame() {
  if (!engine || !engine.running) return;
  engine.pause();
  openModal('modal-pause');
}

// ==================== معالج PDF ====================
function setupPdfModal() {
  $('btn-pick-pdf').addEventListener('click', () => $('input-pdf-file').click());

  $('input-pdf-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    $('pdf-error-box').classList.add('hidden');
    $('pdf-info-panel').classList.add('hidden');
    $('pdf-preview-wrap').classList.add('hidden');
    $('pdf-gen-status').classList.add('hidden');
    $('pdf-progress-box').classList.remove('hidden');
    $('pdf-progress-text').textContent = 'جارٍ فحص ملف PDF...';
    $('pdf-progress-bar').style.width = '30%';

    try {
      const meta = await loadPdfFile(file);
      lastPdfTotalPages = meta.numPages;
      $('pdf-file-name').textContent = meta.name;
      $('pdf-page-count').textContent = (state.lang === 'en' ? `${meta.numPages} pages` : `${meta.numPages} صفحة`);
      $('input-pdf-pages').value = meta.numPages > 5 ? '1-5' : `1-${meta.numPages}`;
      $('pdf-progress-box').classList.add('hidden');
      $('pdf-info-panel').classList.remove('hidden');
    } catch (err) {
      $('pdf-progress-box').classList.add('hidden');
      $('pdf-error-box').textContent = err.message;
      $('pdf-error-box').classList.remove('hidden');
    }
  });

  $('btn-extract-pdf-pages').addEventListener('click', async () => {
    const pages = parsePageRange($('input-pdf-pages').value, lastPdfTotalPages);
    if (pages.length === 0) {
      $('pdf-error-box').textContent = 'نطاق الصفحات غير صحيح. مثال صحيح: 1-3 أو 1,2';
      $('pdf-error-box').classList.remove('hidden');
      return;
    }
    $('pdf-error-box').classList.add('hidden');
    $('pdf-progress-box').classList.remove('hidden');
    try {
      const extracted = await extractTextFromSelectedPages(pages, (pct, msg) => {
        $('pdf-progress-bar').style.width = `${pct}%`;
        $('pdf-progress-text').textContent = msg;
      }, state.aiEndpoint, state.geminiApiKey);
      state.pdfPagesMeta = extracted;
      $('pdf-extracted-text').value = extracted.map(p => `[صفحة ${p.page}]\n${p.text}`).join('\n\n');
      $('pdf-progress-box').classList.add('hidden');
      $('pdf-preview-wrap').classList.remove('hidden');
    } catch (err) {
      $('pdf-progress-box').classList.add('hidden');
      $('pdf-error-box').textContent = err.message;
      $('pdf-error-box').classList.remove('hidden');
    }
  });

  $('btn-generate-from-pdf').addEventListener('click', async () => {
    const btn = $('btn-generate-from-pdf');
    if (btn.disabled) return;
    const prevBtnText = btn.textContent;
    btn.disabled = true;
    btn.textContent = state.lang === 'en' ? '⏳ Generating...' : '⏳ جارٍ التوليد...';
    const rawText = $('pdf-extracted-text').value.trim();
    const count = parseInt($('pdf-gen-count').value, 10) || 10;
    const diff = $('pdf-gen-diff').value || 'medium';
    $('pdf-error-box').classList.add('hidden');

    try {
      const pagesInput = state.pdfPagesMeta.length > 0 && rawText.includes('[صفحة')
        ? rawText.split(/\[صفحة\s+(\d+)\]/).reduce((acc, part, idx, arr) => {
            if (idx % 2 === 1) acc.push({ page: parseInt(part, 10), text: (arr[idx + 1] || '').trim() });
            return acc;
          }, [])
        : [{ page: 1, text: rawText }];

      const qs = await generateQuestionsFromText(pagesInput, count, diff, state.aiEndpoint, state.geminiApiKey);
      state.pdfQuestions = qs;
      state.source = 'pdf';
      state.questionCount = qs.length;
      $('badge-study-status').textContent = state.lang === 'en' ? `Ready: ${qs.length} Qs (PDF)` : `جاهز: ${qs.length} سؤالًا (PDF)`;
      if (window.__LAST_AI_GEN_ERR__) {
        $('pdf-error-box').textContent = window.__LAST_AI_GEN_ERR__ + ' — تم التوليد بالمحلل المحلي مؤقتًا.';
        $('pdf-error-box').classList.remove('hidden');
        window.__LAST_AI_GEN_ERR__ = '';
      } else {
        setTimeout(() => closeModal('modal-study'), 750);
      }
      $('pdf-gen-status').textContent = state.lang === 'en' ? `Loaded ${qs.length} questions!` : `تم اعتماد ${qs.length} سؤالًا!`;
      $('pdf-gen-status').classList.remove('hidden');
      syncHomeUI();
    } catch (err) {
      $('pdf-error-box').textContent = err.message;
      $('pdf-error-box').classList.remove('hidden');
      $('pdf-error-box').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } finally {
      btn.disabled = false;
      btn.textContent = prevBtnText;
    }
  });
}

// ==================== معالج تصوير الكتاب و OCR ====================
function renderCapturedPages() {
  const list = $('captured-pages-list');
  const sec = $('captured-pages-section');
  $('captured-pages-count').textContent = scanner.pages.length;
  if (scanner.pages.length === 0) {
    sec.classList.add('hidden');
    return;
  }
  sec.classList.remove('hidden');
  list.innerHTML = '';

  scanner.pages.forEach((pg, idx) => {
    const card = document.createElement('div');
    card.className = 'page-thumb-card';
    card.innerHTML = `
      <img src="${pg.dataUrl}" alt="صفحة ${idx + 1}">
      <div class="page-thumb-actions">
        <button type="button" class="thumb-mini-btn" title="تقديم" data-act="up" data-idx="${idx}">⬆️</button>
        <button type="button" class="thumb-mini-btn" title="تأخير" data-act="down" data-idx="${idx}">⬇️</button>
        <button type="button" class="thumb-mini-btn" title="حذف" data-act="del" data-id="${pg.id}">🗑️</button>
      </div>
    `;
    list.appendChild(card);
  });
}

function setupCameraModal() {
  $('btn-open-live-camera').addEventListener('click', async () => {
    const note = $('camera-permission-note');
    note.classList.add('hidden');
    try {
      await scanner.startCamera($('camera-video'));
      $('live-camera-box').classList.remove('hidden');
    } catch (err) {
      note.textContent = err.message;
      note.classList.remove('hidden');
    }
  });

  $('btn-stop-camera').addEventListener('click', () => {
    scanner.stopCamera();
    $('live-camera-box').classList.add('hidden');
  });

  $('btn-capture-frame').addEventListener('click', async () => {
    soundEngine.playClick();
    await scanner.addFromVideoFrame($('camera-video'));
    renderCapturedPages();
  });

  $('btn-pick-book-images').addEventListener('click', () => $('input-book-images').click());

  $('input-book-images').addEventListener('change', async (e) => {
    if (!e.target.files?.length) return;
    await scanner.addFromFiles(e.target.files);
    renderCapturedPages();
    e.target.value = '';
  });

  $('captured-pages-list').addEventListener('click', (e) => {
    const btn = e.target.closest('.thumb-mini-btn');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'del') scanner.removePage(btn.dataset.id);
    if (act === 'up') scanner.movePage(Number(btn.dataset.idx), -1);
    if (act === 'down') scanner.movePage(Number(btn.dataset.idx), 1);
    renderCapturedPages();
  });

  $('btn-run-ocr').addEventListener('click', async () => {
    const note = $('camera-permission-note');
    note.classList.add('hidden');
    $('ocr-progress-box').classList.remove('hidden');
    try {
      const pages = await scanner.runOcrAll((pct, msg) => {
        $('ocr-progress-bar').style.width = `${pct}%`;
        $('ocr-progress-text').textContent = msg;
      }, state.geminiApiKey, state.aiEndpoint);
      state.ocrPagesMeta = pages;
      $('ocr-extracted-text').value = pages.map(p => `[صفحة ${p.page}]\n${smartCleanOcrText(p.text)}`).join('\n\n');
      if (window.__LAST_AI_ERROR__) {
        note.textContent = window.__LAST_AI_ERROR__;
        note.classList.remove('hidden');
        window.__LAST_AI_ERROR__ = '';
      }
      $('ocr-progress-box').classList.add('hidden');
      $('ocr-review-wrap').classList.remove('hidden');
    } catch (err) {
      $('ocr-progress-box').classList.add('hidden');
      note.textContent = err.message;
      note.classList.remove('hidden');
      // إظهار مربع النص حتى يتمكن المستخدم من المراجعة أو اللصق اليدوي عند تعذر الإنترنت
      $('ocr-review-wrap').classList.remove('hidden');
    }
  });

  $('btn-generate-from-ocr').addEventListener('click', async () => {
    const btn = $('btn-generate-from-ocr');
    if (btn.disabled) return;
    const prevBtnText = btn.textContent;
    btn.disabled = true;
    btn.textContent = state.lang === 'en' ? '⏳ Generating...' : '⏳ جارٍ التوليد...';
    const rawText = $('ocr-extracted-text').value.trim();
    const count = parseInt($('ocr-gen-count').value, 10) || 10;
    const diff = $('ocr-gen-diff').value || 'medium';
    const note = $('camera-permission-note');
    note.classList.add('hidden');
    try {
      const qs = await generateQuestionsFromText(rawText, count, diff, state.aiEndpoint, state.geminiApiKey);
      state.cameraQuestions = qs;
      state.source = 'camera';
      state.questionCount = qs.length;
      $('badge-study-status').textContent = state.lang === 'en' ? `Ready: ${qs.length} Qs (Photos)` : `جاهز: ${qs.length} سؤالًا (صور)`;
      if (window.__LAST_AI_GEN_ERR__) {
        note.textContent = window.__LAST_AI_GEN_ERR__ + ' — تم التوليد بالمحلل المحلي مؤقتًا.';
        note.classList.remove('hidden');
        window.__LAST_AI_GEN_ERR__ = '';
      } else {
        setTimeout(() => closeModal('modal-study'), 750);
      }
      $('ocr-gen-status').textContent = state.lang === 'en' ? `Loaded ${qs.length} questions from photos!` : `تم اعتماد ${qs.length} سؤالًا من الصور!`;
      $('ocr-gen-status').classList.remove('hidden');
      syncHomeUI();
    } catch (err) {
      note.textContent = err.message;
      note.classList.remove('hidden');
      note.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } finally {
      btn.disabled = false;
      btn.textContent = prevBtnText;
    }
  });
}

// ==================== ربط الأحداث الرئيسية ====================
function bindUIEvents() {
  // إغلاق النوافذ
  document.querySelectorAll('.modal-close-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      soundEngine.playClick();
      closeModal(btn.dataset.close);
    });
  });

  // أزرار المصادر الموحدة وتبديل التبويبات (PDF + صور)
  const switchStudyTab = (tab) => {
    $('tab-btn-pdf').classList.toggle('active', tab === 'pdf');
    $('tab-btn-camera').classList.toggle('active', tab === 'camera');
    $('tab-panel-pdf').classList.toggle('hidden', tab !== 'pdf');
    $('tab-panel-camera').classList.toggle('hidden', tab !== 'camera');
    if (tab !== 'camera') {
      scanner.stopCamera();
      $('live-camera-box').classList.add('hidden');
    }
  };
  $('tab-btn-pdf').addEventListener('click', () => { soundEngine.playClick(); switchStudyTab('pdf'); });
  $('tab-btn-camera').addEventListener('click', () => { soundEngine.playClick(); switchStudyTab('camera'); });

  $('btn-mode-study').addEventListener('click', () => {
    soundEngine.playClick();
    openModal('modal-study');
  });

  $('btn-mode-general').addEventListener('click', () => {
    soundEngine.playClick();
    state.source = 'general';
    syncHomeUI();
  });

  // شرائح الإعدادات
  initChips('chips-question-count', (v) => { state.questionCount = Number(v); });
  initChips('chips-difficulty', (v) => { state.difficulty = v; });
  initChips('chips-duration', (v) => {
    if (v === 'custom') {
      $('custom-duration-wrap').classList.remove('hidden');
    } else {
      $('custom-duration-wrap').classList.add('hidden');
      state.durationSec = Number(v);
    }
  });

  $('range-think-time').addEventListener('input', (e) => {
    state.thinkTime = Number(e.target.value);
    $('label-think-time').textContent = state.thinkTime;
    $('setting-think-time').value = state.thinkTime;
    saveState();
  });

  // الصوت والإعدادات
  const langBtn = $('btn-home-lang');
  if (langBtn) {
    langBtn.addEventListener('click', () => {
      state.lang = state.lang === 'ar' ? 'en' : 'ar';
      saveState();
      applyLanguage(state.lang);
      syncHomeUI();
      if (engine) engine.lang = state.lang;
      soundEngine.playClick();
    });
  }

  $('btn-home-sound').addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    saveState();
    syncHomeUI();
    soundEngine.playClick();
  });

  $('btn-home-settings').addEventListener('click', () => {
    soundEngine.playClick();
    openModal('modal-settings');
  });

  $('btn-test-ai')?.addEventListener('click', async () => {
    const out = $('ai-test-result');
    out.className = 'alert-box info';
    out.textContent = 'جارٍ فحص الاتصال بخادم الذكاء الاصطناعي...';
    out.classList.remove('hidden');
    const ep = $('setting-ai-endpoint').value.trim() || state.aiEndpoint;
    try {
      const r = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'قل: متصل' }] }] })
      });
      const txt = await r.text();
      if (r.ok) {
        out.className = 'alert-box success';
        out.textContent = '✅ خادم الذكاء الاصطناعي متصل ويعمل بنجاح!';
      } else {
        out.className = 'alert-box error';
        out.textContent = `❌ خطأ HTTP ${r.status}: ${txt.slice(0, 150)}`;
      }
    } catch (e) {
      out.className = 'alert-box error';
      out.textContent = `❌ تعذر الاتصال: ${e.message}`;
    }
  });

  $('btn-save-settings').addEventListener('click', () => {
    state.soundEnabled = $('setting-sound-toggle').checked;
    state.thinkTime = Math.max(3, Math.min(10, Number($('setting-think-time').value) || 4.5));
    if ($('setting-ai-endpoint')) state.aiEndpoint = $('setting-ai-endpoint').value.trim();
    if ($('setting-gemini-key')) state.geminiApiKey = $('setting-gemini-key').value.trim();
    saveState();
    syncHomeUI();
    soundEngine.playClick();
    closeModal('modal-settings');
  });

  // بدء الجولة وأزرار اللعب
  $('btn-start-run').addEventListener('click', startRound);
  $('btn-touch-left').addEventListener('click', () => engine.moveLane(-1));
  $('btn-touch-right').addEventListener('click', () => engine.moveLane(1));
  $('btn-touch-jump')?.addEventListener('click', () => engine.jump());
  $('btn-touch-slide')?.addEventListener('click', () => engine.slide());
  $('btn-game-pause').addEventListener('click', pauseGame);

  $('btn-resume-game').addEventListener('click', () => {
    soundEngine.playClick();
    closeModal('modal-pause');
    engine.resume();
  });

  $('btn-restart-game').addEventListener('click', () => {
    closeModal('modal-pause');
    startRound();
  });

  $('btn-quit-to-home').addEventListener('click', () => {
    soundEngine.playClick();
    engine.stop();
    closeModal('modal-pause');
    showScreen('home');
  });

  $('btn-play-again').addEventListener('click', () => {
    closeModal('modal-results');
    startRound();
  });

  $('btn-results-home').addEventListener('click', () => {
    soundEngine.playClick();
    closeModal('modal-results');
    showScreen('home');
  });

  // الشريط السفلي (أزرار فعلية)
  $('btn-dock-stats').addEventListener('click', () => {
    soundEngine.playClick();
    const en = state.lang === 'en';
    $('modal-info-title').textContent = en ? '🏆 My Stats' : '🏆 إحصائياتي';
    $('modal-info-body').innerHTML = en ? `
      <div class="info-list-item"><strong>Best Score:</strong> ${state.bestScore.toLocaleString('en-US')} pts</div>
      <div class="info-list-item"><strong>Total Stars:</strong> ${state.totalStars.toLocaleString('en-US')} ⭐</div>
      <div class="info-list-item"><strong>Completed Rounds:</strong> ${state.roundsPlayed}</div>
    ` : `
      <div class="info-list-item"><strong>أفضل نتيجة:</strong> ${state.bestScore.toLocaleString('en-US')} نقطة</div>
      <div class="info-list-item"><strong>مجموع النجوم:</strong> ${state.totalStars.toLocaleString('en-US')} ⭐</div>
      <div class="info-list-item"><strong>الجولات المكتملة:</strong> ${state.roundsPlayed} جولة</div>
    `;
    openModal('modal-info');
  });

  $('btn-dock-source-preview').addEventListener('click', () => {
    soundEngine.playClick();
    const en = state.lang === 'en';
    const bank = en ? GENERAL_QUESTIONS_EN : GENERAL_QUESTIONS;
    const cats = [...new Set(bank.map(q => q.category))];
    $('modal-info-title').textContent = en ? '📚 Offline Question Bank' : '📚 بنك الأسئلة العامة الجاهز';
    $('modal-info-body').innerHTML = en ? `
      <div class="info-list-item">Includes <strong>${bank.length} English questions</strong> available offline across: ${cats.join(', ')}.</div>
      ${bank.slice(0, 6).map((q, i) => `<div class="info-list-item"><strong>${i + 1}.</strong> ${q.q} <br><small>Answer: ${q.correct} (${q.category})</small></div>`).join('')}
    ` : `
      <div class="info-list-item">يحتوي البنك المدمج على <strong>${bank.length} سؤالًا عربيًا</strong> متاحًا دون اتصال بالإنترنت في التصنيفات: ${cats.join('، ')}.</div>
      ${bank.slice(0, 6).map((q, i) => `<div class="info-list-item"><strong>${i + 1}.</strong> ${q.q} <br><small>الإجابة: ${q.correct} (${q.category})</small></div>`).join('')}
    `;
    openModal('modal-info');
  });

  $('btn-dock-howto').addEventListener('click', () => {
    soundEngine.playClick();
    const en = state.lang === 'en';
    $('modal-info-title').textContent = en ? '❓ How to Play' : '❓ طريقة اللعب';
    $('modal-info-body').innerHTML = en ? `
      <div class="info-list-item">1. Pick your question source (PDF, Book Photos, or General Quiz) and set your round options.</div>
      <div class="info-list-item">2. When a question appears at the top, the game enters <strong>Slow Motion</strong> so you can read comfortably.</div>
      <div class="info-list-item">3. Swipe left/right or tap the lane arrows to enter the right answer gate, and press ⬆️ to jump or ⬇️ to slide past barriers.</div>
      <div class="info-list-item">4. Collect stars & bulbs for bonus points and protect your 3 hearts!</div>
    ` : `
      <div class="info-list-item">1. اختر مصدر الأسئلة (تصوير كتاب، ملف PDF، أو الأسئلة العامة) وحدد إعدادات الجولة.</div>
      <div class="info-list-item">2. عند ظهور السؤال أعلى الشاشة، تدخل اللعبة تلقائيًا في وضع <strong>Slow Motion</strong> وتمنحك 7 ثوانٍ (أو حسب اختيارك) للتفكير.</div>
      <div class="info-list-item">3. انتقل بين المسارات الثلاثة بالسحب يمينًا ويسارًا أو بأزرار الأسهم السفلية لاختيار بوابة الإجابة الصحيحة.</div>
      <div class="info-list-item">4. اجمع النجوم والمصابيح لزيادة نقاطك، وتفادَ العوائق لتحافظ على قلوبك الثلاثة!</div>
    `;
    openModal('modal-info');
  });
}

// نقطة البداية
loadSavedState();
initGameEngine();
setupPdfModal();
setupCameraModal();
bindUIEvents();
syncHomeUI();

// مرجع مساعد للاختبار الآلي فقط
window.__TARIQ_APP__ = {
  state,
  getEngine: () => engine,
  generateQuestionsFromText
};

// إخفاء شاشة بداية مجنون استديو بسلاسة
const splashEl = $('splash-majnon');
if (splashEl) {
  setTimeout(() => {
    splashEl.classList.add('fade-out');
    setTimeout(() => splashEl.remove(), 500);
  }, 1600);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && engine && engine.running && !engine.paused) {
    pauseGame();
  }
});


function finalizeRoundEnd(res) {
  if (!res) return;
  state.roundsPlayed += 1;
  state.totalStars += res.stars;
  if (res.score > state.bestScore) state.bestScore = res.score;
  saveState();
  applyLanguage(state.lang);
  syncHomeUI();

  $('res-trophy').textContent = res.reason === 'completed' ? '🏆' : res.reason === 'no_hearts' ? '💔' : '⏱️';
  $('res-title').textContent = res.reason === 'completed' ? (state.lang === 'en' ? 'Great Job! Awesome Run' : 'أحسنت! رحلة معرفية رائعة') : (state.lang === 'en' ? 'Round Over!' : 'انتهت الجولة!');
  $('res-reason').textContent = res.message;
  $('res-score').textContent = res.score.toLocaleString('en-US');
  $('res-correct').textContent = `${res.correctCount} / ${res.answeredCount}`;
  $('res-distance').textContent = `${res.distance}m`;
  $('res-stars').textContent = `${res.stars} ⭐`;
  openModal('modal-results');
}

function initAdsAndCoffee() {
  const coffeeBtn = $('btn-buy-coffee');
  if (coffeeBtn && AD_CONFIG.buyMeACoffeeUrl) {
    coffeeBtn.href = AD_CONFIG.buyMeACoffeeUrl;
  }
  adManager.init();

  const watchBtn = $('btn-revive-watch');
  const endBtn = $('btn-revive-end');
  if (watchBtn) {
    watchBtn.addEventListener('click', async () => {
      watchBtn.disabled = true;
      const origTxt = watchBtn.textContent;
      watchBtn.textContent = getMsg(state.lang, 'reviveLoading') || '⏳ Loading Ad...';
      const ok = await adManager.showRewardedContinue();
      watchBtn.disabled = false;
      watchBtn.textContent = origTxt;
      closeModal('modal-revive');
      if (ok) {
        revivedThisRound = true;
        pendingEndResult = null;
        engine.revive(2);
      } else {
        finalizeRoundEnd(pendingEndResult);
        pendingEndResult = null;
      }
    });
  }
  if (endBtn) {
    endBtn.addEventListener('click', () => {
      closeModal('modal-revive');
      finalizeRoundEnd(pendingEndResult);
      pendingEndResult = null;
    });
  }
}

initAdsAndCoffee();

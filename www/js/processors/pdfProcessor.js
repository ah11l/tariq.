// معالج ملفات PDF الحقيقي داخل المتصفح مع دعم العربية RTL و OCR للصفحات المصورة

let currentPdfDoc = null;
let currentPdfName = '';

function configurePdfJs() {
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    return true;
  }
  return false;
}

/**
 * تطبيع النص العربي المستخرج من PDF (إصلاح أشكال العرض والترتيب قدر الإمكان)
 */
export function normalizeArabicPdfText(raw) {
  if (!raw) return '';
  let text = raw.normalize('NFKC');
  // إزالة محارف التحكم الخفية وعلامات الاتجاه المكررة
  text = text.replace(/[\u200E\u200F\u202A-\u202E\uFEFF]/g, '');
  text = text.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
  return text;
}

/**
 * تحليل نطاق الصفحات مثل "1-4" أو "1,3,5" أو فارغ للكل
 */
export function parsePageRange(input, totalPages) {
  const clean = (input || '').trim();
  if (!clean) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set();
  const parts = clean.split(/[,،\s]+/).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-');
      const a = Math.max(1, parseInt(aStr, 10));
      const b = Math.min(totalPages, parseInt(bStr, 10));
      if (!Number.isNaN(a) && !Number.isNaN(b) && a <= b) {
        for (let p = a; p <= b; p++) pages.add(p);
      }
    } else {
      const p = parseInt(part, 10);
      if (!Number.isNaN(p) && p >= 1 && p <= totalPages) pages.add(p);
    }
  }
  return [...pages].sort((a, b) => a - b);
}

/**
 * مستخرج احتياطي خفيف لملفات PDF النصية غير المضغوطة عند عدم توفر الإنترنت لتحميل PDF.js
 */
function fallbackExtractPlainPdf(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const raw = new TextDecoder('latin1').decode(bytes);
  if (!raw.startsWith('%PDF')) {
    throw new Error('الملف المختار ليس ملف PDF صالحًا أو أنه تالف.');
  }
  if (/\/Encrypt\b/.test(raw)) {
    throw new Error('هذا الملف محمي بكلمة مرور. يرجى إزالة الحماية أولًا.');
  }
  const pageMatches = raw.match(/\/Type\s*\/Page\b/g);
  const pageCount = pageMatches ? pageMatches.length : 1;
  // استخراج النصوص داخل أقواس (...) في تدفقات النص
  const chunks = [];
  const tjRegex = /\(([^()]{2,200})\)\s*Tj/g;
  let m;
  while ((m = tjRegex.exec(raw)) !== null) {
    const cleaned = m[1].replace(/\\([()\\])/g, '$1').trim();
    if (cleaned.length > 1) chunks.push(cleaned);
  }
  return {
    isFallback: true,
    numPages: pageCount,
    fallbackText: chunks.join(' ')
  };
}

/**
 * تحميل ملف PDF وفحصه وإرجاع بياناته
 */
export async function loadPdfFile(file) {
  if (!file) throw new Error('لم يتم اختيار أي ملف.');
  if (file.size === 0) throw new Error('الملف فارغ (0 بايت).');

  currentPdfName = file.name;
  const buffer = await file.arrayBuffer();

  if (configurePdfJs()) {
    try {
      const loadingTask = window.pdfjsLib.getDocument({ data: buffer });
      currentPdfDoc = await loadingTask.promise;
      return {
        name: currentPdfName,
        numPages: currentPdfDoc.numPages,
        usingFallback: false
      };
    } catch (err) {
      if (err && err.name === 'PasswordException') {
        throw new Error('ملف PDF محمي بكلمة مرور ولا يمكن فتحه.');
      }
      if (err && (err.name === 'InvalidPDFException' || /Invalid PDF/i.test(err.message))) {
        throw new Error('ملف PDF تالف أو غير صالح.');
      }
      throw new Error(`تعذر فتح ملف PDF: ${err.message || 'خطأ غير معروف'}`);
    }
  } else {
    // وضع عدم الاتصال بدون PDF.js
    const fb = fallbackExtractPlainPdf(buffer);
    currentPdfDoc = fb;
    return {
      name: currentPdfName,
      numPages: fb.numPages,
      usingFallback: true
    };
  }
}

/**
 * استخراج النص من الصفحات المحددة مع دعم OCR للصفحات المصورة
 */
export async function extractTextFromSelectedPages(pageNumbers, onProgress = () => {}, aiEndpoint = '', geminiApiKey = '') {
  if (!currentPdfDoc) {
    throw new Error('يرجى اختيار ملف PDF أولًا.');
  }

  if (currentPdfDoc.isFallback) {
    onProgress(100, 'تم الاستخراج بالوضع المحلي المدمج');
    if (!currentPdfDoc.fallbackText) {
      throw new Error('الملف مضغوط أو مصور ويتطلب الاتصال بالإنترنت لتحميل مكتبة PDF.js وOCR.');
    }
    return [{ page: 1, text: normalizeArabicPdfText(currentPdfDoc.fallbackText), usedOcr: false }];
  }

  const results = [];
  const total = pageNumbers.length;

  for (let i = 0; i < total; i++) {
    const pageNum = pageNumbers[i];
    onProgress(Math.round(((i) / total) * 100), `جارٍ قراءة صفحة ${pageNum} من ${total}...`);

    const page = await currentPdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();

    // تجميع العناصر مع مراعاة الأسطر واتجاه RTL
    const linesMap = new Map();
    for (const item of textContent.items) {
      if (!item.str) continue;
      const y = Math.round(item.transform[5] / 5) * 5;
      if (!linesMap.has(y)) linesMap.set(y, []);
      linesMap.get(y).push({ x: item.transform[4], str: item.str });
    }

    const sortedYs = [...linesMap.keys()].sort((a, b) => b - a);
    const lines = sortedYs.map(y => {
      const items = linesMap.get(y);
      const lineStr = items.map(it => it.str).join(' ');
      const hasArabic = /[\u0600-\u06FF]/.test(lineStr);
      // ترتيب العناصر أفقيًا حسب الاتجاه
      items.sort((a, b) => (hasArabic ? b.x - a.x : a.x - b.x));
      return items.map(it => it.str).join(' ');
    });

    let pageText = normalizeArabicPdfText(lines.join('\n'));
    let usedOcr = false;

    // إذا كانت الصفحة مصورة (لا تحتوي على نص قابل للاستخراج) -> استخدام Gemini Vision أولاً ثم Tesseract
    if (pageText.length < 15) {
      const viewport = page.getViewport({ scale: 1.6 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      await page.render({ canvasContext: ctx, viewport }).promise;

      if (aiEndpoint && aiEndpoint.startsWith('http')) {
        onProgress(Math.round(((i + 0.3) / total) * 100), `صفحة ${pageNum} مصورة — قراءة بالذكاء الاصطناعي...`);
        const b64 = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
        try {
          const resp = await fetch(aiEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: 'Read all educational text and questions on this page accurately in its original language (Arabic, English, or both), organized into clean lines without extra commentary.' },
                  { inlineData: { mimeType: 'image/jpeg', data: b64 } }
                ]
              }],
              generationConfig: { temperature: 0.1 }
            })
          });
          if (resp.ok) {
            const d = await resp.json();
            const txt = (d?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
            if (txt) { pageText = txt; usedOcr = true; }
          }
        } catch (_) {}
      }

      if (pageText.length < 15 && window.Tesseract) {
        onProgress(Math.round(((i + 0.4) / total) * 100), `صفحة ${pageNum} مصورة — جارٍ تشغيل OCR المحلي...`);
        const ocrRes = await window.Tesseract.recognize(canvas, 'ara+eng');
        pageText = normalizeArabicPdfText(ocrRes?.data?.text || '');
        usedOcr = true;
      }
    }

    if (pageText.length > 0) {
      results.push({ page: pageNum, text: pageText, usedOcr });
    }
  }

  onProgress(100, 'اكتمل استخراج النص!');
  if (results.length === 0) {
    throw new Error('لم يتم العثور على نص قابل للاستخراج في الصفحات المحددة. إذا كان الملف مصورًا، تأكد من الاتصال بالإنترنت لتشغيل محرك OCR.');
  }
  return results;
}

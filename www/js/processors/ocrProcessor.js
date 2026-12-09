// معالج تصوير صفحات الكتاب وتحسين الصورة واستخراج النص (OCR)

export class BookScannerSession {
  constructor() {
    this.pages = []; // { id, dataUrl, processedDataUrl }
    this.stream = null;
  }

  /**
   * التحقق من إمكانية فتح الكاميرا المباشرة (تتطلب HTTPS أو localhost)
   */
  isLiveCameraSupported() {
    return Boolean(
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      (window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    );
  }

  async startCamera(videoEl) {
    if (!this.isLiveCameraSupported()) {
      throw new Error('البث المباشر للكاميرا يتطلب تشغيل اللعبة عبر HTTPS. يمكنك استخدام زر «اختيار صور» لفتح كاميرا الهاتف أو المعرض مباشرة.');
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1920 } },
        audio: false
      });
      videoEl.srcObject = this.stream;
      await videoEl.play();
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        throw new Error('تم رفض إذن الكاميرا. اسمح بالوصول للكاميرا من إعدادات المتصفح أو استخدم «اختيار صور».');
      }
      throw new Error(`تعذر تشغيل الكاميرا: ${err.message || 'غير متوفرة'}. يمكنك استخدام «اختيار صور» كبديل.`);
    }
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
  }

  /**
   * تحسين وضوح الصورة للـ OCR (تحويل للرمادي + تعزيز التباين)
   */
  async preprocessImage(sourceDataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        const contrast = 1.55;
        for (let i = 0; i < d.length; i += 4) {
          const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          let v = (gray - 128) * contrast + 128;
          v = Math.max(0, Math.min(255, v));
          d[i] = d[i + 1] = d[i + 2] = v;
        }
        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL('image/jpeg', 0.92));
      };
      img.onerror = () => resolve(sourceDataUrl);
      img.src = sourceDataUrl;
    });
  }

  async addFromVideoFrame(videoEl) {
    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth || 720;
    canvas.height = videoEl.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const rawUrl = canvas.toDataURL('image/jpeg', 0.92);
    const processedDataUrl = await this.preprocessImage(rawUrl);
    const item = {
      id: `pg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      dataUrl: rawUrl,
      processedDataUrl
    };
    this.pages.push(item);
    return item;
  }

  async addFromFiles(fileList) {
    const added = [];
    for (const file of fileList) {
      if (!file.type.startsWith('image/')) continue;
      const rawUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const processedDataUrl = await this.preprocessImage(rawUrl);
      const item = {
        id: `pg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        dataUrl: rawUrl,
        processedDataUrl
      };
      this.pages.push(item);
      added.push(item);
    }
    return added;
  }

  removePage(id) {
    this.pages = this.pages.filter(p => p.id !== id);
  }

  movePage(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= this.pages.length) return;
    [this.pages[index], this.pages[target]] = [this.pages[target], this.pages[index]];
  }

  /**
   * تشغيل OCR على جميع الصفحات المضافة (عربي + إنجليزي)
   */
  async runOcrAll(onProgress = () => {}, geminiApiKey = '', aiEndpoint = '') {
    if (this.pages.length === 0) {
      throw new Error('يرجى التقاط أو اختيار صورة واحدة على الأقل.');
    }

    // 1) إذا أدخل المستخدم مفتاح Gemini: استخدام الرؤية الحاسوبية المباشرة لقراءة الخط اليدوي والمطبوع بدقة فائقة!
    if (aiEndpoint && aiEndpoint.startsWith('http')) {
      const pageTexts = [];
      let lastErr = '';
      for (let i = 0; i < this.pages.length; i++) {
        onProgress(Math.round((i / this.pages.length) * 100), `قراءة الصفحة ${i + 1} بالخادم الذكي...`);
        const fastUrl = await this.resizeColorForVision(this.pages[i].dataUrl, 1400);
        const b64 = fastUrl.split(',')[1];
        try {
          const resp = await fetch(aiEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: 'اقرأ المحتوى التعليمي والأسئلة الموجودة في هذه الصورة بدقة تامة (مطبوعةً أو بخط اليد)، مع تجاهل الترويسة الإدارية (اسم الطالب، المدرسة، التاريخ، التوقيع، الدرجة بالقلم الأحمر). صحح التقطيع ورتب الأسئلة والنص بالعربية السليمة بدون إضافات.' },
                  { inlineData: { mimeType: 'image/jpeg', data: b64 } }
                ]
              }],
              generationConfig: { temperature: 0.1 }
            })
          });
          if (resp.ok) {
            const data = await resp.json();
            const txt = (data?.candidates?.[0]?.content?.parts?.[0]?.text || data.text || '').trim();
            if (txt) { pageTexts.push({ page: i + 1, text: txt }); continue; }
            lastErr = 'استجابة فارغة من Gemini';
          } else {
            const errTxt = await resp.text().catch(() => '');
            lastErr = `HTTP ${resp.status}: ${errTxt.slice(0, 120)}`;
          }
        } catch (e) {
          lastErr = e.message || 'خطأ شبكة';
        }
      }
      if (pageTexts.length > 0) {
        onProgress(100, '✨ اكتملت القراءة البصرية بالذكاء الاصطناعي!');
        return pageTexts;
      }
      window.__LAST_AI_ERROR__ = `تعذر القراءة بالذكاء الاصطناعي (${lastErr}). تم استخدام القارئ المحلي مؤقتًا.`;
    }

    if (geminiApiKey && geminiApiKey.length > 10) {
      const pageTexts = [];
      for (let i = 0; i < this.pages.length; i++) {
        onProgress(Math.round((i / this.pages.length) * 100), `قراءة الصفحة ${i + 1} بالذكاء البصري (يدعم الخط اليدوي)...`);
        const rawUrl = this.pages[i].dataUrl;
        const mime = rawUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
        const b64 = rawUrl.split(',')[1];
        try {
          const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: 'اقرأ المحتوى التعليمي والأسئلة الموجودة في هذه الصورة بدقة تامة (مطبوعةً أو بخط اليد أو معادلات رياضية)، مع تجاهل الترويسة الإدارية (اسم الطالب، المدرسة، التاريخ، التوقيع، الدرجة بالقلم الأحمر). صحح التقطيع ورتّب الأسئلة والنص في أسطر واضحة بالعربية السليمة بدون إضافات.' },
                  { inlineData: { mimeType: mime, data: b64 } }
                ]
              }],
              generationConfig: { temperature: 0.1 }
            })
          });
          if (resp.ok) {
            const data = await resp.json();
            const txt = (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
            if (txt) {
              pageTexts.push({ page: i + 1, text: txt });
              continue;
            }
          }
        } catch (_) {}
      }
      if (pageTexts.length > 0) {
        onProgress(100, 'اكتملت القراءة البصرية الفائقة!');
        return pageTexts;
      }
    }

    if (!window.Tesseract) {
      throw new Error('مكتبة OCR (Tesseract.js) غير متاحة حاليًا بسبب عدم توفر الإنترنت. يمكنك لصق النص يدويًا في مربع المراجعة.');
    }

    const pageTexts = [];
    for (let i = 0; i < this.pages.length; i++) {
      onProgress(Math.round((i / this.pages.length) * 100), `جارٍ قراءة الصفحة ${i + 1} من ${this.pages.length}...`);
      const res = await window.Tesseract.recognize(this.pages[i].processedDataUrl, 'ara+eng', {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            const pct = Math.round(((i + m.progress) / this.pages.length) * 100);
            onProgress(pct, `جارٍ استخراج النص من صفحة ${i + 1} (${Math.round(m.progress * 100)}%)`);
          }
        }
      });
      const cleaned = (res?.data?.text || '').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
      pageTexts.push({ page: i + 1, text: cleaned });
    }
    onProgress(100, 'اكتمل استخراج النص!');
    return pageTexts;
  }
}

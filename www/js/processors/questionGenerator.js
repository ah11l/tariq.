function detectArabicText(text) {
  const arCount = (String(text || '').match(/[\u0600-\u06FF]/g) || []).length;
  const enCount = (String(text || '').match(/[a-zA-Z]/g) || []).length;
  return arCount >= 8 && arCount >= enCount * 0.25;
}

function buildAiQuestionPrompt(combinedText, targetCount, difficulty, isArabicDoc = true) {
  if (!isArabicDoc) {
    return `You are an expert teacher and exam designer. The following text was extracted from an English textbook page, study sheet, or quiz.
Task: Extract or create ${targetCount} real multiple-choice educational questions at (${difficulty}) difficulty in clear, natural English matching the source material.

Strict rules:
1. Completely ignore administrative headers/metadata (student name, school name, teacher name, date, grade/class, page number, score, publisher).
2. If the text already contains quiz/exercise questions, extract the real academic questions first with accurate answers.
3. If the text is a lesson or notes, create comprehension questions testing key concepts, definitions, formulas, causes, or examples.
4. Keep the correct answer and 2 distractors concise (1 to 4 words max per option) so they fit cleanly on in-game answer gates.
5. Set "sourceLabel" to the topic or page number (e.g. "Page 1" or "Biology").

Return ONLY a valid JSON array with no extra text:
[{"question":"...","correct":"...","distractors":["...","..."],"sourceLabel":"Page 1"}]

Text:
${combinedText.slice(0, 12000)}`;
  }
  return `أنت معلم ومصمم اختبارات محترف. النص التالي مستخرج من صفحة كتاب دراسي أو ورقة اختبار/واجب.
المطلوب: استخراج أو صياغة ${targetCount} أسئلة تعليمية حقيقية بصيغة اختيار من متعدد بمستوى (${difficulty}) باللغة العربية الفصحى السليمة.

قواعد صارمة (ممنوع مخالفتها):
1. تجاهل تمامًا أي بيانات إدارية أو ترويسات: ممنوع منعًا باتًا عمل أسئلة عن (اسم الطالب، اسم المدرسة، اسم المعلم، التاريخ، الصف/الفصل، اسم الوزارة أو الدولة في الترويسة، رقم الصفحة، الدرجة المكتوبة بالقلم الأحمر مثل 10/10، رقم الطبعة، دار النشر).
2. إذا كانت الورقة تحتوي على أسئلة اختبار أو تمارين جاهزة: استخرج الأسئلة العلمية/الدراسية الحقيقية أولًا مع خياراتها الصحيحة (وتحقق من صحة الإجابة علميًا ولا تعتمد على خطأ الطالب إن وُجد).
3. إذا كانت الصفحة درسًا من كتاب (شرح، قواعد، علوم، تاريخ، رياضيات): اصنع أسئلة فهم واستيعاب حقيقية تختبر المفاهيم، التعريفات، القوانين، الأسباب، أو الأمثلة داخل الدرس.
4. إذا كان عدد الأسئلة الحقيقية في الورقة أقل من ${targetCount}: لا تملأ الباقي بأسئلة تافهة أو من الترويسة! بل أضف أسئلة تعليمية إضافية مرتبطة بنفس المادة والموضوع ومستوى الدرس لتكملة العدد.
5. اجعل الإجابة الصحيحة والمشتتين قصارًا ومناسبين للعرض داخل لوحة في اللعبة (1 إلى 4 كلمات كحد أقصى لكل خيار)، مع مشتتين منطقيين قريبين من الموضوع ومختلفين بوضوح عن الإجابة الصحيحة.
6. اجعل "sourceLabel" يعبر عن اسم الدرس أو رقم الصفحة (مثل: "صفحة 1" أو "درس العلوم") وليس "رأس الاختبار".

أرجع JSON فقط بصيغة مصفوفة كائنات بدون أي نص إضافي:
[{"question":"...","correct":"...","distractors":["...","..."],"sourceLabel":"صفحة 1"}]

النص:
${combinedText.slice(0, 12000)}`;
}

function safeParseAiQuestions(rawText) {
  let clean = String(rawText || '').trim()
    .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(clean);
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.questions)) return parsed.questions;
  return [];
}

// منظف النصوص الذكي + محلل أسئلة الاختبارات والكتب باللغة العربية

const STOP_WORDS_AR = new Set([
  'في', 'من', 'على', 'إلى', 'عن', 'مع', 'هذا', 'هذه', 'ذلك', 'تلك', 'التي', 'الذي',
  'الذين', 'أن', 'إن', 'كان', 'كانت', 'يكون', 'تكون', 'هو', 'هي', 'هم', 'كما', 'أو',
  'ثم', 'بل', 'لكن', 'قد', 'لقد', 'بين', 'عند', 'منذ', 'حيث', 'كل', 'بعض', 'غير',
  'أكثر', 'أقل', 'ما', 'لا', 'لم', 'لن', 'إذا', 'إذ', 'حول', 'خلال', 'بعد', 'قبل',
  'اختر', 'الإجابة', 'الصحيحة', 'السؤال', 'الأول', 'الثاني', 'الثالث', 'المادة', 'الصف',
  'الفصل', 'الزمن', 'دقيقة', 'وزارة', 'التعليم', 'المملكة', 'العربية', 'السعودية',
  'the', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'of', 'and', 'or', 'for', 'with',
  'that', 'this', 'these', 'those', 'from', 'into', 'about', 'what', 'which', 'when', 'where',
  'have', 'has', 'had', 'will', 'would', 'can', 'could', 'should', 'than', 'then', 'they', 'them', 'their'
]);

/**
 * تنظيف ذكي لنص الـ OCR وإزالة التشويش والحروف الأجنبية المكسورة وتحسين الإملاء والترقيم
 */
export function smartCleanOcrText(raw) {
  if (!raw) return '';
  let text = String(raw).normalize('NFKC');

  // تحويل الأرقام الهندية إلى أرقام عربية موحدة لسهولة الحساب والقراءة
  const hindiDigits = '٠١٢٣٤٥٦٧٨٩';
  text = text.replace(/[٠-٩]/g, d => String(hindiDigits.indexOf(d)));

  // إزالة الرموز العشوائية الناتجة عن الجداول والخطوط في الصور
  text = text.replace(/[|¦_~`^•●▪■◆«»""''=<>\\/\[\]{}©®™°]+/g, ' ');

  // في النصوص العربية: إزالة الشوائب اللاتينية القصيرة المكسورة مثل "pul cll TF I-foe =e"
  const hasArabic = /[\u0600-\u06FF]/.test(text);
  if (hasArabic) {
    text = text.replace(/\b[a-zA-Z]{1,4}\b/g, (m) => {
      // الإبقاء على الرموز العلمية الشائعة فقط
      if (/^(H2O|CO2|O2|PDF|cm|km|kg|ml|m|x|y)$/i.test(m)) return m;
      return ' ';
    });
  }

  // إزالة الشوائب المتكررة غير الطبيعية فقط دون حذف أي حرف عربي صحيح
  text = text.replace(/([\u0600-\u06FF])\1{3,}/g, '$1');

  // إصلاح مسافات علامات الترقيم
  text = text
    .replace(/\s+([؟!.,،؛:])/g, '$1')
    .replace(/([؟!.,،؛:])(?=[^\s\d])/g, '$1 ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();

  return text;
}

function cleanSentence(s) {
  return smartCleanOcrText(s).replace(/^[0-9]+[\-.)]\s*/, '').trim();
}

function tokenizeKeywords(text) {
  const words = text
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 3 && !STOP_WORDS_AR.has(w.toLowerCase()));
  return [...new Set(words)];
}

function makeNumericDistractors(numStr, isArabicDoc = true) {
  const n = parseFloat(numStr);
  if (Number.isNaN(n)) return isArabicDoc ? ['غير ذلك', 'لا ينطبق'] : ['Other', 'N/A'];
  const isInt = Number.isInteger(n);
  const offsets = n >= 100 ? [-10, 10, -25, 25] : n >= 10 ? [-2, 3, -4, 5] : [-1, 2, 3];
  const set = new Set();
  for (const off of offsets) {
    const candidate = n + off;
    if (candidate >= 0 && candidate !== n) {
      set.add(isInt ? String(Math.round(candidate)) : candidate.toFixed(1));
    }
    if (set.size >= 2) break;
  }
  while (set.size < 2) set.add(String(Math.round(n + set.size + 4)));
  return [...set];
}

function pickDistractors(correct, allKeywords, isArabicDoc = true) {
  if (/^\d+(\.\d+)?$/.test(correct)) return makeNumericDistractors(correct, isArabicDoc);
  const candidates = allKeywords.filter(k =>
    k !== correct &&
    !correct.includes(k) &&
    !k.includes(correct) &&
    Math.abs(k.length - correct.length) <= 8
  );
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const picked = candidates.slice(0, 2);
  const fallbacks = isArabicDoc
    ? ['مفهوم آخر', 'خيار مختلف', 'غير ذلك']
    : ['Another concept', 'Different option', 'None of above'];
  while (picked.length < 2) {
    const fb = fallbacks[picked.length];
    if (fb !== correct && !picked.includes(fb)) picked.push(fb);
    else picked.push(isArabicDoc ? `إجابة ${picked.length + 1}` : `Option ${picked.length + 1}`);
  }
  return picked;
}

/**
 * استخراج الأسئلة الحقيقية الموجودة أصلًا في أوراق الاختبار والكتب (أو صياغة أسئلة مرتبة من الفقرات)
 */
export async function generateQuestionsFromText(inputPages, targetCount = 10, difficulty = 'medium', customEndpoint = '', geminiApiKey = '') {
  const rawPages = Array.isArray(inputPages)
    ? inputPages
    : [{ page: 1, text: String(inputPages || '') }];

  const pages = rawPages.map(p => ({ page: p.page || 1, text: smartCleanOcrText(p.text) }));
  const combinedText = pages.map(p => p.text).join('\n').trim();

  if (combinedText.length < 18) {
    throw new Error('النص المستخرج قصير جدًا لتوليد أسئلة. أضف نصًا أو صفحات أوضح.');
  }

  const isArabicDoc = detectArabicText(combinedText);

  // إذا أدخل المستخدم مفتاح Gemini الخاص به في الإعدادات: تصحيح إملائي وفهم ذكي للسؤال والجواب
  if (geminiApiKey && geminiApiKey.length > 10) {
    try {
      const prompt = buildAiQuestionPrompt(combinedText, targetCount, difficulty, isArabicDoc);
      const gResp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.12 }
        })
      });
      if (gResp.ok) {
        const gData = await gResp.json();
        const txt = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = safeParseAiQuestions(txt);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, targetCount).map((item, idx) => ({
            id: `ai_${idx}`,
            question: String(item.question || '').trim(),
            correct: String(item.correct || '').trim(),
            distractors: Array.isArray(item.distractors) ? item.distractors.slice(0, 2).map(String) : ['خيار 1', 'خيار 2'],
            sourceLabel: item.sourceLabel || 'ذكاء اصطناعي',
            difficulty
          }));
        }
      }
    } catch (_) {}
  }

  // استخدام خادم ذكاء اصطناعي خارجي آمن (Cloudflare Worker) عند توفره
  if (customEndpoint && customEndpoint.startsWith('http')) {
    const prompt = buildAiQuestionPrompt(combinedText, targetCount, difficulty, isArabicDoc);
    try {
      const resp = await fetch(customEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.12 }
        })
      });
      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        window.__LAST_AI_GEN_ERR__ = `خطأ من خادم الذكاء الاصطناعي (HTTP ${resp.status}): ${errBody.slice(0, 140)}`;
      } else {
        const data = await resp.json();
        if (Array.isArray(data.questions) && data.questions.length > 0) {
          window.__LAST_AI_GEN_ERR__ = '';
          return data.questions.slice(0, targetCount);
        }
        const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = safeParseAiQuestions(txt);
        if (Array.isArray(parsed) && parsed.length > 0) {
          window.__LAST_AI_GEN_ERR__ = '';
          return parsed.slice(0, targetCount).map((item, idx) => ({
            id: `ai_${idx}`,
            question: String(item.question || '').trim(),
            correct: String(item.correct || '').trim(),
            distractors: Array.isArray(item.distractors) ? item.distractors.slice(0, 2).map(String) : ['خيار 1', 'خيار 2'],
            sourceLabel: item.sourceLabel || 'ذكاء اصطناعي',
            difficulty
          }));
        }
        window.__LAST_AI_GEN_ERR__ = 'لم يُرجع Gemini أسئلة صالحة من النص.';
      }
    } catch (err) {
      window.__LAST_AI_GEN_ERR__ = `تعذر الاتصال بخادم الذكاء الاصطناعي (${err.message || 'خطأ شبكة'}).`;
    }
  }

  const allKeywords = tokenizeKeywords(combinedText);
  const generated = [];
  const usedQuestions = new Set();

  // المرحلة 1: استخراج أسئلة الاختبارات المباشرة (عربي ؟ أو إنجليزي ?)
  for (const p of pages) {
    const arQs = p.text.match(/(?:ما|كم|أين|متى|من|لماذا|كيف|أي|علل|احسب|أوجد)[^.!؟\n]{8,140}\؟/g) || [];
    const enQs = p.text.match(/(?:What|Which|Who|Where|When|Why|How|Calculate|Find|Define|Name|Is|Are|Do|Does)[^.!?\n]{8,140}\?/gi) || [];
    const explicitQs = [...arQs, ...enQs];
    for (const rawQ of explicitQs) {
      if (generated.length >= targetCount) break;
      const qClean = cleanSentence(rawQ);
      if (qClean.length < 14 || usedQuestions.has(qClean)) continue;

      const numInQ = qClean.match(/\b(\d{1,5}(?:\.\d+)?)\b/);
      const kwInQ = tokenizeKeywords(qClean);
      const ans = numInQ ? numInQ[1] : (kwInQ[kwInQ.length - 1] || allKeywords[0]);
      if (!ans) continue;

      usedQuestions.add(qClean);
      generated.push({
        id: `exam_${generated.length}`,
        question: qClean,
        correct: ans,
        distractors: pickDistractors(ans, allKeywords, isArabicDoc),
        sourceLabel: isArabicDoc ? `صفحة ${p.page}` : `Page ${p.page}`,
        difficulty
      });
    }
  }

  // المرحلة 2: استخراج الجمل الإخبارية المرتبة من الكتاب أو الورقة
  const sentenceEntries = [];
  for (const p of pages) {
    const chunks = p.text
      .split(/[\n.!؟؛،]+/)
      .map(cleanSentence)
      .filter(s => s.length >= 14 && !/^(المملكة|وزارة|المادة|الصف|الفصل|الزمن|الاسم|التاريخ|مدرسة|الدرجة|التوقيع|ممتاز|اختبار مادة|اختر الإجابة)/.test(s));

    for (const chunk of chunks) {
      const words = chunk.split(/\s+/);
      if (words.length > 24) {
        for (let k = 0; k < words.length; k += 15) {
          const slice = words.slice(k, k + 17);
          if (slice.length >= 4) sentenceEntries.push({ page: p.page, text: slice.join(' '), words: slice });
        }
      } else if (words.length >= 4 && words.filter(w => w.length >= 3).length >= 3) {
        sentenceEntries.push({ page: p.page, text: chunk, words });
      }
    }
  }

  const scored = sentenceEntries.map(entry => {
    const hasDef = /(?:هو|هي|يُعد|تُعد|يُسمى|تُسمى|تعرف|يعرف|عبارة عن|is a|are|means)/.test(entry.text);
    const hasNum = /\d+/.test(entry.text);
    return { ...entry, score: entry.words.length + (hasDef ? 12 : 0) + (hasNum ? 8 : 0) };
  });

  if (difficulty === 'easy') scored.sort((a, b) => a.words.length - b.words.length);
  else if (difficulty === 'hard') scored.sort((a, b) => b.score - a.score);

  let idx = 0;
  let guard = 0;
  while (generated.length < targetCount && scored.length > 0 && guard < scored.length * 4) {
    guard++;
    const entry = scored[idx % scored.length];
    idx++;
    const sentence = entry.text;
    const words = entry.words;

    const defMatch = sentence.match(/^(.{3,45}?)\s+(?:هو|هي|يُسمى|تُسمى|يُعرف بأنه|تُعرف بأنها|عبارة عن|is defined as|is known as|refers to|means|is a|are)\s+(.{4,80})$/i);
    if (defMatch && !usedQuestions.has(`def:${defMatch[1]}`)) {
      const subject = defMatch[1].trim();
      const predWords = defMatch[2].trim().split(/\s+/);
      if (predWords.length >= 1 && subject.length >= 4 && !STOP_WORDS_AR.has(subject.toLowerCase()) && subject.split(/\s+/).length <= 5) {
        const answer = predWords.slice(0, 3).join(' ');
        usedQuestions.add(`def:${subject}`);
        generated.push({
          id: `doc_${generated.length}`,
          question: isArabicDoc
            ? `بحسب النص، ما المقصود بـ «${subject}»؟`
            : `According to the text, what is "${subject}"?`,
          correct: answer,
          distractors: pickDistractors(answer, allKeywords, isArabicDoc),
          sourceLabel: isArabicDoc ? `صفحة ${entry.page}` : `Page ${entry.page}`,
          difficulty
        });
        continue;
      }
    }

    const numMatch = sentence.match(/\b(\d{1,5}(?:\.\d+)?)\b/);
    if (numMatch && !usedQuestions.has(`num:${sentence}`)) {
      const numVal = numMatch[1];
      const blanked = sentence.replace(numVal, '......');
      const shortBlanked = blanked.length > 180 ? blanked.slice(0, 180).replace(/\s+\S*$/, '') + '...' : blanked;
      usedQuestions.add(`num:${sentence}`);
      generated.push({
        id: `doc_${generated.length}`,
        question: isArabicDoc
          ? `أكمل القيمة الناقصة من النص: «${shortBlanked}»`
          : `Fill in the missing value: "${shortBlanked}"`,
        correct: numVal,
        distractors: makeNumericDistractors(numVal, isArabicDoc),
        sourceLabel: isArabicDoc ? `صفحة ${entry.page}` : `Page ${entry.page}`,
        difficulty
      });
      continue;
    }

    const candidates = words
      .map((w, wi) => ({ w: w.replace(/[^\u0600-\u06FFa-zA-Z0-9]/g, ''), wi }))
      .filter(item => item.w.length >= 4 && !STOP_WORDS_AR.has(item.w.toLowerCase()));

    if (candidates.length > 0) {
      const chosen = candidates[(guard + candidates.length) % candidates.length];
      const cloned = [...words];
      cloned[chosen.wi] = '......';
      let qBody = cloned.join(' ');
      if (qBody.length > 180) qBody = qBody.slice(0, 180).replace(/\s+\S*$/, '') + '...';
      const qKey = `cloze:${chosen.w}:${entry.page}`;
      if (!usedQuestions.has(qKey)) {
        usedQuestions.add(qKey);
        generated.push({
          id: `doc_${generated.length}`,
          question: isArabicDoc
            ? `اختر الكلمة المناسبة لإكمال العبارة: «${qBody}»`
            : `Choose the word that completes: "${qBody}"`,
          correct: chosen.w,
          distractors: pickDistractors(chosen.w, allKeywords, isArabicDoc),
          sourceLabel: isArabicDoc ? `صفحة ${entry.page}` : `Page ${entry.page}`,
          difficulty
        });
      }
    }
  }

  if (generated.length === 0) {
    throw new Error('تعذر استخراج أسئلة واضحة من النص. راجع النص المستخرج واحذف الرموز غير المفهومة.');
  }
  return generated;
}

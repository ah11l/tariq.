// بنك الأسئلة العامة المدمج (يعمل دون اتصال بالإنترنت - 75 سؤالًا متنوعًا)
export const GENERAL_QUESTIONS = [
  // === الجغرافيا ===
  { q: 'ما هي عاصمة المملكة العربية السعودية؟', correct: 'الرياض', distractors: ['جدة', 'الدمام'], category: 'جغرافيا', difficulty: 'easy' },
  { q: 'ما هو أطول نهر في العالم؟', correct: 'نهر النيل', distractors: ['نهر الأمازون', 'نهر الفرات'], category: 'جغرافيا', difficulty: 'easy' },
  { q: 'في أي قارة تقع دولة البرازيل؟', correct: 'أمريكا الجنوبية', distractors: ['أوروبا', 'أفريقيا'], category: 'جغرافيا', difficulty: 'easy' },
  { q: 'ما هي أكبر قارة في العالم من حيث المساحة؟', correct: 'آسيا', distractors: ['أفريقيا', 'أمريكا الشمالية'], category: 'جغرافيا', difficulty: 'easy' },
  { q: 'ما اسم المضيق الذي يفصل بين قارة آسيا وقارة أمريكا الشمالية؟', correct: 'مضيق بيرينغ', distractors: ['مضيق جبل طارق', 'مضيق هرمز'], category: 'جغرافيا', difficulty: 'hard' },
  { q: 'ما هي عاصمة دولة اليابان؟', correct: 'طوكيو', distractors: ['كيوتو', 'أوساكا'], category: 'جغرافيا', difficulty: 'easy' },
  { q: 'ما هو أكبر محيط على وجه الأرض؟', correct: 'المحيط الهادئ', distractors: ['المحيط الأطلسي', 'المحيط الهندي'], category: 'جغرافيا', difficulty: 'easy' },
  { q: 'ما هي أعلى قمة جبلية في العالم؟', correct: 'قمة إيفرست', distractors: ['قمة كليمنجارو', 'قمة مونت بلانك'], category: 'جغرافيا', difficulty: 'easy' },
  { q: 'ما هي الدولة العربية التي تُعرف باسم «أرض الكنانة»؟', correct: 'مصر', distractors: ['السودان', 'العراق'], category: 'جغرافيا', difficulty: 'medium' },
  { q: 'ما هي عاصمة سلطنة عُمان؟', correct: 'مسقط', distractors: ['صلالة', 'صحار'], category: 'جغرافيا', difficulty: 'easy' },
  { q: 'أي بحر يقع بين قارة أوروبا وقارة أفريقيا؟', correct: 'البحر المتوسط', distractors: ['البحر الأحمر', 'بحر العرب'], category: 'جغرافيا', difficulty: 'easy' },
  { q: 'ما هي أصغر دولة في العالم من حيث المساحة؟', correct: 'الفاتيكان', distractors: ['موناكو', 'البحرين'], category: 'جغرافيا', difficulty: 'medium' },
  { q: 'ما اسم الصحراء الكبرى الواقعة في شمال أفريقيا؟', correct: 'الصحراء الكبرى', distractors: ['صحراء غوبي', 'صحراء أتاكاما'], category: 'جغرافيا', difficulty: 'medium' },

  // === العلوم ===
  { q: 'ما هو الكوكب الأقرب إلى الشمس؟', correct: 'عطارد', distractors: ['الزهرة', 'المريخ'], category: 'علوم', difficulty: 'easy' },
  { q: 'ما هو الغاز الذي تتنفسه الكائنات الحية للبقاء على قيد الحياة؟', correct: 'الأكسجين', distractors: ['النيتروجين', 'ثاني أكسيد الكربون'], category: 'علوم', difficulty: 'easy' },
  { q: 'كم عدد أسنان الإنسان البالغ الطبيعية؟', correct: '32 سنًا', distractors: ['28 سنًا', '36 سنًا'], category: 'علوم', difficulty: 'medium' },
  { q: 'ما هو الرمز الكيميائي للماء؟', correct: 'H₂O', distractors: ['CO₂', 'O₂'], category: 'علوم', difficulty: 'easy' },
  { q: 'ما هو أكبر عضو في جسم الإنسان؟', correct: 'الجلد', distractors: ['الكبد', 'الرئتان'], category: 'علوم', difficulty: 'medium' },
  { q: 'أي كوكب يُعرف باسم «الكوكب الأحمر»؟', correct: 'المريخ', distractors: ['المشتري', 'زحل'], category: 'علوم', difficulty: 'easy' },
  { q: 'ما هي الوحدة الأساسية لقياس شدة التيار الكهربائي؟', correct: 'الأمبير', distractors: ['الفولت', 'الواط'], category: 'علوم', difficulty: 'medium' },
  { q: 'ما هو أسرع حيوان بري في العالم؟', correct: 'الفهد', distractors: ['الأسد', 'الغزال'], category: 'علوم', difficulty: 'easy' },
  { q: 'كم عدد قلوب الأخطبوط؟', correct: '3 قلوب', distractors: ['قلب واحد', 'قلبان'], category: 'علوم', difficulty: 'hard' },
  { q: 'ما هو المعدن السائل في درجة حرارة الغرفة؟', correct: 'الزئبق', distractors: ['الألمنيوم', 'النحاس'], category: 'علوم', difficulty: 'medium' },
  { q: 'ما هي العملية التي يصنع بها النبات غذاءه باستخدام ضوء الشمس؟', correct: 'البناء الضوئي', distractors: ['التنفس الخلوي', 'التبخر'], category: 'علوم', difficulty: 'easy' },
  { q: 'من هو العالم الذي اكتشف قانون الجاذبية الأرضية؟', correct: 'إسحاق نيوتن', distractors: ['ألبرت أينشتاين', 'توماس إديسون'], category: 'علوم', difficulty: 'easy' },
  { q: 'ما هو أشد العناصر الطبيعية صلابة؟', correct: 'الألماس', distractors: ['الحديد', 'الكوارتز'], category: 'علوم', difficulty: 'easy' },
  { q: 'ما هو الجزء المسؤول عن ضخ الدم في جسم الإنسان؟', correct: 'القلب', distractors: ['الكلى', 'المعدة'], category: 'علوم', difficulty: 'easy' },
  { q: 'كم كوكبًا في المجموعة الشمسية؟', correct: '8 كواكب', distractors: ['9 كواكب', '7 كواكب'], category: 'علوم', difficulty: 'easy' },
  { q: 'ما اسم الفيتامين الذي نحصل عليه بشكل أساسي من أشعة الشمس؟', correct: 'فيتامين D', distractors: ['فيتامين C', 'فيتامين A'], category: 'علوم', difficulty: 'medium' },

  // === الرياضيات ===
  { q: 'كم يساوي ناتج ضرب 8 × 7؟', correct: '56', distractors: ['54', '64'], category: 'رياضيات', difficulty: 'easy' },
  { q: 'كم درجة في مجموع زوايا المثلث الداخلية؟', correct: '180 درجة', distractors: ['360 درجة', '90 درجة'], category: 'رياضيات', difficulty: 'easy' },
  { q: 'ما هو الجذر التربيعي للعدد 144؟', correct: '12', distractors: ['14', '11'], category: 'رياضيات', difficulty: 'medium' },
  { q: 'كم عدد أضلاع الشكل السداسي؟', correct: '6 أضلاع', distractors: ['5 أضلاع', '8 أضلاع'], category: 'رياضيات', difficulty: 'easy' },
  { q: 'ما هو العدد الأولي الوحيد الزوجي؟', correct: '2', distractors: ['4', '6'], category: 'رياضيات', difficulty: 'medium' },
  { q: 'إذا كان محيط مربع يساوي 20 سم، فكم طول ضلعه؟', correct: '5 سم', distractors: ['4 سم', '10 سم'], category: 'رياضيات', difficulty: 'medium' },
  { q: 'كم يساوي 25% من العدد 200؟', correct: '50', distractors: ['40', '75'], category: 'رياضيات', difficulty: 'medium' },
  { q: 'ما هو ناتج قسمة 120 ÷ 6؟', correct: '20', distractors: ['15', '25'], category: 'رياضيات', difficulty: 'easy' },
  { q: 'كم يساوي 2 مرفوعًا للأس 5 (2⁵)؟', correct: '32', distractors: ['16', '64'], category: 'رياضيات', difficulty: 'hard' },
  { q: 'ما القيمة التقريبية للثابت الرياضي ط (π)؟', correct: '3.14', distractors: ['2.71', '1.61'], category: 'رياضيات', difficulty: 'medium' },
  { q: 'كم ثانية في 3 دقائق؟', correct: '180 ثانية', distractors: ['120 ثانية', '240 ثانية'], category: 'رياضيات', difficulty: 'easy' },
  { q: 'ما هو العدد الذي يلي 999 مباشرة؟', correct: '1000', distractors: ['1001', '990'], category: 'رياضيات', difficulty: 'easy' },

  // === التاريخ والحضارة ===
  { q: 'من هو مؤسس علم الجبر؟', correct: 'محمد بن موسى الخوارزمي', distractors: ['ابن سينا', 'البيروني'], category: 'تاريخ', difficulty: 'medium' },
  { q: 'ما اسم الكتاب الشهير الذي ألفه ابن سينا في الطب؟', correct: 'القانون في الطب', distractors: ['المقدمة', 'البيان والتبيين'], category: 'تاريخ', difficulty: 'hard' },
  { q: 'أين تقع مدينة البتراء الأثرية الوردية؟', correct: 'الأردن', distractors: ['سوريا', 'لبنان'], category: 'تاريخ', difficulty: 'easy' },
  { q: 'من هو العالم المسلم الذي أسس علم البصريات وشرح كيفية عمل العين؟', correct: 'الحسن بن الهيثم', distractors: ['جابر بن حيان', 'الفارابي'], category: 'تاريخ', difficulty: 'medium' },
  { q: 'في أي دولة بنى الفراعنة أهرامات الجيزة؟', correct: 'مصر', distractors: ['العراق', 'اليونان'], category: 'تاريخ', difficulty: 'easy' },
  { q: 'من هو مؤلف كتاب «المقدمة» في علم الاجتماع والتاريخ؟', correct: 'ابن خلدون', distractors: ['الجاحظ', 'ابن بطوطة'], category: 'تاريخ', difficulty: 'medium' },
  { q: 'ما اسم السفينة الشهيرة التي غرقت في المحيط الأطلسي عام 1912؟', correct: 'تيتانيك', distractors: ['أولمبيك', 'لوسيتانيا'], category: 'تاريخ', difficulty: 'easy' },
  { q: 'من هو الرحالة العربي الشهير الذي طاف العالم لمدة قاربت 30 عامًا؟', correct: 'ابن بطوطة', distractors: ['الإدريسي', 'المسعودي'], category: 'تاريخ', difficulty: 'medium' },
  { q: 'ما هي الحضارة التي اشتهرت بالكتابة المسمارية؟', correct: 'السومرية (بلاد الرافدين)', distractors: ['الفرعونية', 'الفينيقية'], category: 'تاريخ', difficulty: 'hard' },
  { q: 'من هو مخترع المصباح الكهربائي العملي؟', correct: 'توماس إديسون', distractors: ['غراهام بيل', 'جيمس واط'], category: 'تاريخ', difficulty: 'easy' },
  { q: 'من هو مخترع الهاتف؟', correct: 'ألكسندر غراهام بيل', distractors: ['نيكولا تيسلا', 'ماركوني'], category: 'تاريخ', difficulty: 'medium' },

  // === اللغة العربية ===
  { q: 'كم عدد حروف اللغة العربية؟', correct: '28 حرفًا', distractors: ['26 حرفًا', '30 حرفًا'], category: 'لغة عربية', difficulty: 'easy' },
  { q: 'ما هو جمع كلمة «دليل»؟', correct: 'أدلة', distractors: ['دلالات', 'دوال'], category: 'لغة عربية', difficulty: 'medium' },
  { q: 'ما هو مضاد كلمة «شجاع»؟', correct: 'جبان', distractors: ['قوي', 'كريم'], category: 'لغة عربية', difficulty: 'easy' },
  { q: 'أي من الكلمات التالية تُعد اسمًا موصولًا؟', correct: 'الذي', distractors: ['هذا', 'أين'], category: 'لغة عربية', difficulty: 'medium' },
  { q: 'ما هي علامة رفع الفاعل المفرد في اللغة العربية؟', correct: 'الضمة', distractors: ['الفتحة', 'الكسرة'], category: 'لغة عربية', difficulty: 'easy' },
  { q: 'ما هو مفرد كلمة «علماء»؟', correct: 'عالم', distractors: ['معلوم', 'عليم'], category: 'لغة عربية', difficulty: 'easy' },
  { q: 'ما اسم البحر الشعري الذي يُعد من أشهر بحور الشعر العربي؟', correct: 'البحر الطويل', distractors: ['البحر العميق', 'البحر الواسع'], category: 'لغة عربية', difficulty: 'hard' },
  { q: 'من لُقّب بـ «أمير الشعراء»؟', correct: 'أحمد شوقي', distractors: ['حافظ إبراهيم', 'المتنبي'], category: 'لغة عربية', difficulty: 'medium' },
  { q: 'ما هي الكلمة التي تعني «شدة البرد»؟', correct: 'الزمهرير', distractors: ['القيظ', 'الهجير'], category: 'لغة عربية', difficulty: 'hard' },
  { q: 'كم عدد الحركات الأصلية في اللغة العربية؟', correct: '3 حركات', distractors: ['4 حركات', '5 حركات'], category: 'لغة عربية', difficulty: 'medium' },

  // === الثقافة العامة والتقنية ===
  { q: 'كم عدد أيام السنة الكبيسة؟', correct: '366 يومًا', distractors: ['365 يومًا', '364 يومًا'], category: 'ثقافة عامة', difficulty: 'easy' },
  { q: 'كم لونًا في قوس قزح؟', correct: '7 ألوان', distractors: ['5 ألوان', '8 ألوان'], category: 'ثقافة عامة', difficulty: 'easy' },
  { q: 'ما هي اللغة الأكثر استخدامًا لبرمجة صفحات الويب التفاعلية في المتصفح؟', correct: 'JavaScript', distractors: ['SQL', 'Assembly'], category: 'تقنية', difficulty: 'medium' },
  { q: 'ماذا يعني اختصار PDF؟', correct: 'صيغة المستندات المحمولة', distractors: ['ملف بيانات شخصي', 'برنامج تصميم ملفات'], category: 'تقنية', difficulty: 'hard' },
  { q: 'كم دقيقة في الساعة الواحدة؟', correct: '60 دقيقة', distractors: ['50 دقيقة', '100 دقيقة'], category: 'ثقافة عامة', difficulty: 'easy' },
  { q: 'ما اسم أكبر طائر في العالم لا يستطيع الطيران؟', correct: 'النعامة', distractors: ['البطريق', 'النسر'], category: 'ثقافة عامة', difficulty: 'easy' },
  { q: 'ما هي العملة الرسمية لدولة الإمارات العربية المتحدة؟', correct: 'الدرهم', distractors: ['الريال', 'الدينار'], category: 'ثقافة عامة', difficulty: 'easy' },
  { q: 'أي شهر ميلادي يأتي مباشرة بعد شهر سبتمبر؟', correct: 'أكتوبر', distractors: ['أغسطس', 'نوفمبر'], category: 'ثقافة عامة', difficulty: 'easy' },
  { q: 'كم عدد لاعبي فريق كرة القدم الأساسيين داخل الملعب؟', correct: '11 لاعبًا', distractors: ['9 لاعبين', '12 لاعبًا'], category: 'ثقافة عامة', difficulty: 'easy' },
  { q: 'ما هي القارة التي لا يسكنها بشر بشكل دائم؟', correct: 'القارة القطبية الجنوبية', distractors: ['أستراليا', 'أفريقيا'], category: 'ثقافة عامة', difficulty: 'medium' },
  { q: 'ما هو أصلب جزء في جسم الإنسان؟', correct: 'مينا الأسنان', distractors: ['عظم الفخذ', 'الجمجمة'], category: 'ثقافة عامة', difficulty: 'hard' },
  { q: 'كم عدد أضلاع المثلث؟', correct: '3 أضلاع', distractors: ['4 أضلاع', '5 أضلاع'], category: 'ثقافة عامة', difficulty: 'easy' },
  { q: 'ما هي فاكهة التمر التي تشتهر بها الواحات العربية؟', correct: 'ثمرة النخيل', distractors: ['ثمرة الزيتون', 'ثمرة التين'], category: 'ثقافة عامة', difficulty: 'easy' }
];

/**
 * اختيار مجموعة أسئلة بدون تكرار حسب العدد والصعوبة المطلوبة
 */

export const GENERAL_QUESTIONS_EN = [
  // === Geography ===
  { q: 'What is the capital city of Saudi Arabia?', correct: 'Riyadh', distractors: ['Jeddah', 'Dammam'], category: 'Geography', difficulty: 'easy' },
  { q: 'Which is the longest river in the world?', correct: 'Nile River', distractors: ['Amazon River', 'Euphrates'], category: 'Geography', difficulty: 'easy' },
  { q: 'On which continent is Brazil located?', correct: 'South America', distractors: ['Europe', 'Africa'], category: 'Geography', difficulty: 'easy' },
  { q: 'Which is the largest continent by area?', correct: 'Asia', distractors: ['Africa', 'North America'], category: 'Geography', difficulty: 'easy' },
  { q: 'What is the capital city of Japan?', correct: 'Tokyo', distractors: ['Kyoto', 'Osaka'], category: 'Geography', difficulty: 'easy' },
  { q: 'Which is the largest ocean on Earth?', correct: 'Pacific Ocean', distractors: ['Atlantic Ocean', 'Indian Ocean'], category: 'Geography', difficulty: 'easy' },
  { q: 'What is the highest mountain peak in the world?', correct: 'Mount Everest', distractors: ['Kilimanjaro', 'Mont Blanc'], category: 'Geography', difficulty: 'easy' },
  { q: 'Which sea lies between Europe and Africa?', correct: 'Mediterranean', distractors: ['Red Sea', 'Arabian Sea'], category: 'Geography', difficulty: 'easy' },
  { q: 'What is the smallest country in the world?', correct: 'Vatican City', distractors: ['Monaco', 'Bahrain'], category: 'Geography', difficulty: 'medium' },
  { q: 'What is the capital of Oman?', correct: 'Muscat', distractors: ['Salalah', 'Sohar'], category: 'Geography', difficulty: 'easy' },

  // === Science ===
  { q: 'Which planet is closest to the Sun?', correct: 'Mercury', distractors: ['Venus', 'Mars'], category: 'Science', difficulty: 'easy' },
  { q: 'What is the chemical formula for water?', correct: 'H₂O', distractors: ['CO₂', 'O₂'], category: 'Science', difficulty: 'easy' },
  { q: 'What is the largest organ in the human body?', correct: 'Skin', distractors: ['Liver', 'Lungs'], category: 'Science', difficulty: 'medium' },
  { q: 'Which planet is known as the Red Planet?', correct: 'Mars', distractors: ['Jupiter', 'Saturn'], category: 'Science', difficulty: 'easy' },
  { q: 'What is the SI unit of electric current?', correct: 'Ampere', distractors: ['Volt', 'Watt'], category: 'Science', difficulty: 'medium' },
  { q: 'Which is the fastest land animal?', correct: 'Cheetah', distractors: ['Lion', 'Gazelle'], category: 'Science', difficulty: 'easy' },
  { q: 'How many hearts does an octopus have?', correct: '3 hearts', distractors: ['1 heart', '2 hearts'], category: 'Science', difficulty: 'hard' },
  { q: 'Which metal is liquid at room temperature?', correct: 'Mercury', distractors: ['Aluminum', 'Copper'], category: 'Science', difficulty: 'medium' },
  { q: 'How do plants make food using sunlight?', correct: 'Photosynthesis', distractors: ['Respiration', 'Evaporation'], category: 'Science', difficulty: 'easy' },
  { q: 'Who formulated the law of universal gravitation?', correct: 'Isaac Newton', distractors: ['Einstein', 'Edison'], category: 'Science', difficulty: 'easy' },
  { q: 'Which natural mineral is the hardest?', correct: 'Diamond', distractors: ['Iron', 'Quartz'], category: 'Science', difficulty: 'easy' },
  { q: 'How many planets are in our solar system?', correct: '8 planets', distractors: ['9 planets', '7 planets'], category: 'Science', difficulty: 'easy' },

  // === Math & Tech ===
  { q: 'What is the value of 12 × 12?', correct: '144', distractors: ['124', '156'], category: 'Math', difficulty: 'easy' },
  { q: 'How many degrees are in a right angle?', correct: '90°', distractors: ['45°', '180°'], category: 'Math', difficulty: 'easy' },
  { q: 'What does CPU stand for in computing?', correct: 'Central Processor', distractors: ['Hard Drive', 'RAM Memory'], category: 'Tech', difficulty: 'medium' },
  { q: 'How many bits make up one byte?', correct: '8 bits', distractors: ['4 bits', '16 bits'], category: 'Tech', difficulty: 'medium' },
  { q: 'What is the square root of 81?', correct: '9', distractors: ['8', '7'], category: 'Math', difficulty: 'easy' },
  { q: 'Which language styles web pages?', correct: 'CSS', distractors: ['SQL', 'Python'], category: 'Tech', difficulty: 'easy' },
  { q: 'What is the sum of angles in a triangle?', correct: '180°', distractors: ['360°', '90°'], category: 'Math', difficulty: 'easy' },
  { q: 'Which gas do humans breathe in to survive?', correct: 'Oxygen', distractors: ['Nitrogen', 'Carbon Dioxide'], category: 'Science', difficulty: 'easy' }
];

export function pickGeneralQuestions(count, difficulty = 'medium', lang = 'ar') {
  const shuffle = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // إعطاء أولوية للصعوبة المختارة، ثم إكمال الباقي من الصعوبات الأخرى لضمان عدم التكرار حتى 50 سؤالًا
  const bank = lang === 'en' ? GENERAL_QUESTIONS_EN : GENERAL_QUESTIONS;
  const primary = shuffle(bank.filter(q => q.difficulty === difficulty));
  const others = shuffle(bank.filter(q => q.difficulty !== difficulty));
  const pool = [...primary, ...others];

  const selected = [];
  for (let i = 0; i < count; i++) {
    const item = pool[i % pool.length];
    selected.push({
      id: `gen_${i}_${Math.random().toString(36).slice(2, 6)}`,
      question: item.q,
      correct: item.correct,
      distractors: [...item.distractors],
      sourceLabel: item.category,
      difficulty: item.difficulty
    });
  }
  return selected;
}

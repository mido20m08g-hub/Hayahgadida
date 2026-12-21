export interface HealthMilestone {
  id: string;
  minutes: number;
  labelEn: string;
  labelAr: string;
  descEn: string;
  descAr: string;
  timeframeEn: string;
  timeframeAr: string;
}

export const HEALTH_MILESTONES: HealthMilestone[] = [
  {
    id: 'm20',
    minutes: 20,
    timeframeEn: '20 minutes',
    timeframeAr: '20 دقيقة',
    labelEn: 'Heart rate & blood pressure settle',
    labelAr: 'استقرار نبض القلب وضغط الدم',
    descEn: 'Within minutes of your last cigarette, your pulse begins returning toward a calmer resting rhythm.',
    descAr: 'بعد دقائق من آخر سيجارة يبدأ نبض قلبك وضغط دمك في العودة إلى المعدل الطبيعي.',
  },
  {
    id: 'h8',
    minutes: 8 * 60,
    timeframeEn: '8 hours',
    timeframeAr: '8 ساعات',
    labelEn: 'Carbon monoxide levels fall by half',
    labelAr: 'انخفاض أول أكسيد الكربون للنصف',
    descEn: 'Blood oxygen starts climbing back toward healthy capacity, lifting sluggishness.',
    descAr: 'يرتفع مستوى الأكسجين في الدم تدريجياً وتتحسن حيوية الجسم.',
  },
  {
    id: 'h24',
    minutes: 24 * 60,
    timeframeEn: '24 hours',
    timeframeAr: '24 ساعة',
    labelEn: 'First full day clean',
    labelAr: 'إتمام أول يوم نظيف بالكامل',
    descEn: 'Carbon monoxide is largely cleared and your heart no longer strains against fresh nicotine spikes.',
    descAr: 'يتخلص الجسم من أغلب أول أكسيد الكربون ويخف العبء على القلب.',
  },
  {
    id: 'h48',
    minutes: 48 * 60,
    timeframeEn: '48 hours',
    timeframeAr: '48 ساعة',
    labelEn: 'Taste and smell awaken',
    labelAr: 'تحسن حاستي التذوق والشم',
    descEn: 'Nerve endings begin repairing. Food aromas and fresh air become noticeably clearer.',
    descAr: 'تبدأ النهايات العصبية في التجدد وتصبح الروائح والنكهات أوضح.',
  },
  {
    id: 'h72',
    minutes: 72 * 60,
    timeframeEn: '72 hours',
    timeframeAr: '72 ساعة',
    labelEn: 'Easier, deeper breathing',
    labelAr: 'تنفس أعمق وأكثر راحة',
    descEn: 'Bronchial tubes relax and nicotine leaves your bloodstream. Peak physical withdrawal starts easing.',
    descAr: 'ترتخي الشعب الهوائية ويغادر النيكوتين مجرى الدم وتبدأ الأعراض الحادة في التراجع.',
  },
  {
    id: 'w2',
    minutes: 14 * 24 * 60,
    timeframeEn: '2 weeks',
    timeframeAr: 'أسبوعان',
    labelEn: 'Stronger circulation & stamina',
    labelAr: 'تحسن الدورة الدموية واللياقة',
    descEn: 'Walking and climbing stairs feel lighter as blood flow improves throughout your body.',
    descAr: 'تصبح الحركة والمشي وصعود الدرج أخف مع تحسن تدفق الدم.',
  },
  {
    id: 'm1',
    minutes: 30 * 24 * 60,
    timeframeEn: '1 month',
    timeframeAr: 'شهر واحد',
    labelEn: 'Clearer skin & steady energy',
    labelAr: 'بشرة أنقى وطاقة مستقرة',
    descEn: 'Morning cough subsides for many and sleep quality deepens without nicotine restlessness.',
    descAr: 'يتراجع السعال الصباحي ويتحسن عمق وجودة النوم تدريجياً.',
  },
  {
    id: 'm3',
    minutes: 90 * 24 * 60,
    timeframeEn: '3 months',
    timeframeAr: '3 أشهر',
    labelEn: 'Measurable lung function gain',
    labelAr: 'تحسن ملموس في وظائف الرئة',
    descEn: 'Lung capacity improves significantly as cilia clear trapped residue more efficiently.',
    descAr: 'تتعافى أهداب الرئة لتعمل بكفاءة أعلى في تنقية مجرى التنفس.',
  },
  {
    id: 'm9',
    minutes: 270 * 24 * 60,
    timeframeEn: '9 months',
    timeframeAr: '9 أشهر',
    labelEn: 'Fewer sinus & chest irritations',
    labelAr: 'انخفاض التهابات الصدر والجيوب',
    descEn: 'Delicate airways regain resilience against colds and fatigue.',
    descAr: 'تستعيد الممرات الهوائية مرونتها ومقاومتها للإجهاد ونزلات البرد.',
  },
  {
    id: 'y1',
    minutes: 365 * 24 * 60,
    timeframeEn: '1 year',
    timeframeAr: 'سنة كاملة',
    labelEn: 'Heart disease risk drops sharply',
    labelAr: 'انخفاض كبير في مخاطر أمراض القلب',
    descEn: 'Your excess risk of coronary heart disease drops to roughly half that of a current smoker.',
    descAr: 'ينخفض خطر الإصابة بأمراض القلب التاجية إلى نحو النصف مقارنة بالمدخن.',
  },
  {
    id: 'y5',
    minutes: 5 * 365 * 24 * 60,
    timeframeEn: '5 years',
    timeframeAr: '5 سنوات',
    labelEn: 'Stroke risk approaches non-smoker baseline',
    labelAr: 'تراجع خطر السكتة الدماغية بشكل ملحوظ',
    descEn: 'Blood vessels recover flexibility and inflammation continues dropping.',
    descAr: 'تستعيد الأوعية الدموية مرونتها ويستمر انخفاض الالتهابات.',
  },
  {
    id: 'y10',
    minutes: 10 * 365 * 24 * 60,
    timeframeEn: '10 years',
    timeframeAr: '10 سنوات',
    labelEn: 'Major long-term protection',
    labelAr: 'حماية صحية طويلة المدى',
    descEn: 'Long-term risk of smoking-related lung illness falls dramatically compared to continuing.',
    descAr: 'تنخفض المخاطر الصحية طويلة المدى المرتبطة بالتدخين بدرجة كبيرة.',
  },
];

export interface TasbihPreset {
  id: string;
  arabic: string;
  transliteration: string;
  meaningEn: string;
  meaningAr: string;
  defaultTarget: number;
}

export const TASBIH_PRESETS: TasbihPreset[] = [
  { id: 'subhanallah', arabic: 'سُبْحَانَ اللَّهِ', transliteration: 'SubhanAllah', meaningEn: 'Glory be to Allah', meaningAr: 'تنزيه لله تعالى عن كل نقص', defaultTarget: 33 },
  { id: 'alhamdulillah', arabic: 'الْحَمْدُ لِلَّهِ', transliteration: 'Alhamdulillah', meaningEn: 'All praise is due to Allah', meaningAr: 'الشكر والثناء الكامل لله', defaultTarget: 33 },
  { id: 'allahuakbar', arabic: 'اللَّهُ أَكْبَرُ', transliteration: 'Allahu Akbar', meaningEn: 'Allah is the Greatest', meaningAr: 'الله أعظم من كل شيء', defaultTarget: 34 },
  { id: 'istighfar', arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ', transliteration: 'Astaghfirullah al-Azim', meaningEn: 'I seek forgiveness from Allah the Almighty', meaningAr: 'أطلب المغفرة من الله العظيم', defaultTarget: 100 },
  { id: 'tahlil', arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ', transliteration: 'La ilaha illallah wahdahu la sharika lah', meaningEn: 'None has the right to be worshipped except Allah alone', meaningAr: 'توحيد خالص لله لا شريك له', defaultTarget: 100 },
  { id: 'salawat', arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ', transliteration: 'Allahumma salli wa sallim ala nabiyyina Muhammad', meaningEn: 'O Allah, send peace and blessings upon our Prophet Muhammad', meaningAr: 'الصلاة والسلام على النبي محمد ﷺ', defaultTarget: 100 },
  { id: 'hawqala', arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', transliteration: 'La hawla wa la quwwata illa billah', meaningEn: 'There is no power nor strength except through Allah', meaningAr: 'استعانة كاملة بالله في الثبات والتغيير', defaultTarget: 33 },
];

export type DhikrCategory = 'morning' | 'evening' | 'afterPrayer' | 'strength';

export interface AdhkarItem {
  id: string;
  category: DhikrCategory;
  arabic: string;
  transliteration: string;
  meaningEn: string;
  meaningAr: string;
  reference: string;
  repeat: number;
}

export const ADHKAR_LIBRARY: AdhkarItem[] = [
  {
    id: 'm1',
    category: 'morning',
    arabic: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    transliteration: 'Asbahna wa asbahal-mulku lillah, walhamdulillah, la ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa ala kulli shay’in qadir.',
    meaningEn: 'We have reached the morning and at this very time all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone.',
    meaningAr: 'بداية يوم جديد باستحضار ملك الله وحمده وتوكّل كامل عليه.',
    reference: 'Sahih Muslim 2723',
    repeat: 1,
  },
  {
    id: 'm2',
    category: 'morning',
    arabic: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',
    transliteration: 'Allahumma bika asbahna, wa bika amsayna, wa bika nahya, wa bika namutu, wa ilaykan-nushur.',
    meaningEn: 'O Allah, by You we enter the morning, by You we enter the evening, by You we live and die, and to You is the resurrection.',
    meaningAr: 'إقرار بأن حياتنا وصباحنا ومساءنا كلّها بيد الله.',
    reference: 'Jami` at-Tirmidhi 3391',
    repeat: 1,
  },
  {
    id: 'm3',
    category: 'morning',
    arabic: 'حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
    transliteration: 'Hasbiyallahu la ilaha illa huwa, alayhi tawakkaltu wa huwa rabbul-arshil-azim.',
    meaningEn: 'Allah is sufficient for me; there is no deity except Him. On Him I have relied, and He is the Lord of the Great Throne.',
    meaningAr: 'كفاية الله وتوكّل يمنح القلب سكينة وثباتاً أمام التحديات.',
    reference: 'Quran 9:129',
    repeat: 7,
  },
  {
    id: 'e1',
    category: 'evening',
    arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    transliteration: 'Amsayna wa amsal-mulku lillah, walhamdulillah, la ilaha illallahu wahdahu la sharika lah.',
    meaningEn: 'We have reached the evening and all sovereignty belongs to Allah; all praise is for Allah alone.',
    meaningAr: 'استقبال المساء بالحمد والسكينة وتجديد النية.',
    reference: 'Sahih Muslim 2723',
    repeat: 1,
  },
  {
    id: 'e2',
    category: 'evening',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ',
    transliteration: 'Allahumma inni as’alukal-afwa wal-afiyata fid-dunya wal-akhirah.',
    meaningEn: 'O Allah, I ask You for forgiveness and well-being in this world and the Hereafter.',
    meaningAr: 'سؤال العافية التامة في الدين والبدن والقلب.',
    reference: 'Sunan Abi Dawud 5074',
    repeat: 1,
  },
  {
    id: 'ap1',
    category: 'afterPrayer',
    arabic: 'أَسْتَغْفِرُ اللَّهَ (ثَلَاثًا) اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    transliteration: 'Astaghfirullah (3x). Allahumma antas-salam wa minkas-salam, tabarakta ya dhal-jalali wal-ikram.',
    meaningEn: 'I seek Allah’s forgiveness (three times). O Allah, You are Peace and from You comes peace; blessed are You, O Possessor of majesty and honor.',
    meaningAr: 'ذكر مأثور عقب كل صلاة مفروضة يجلب الطمأنينة والبركة.',
    reference: 'Sahih Muslim 591',
    repeat: 1,
  },
  {
    id: 'ap2',
    category: 'afterPrayer',
    arabic: 'اللَّهُمَّ أَعِنِّي عَلَىٰ ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ',
    transliteration: 'Allahumma a’inni ala dhikrika, wa shukrika, wa husni ibadatik.',
    meaningEn: 'O Allah, help me to remember You, to give thanks to You, and to worship You in the best manner.',
    meaningAr: 'دعاء عظيم يطلب العون على الذكر والشكر وحسن العبادة.',
    reference: 'Sunan Abi Dawud 1522',
    repeat: 1,
  },
  {
    id: 'st1',
    category: 'strength',
    arabic: 'رَبَّنَا أَفْرِغْ عَلَيْنَا صَبْرًا وَثَبِّتْ أَقْدَامَنَا',
    transliteration: 'Rabbana afrigh alayna sabran wa thabbit aqdamana.',
    meaningEn: 'Our Lord, pour upon us patience and plant firmly our feet.',
    meaningAr: 'دعاء قرآني للثبات والصبر حين تشتد الرغبة أو الاختبار.',
    reference: 'Quran 2:250',
    repeat: 3,
  },
  {
    id: 'st2',
    category: 'strength',
    arabic: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْبُخْلِ، وَضَلَعِ الدَّيْنِ، وَغَلَبَةِ الرِّجَالِ',
    transliteration: 'Allahumma inni a’udhu bika minal-hammi wal-hazan, wal-ajzi wal-kasal, wal-jubni wal-bukhl, wa dala’id-dayn, wa ghalabatir-rijal.',
    meaningEn: 'O Allah, I seek refuge in You from worry and grief, helplessness and laziness, cowardice and stinginess, and the burden of debt.',
    meaningAr: 'دعاء شامل للاستعاذة من التوتر والعجز وثقل الديون.',
    reference: 'Sahih al-Bukhari 6369',
    repeat: 1,
  },
  {
    id: 'st3',
    category: 'strength',
    arabic: 'اللَّهُمَّ اغْنِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَبِفَضْلِكَ عَمَّنْ سِوَاكَ',
    transliteration: 'Allahummagh-nini bihalalika an haramik, wa bifadlika amman siwak.',
    meaningEn: 'O Allah, suffice me with what You have made lawful over what You have made unlawful, and enrich me by Your bounty from anyone other than You.',
    meaningAr: 'دعاء للغنى بالحلال والبعد عن كل ما يضر الجسد والقلب.',
    reference: 'Jami` at-Tirmidhi 3563',
    repeat: 3,
  },
];

export interface QuranVerse {
  id: string;
  surahEn: string;
  surahAr: string;
  reference: string;
  arabic: string;
  meaningEn: string;
  meaningAr: string;
  themeEn: string;
  themeAr: string;
}

export const QURAN_REFLECTIONS: QuranVerse[] = [
  {
    id: 'q1',
    surahEn: 'Ash-Sharh',
    surahAr: 'سورة الشرح',
    reference: '94:5–6',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    meaningEn: 'For indeed, with hardship comes ease. Indeed, with hardship comes ease.',
    meaningAr: 'كل لحظة صبر ومقاومة تحمل معها فرجاً وتيسيراً قريباً.',
    themeEn: 'Hope & Relief',
    themeAr: 'الأمل واليسر',
  },
  {
    id: 'q2',
    surahEn: 'Ar-Ra’d',
    surahAr: 'سورة الرعد',
    reference: '13:28',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    meaningEn: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    meaningAr: 'الطمأنينة الحقيقية التي تغني عن كل عادة مؤذية.',
    themeEn: 'Peace of Heart',
    themeAr: 'طمأنينة القلب',
  },
  {
    id: 'q3',
    surahEn: 'Al-Baqarah',
    surahAr: 'سورة البقرة',
    reference: '2:195',
    arabic: 'وَلَا تُلْقُوا بِأَيْدِيكُمْ إِلَى التَّهْلُكَةِ وَأَحْسِنُوا إِنَّ اللَّهَ يُحِبُّ الْمُحْسِنِينَ',
    meaningEn: 'And do not throw yourselves into destruction, and do good; indeed, Allah loves the doers of good.',
    meaningAr: 'حفظ الصحة والنفس أمانة وإحسان.',
    themeEn: 'Protecting Health',
    themeAr: 'حفظ الصحة',
  },
  {
    id: 'q4',
    surahEn: 'Ibrahim',
    surahAr: 'سورة إبراهيم',
    reference: '14:7',
    arabic: 'لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ',
    meaningEn: 'If you are grateful, I will surely increase you.',
    meaningAr: 'الشكر اليومي يفتح أبواب البركة في الصحة والرزق.',
    themeEn: 'Gratitude',
    themeAr: 'الشكر والامتنان',
  },
  {
    id: 'q5',
    surahEn: 'Az-Zumar',
    surahAr: 'سورة الزمر',
    reference: '39:53',
    arabic: 'لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا',
    meaningEn: 'Do not despair of the mercy of Allah. Indeed, Allah forgives all sins.',
    meaningAr: 'مهما تعثّرت، باب التوبة والبداية الجديدة مفتوح دائماً.',
    themeEn: 'Fresh Beginnings',
    themeAr: 'بداية جديدة',
  },
  {
    id: 'q6',
    surahEn: 'Al-Ankabut',
    surahAr: 'سورة العنكبوت',
    reference: '29:69',
    arabic: 'وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا',
    meaningEn: 'And those who strive for Us — We will surely guide them to Our ways.',
    meaningAr: 'المجاهدة الصادقة للنفس يثمر عنها هداية وتوفيق.',
    themeEn: 'Steadfastness',
    themeAr: 'المجاهدة والثبات',
  },
];

export interface PracticalGuide {
  id: string;
  category: 'cessation' | 'habits' | 'finance' | 'spiritual';
  readMinutes: number;
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  stepsEn: string[];
  stepsAr: string[];
}

export const PRACTICAL_GUIDES: PracticalGuide[] = [
  {
    id: 'g1',
    category: 'cessation',
    readMinutes: 4,
    titleEn: 'Navigating the 5-Minute Craving Wave',
    titleAr: 'كيف تتجاوز موجة الرغبة في 5 دقائق',
    summaryEn: 'A nicotine urge feels urgent, yet biologically rises and recedes like a wave within minutes.',
    summaryAr: 'تبدو رغبة النيكوتين عاجلة، لكنها فسيولوجياً ترتفع وتهدأ خلال دقائق قليلة.',
    stepsEn: [
      'Delay: Tell yourself you will wait five full minutes before acting on the urge.',
      'Drink a glass of cold water slowly to occupy your hands and shift physical sensation.',
      'Use 4-7-8 breathing for four cycles to lower cortisol and calm your heart rate.',
      'Change rooms or step outside for fresh air — break the visual cue tied to the craving.',
      'Log the resisted urge inside Recovery to reinforce your identity as a non-smoker.',
    ],
    stepsAr: [
      'التأجيل: أخبر نفسك أنك ستنتظر 5 دقائق كاملة قبل أي قرار.',
      'اشرب كوب ماء بارد ببطء لتغيير الإحساس الجسدي وإشغال اليدين.',
      'نفّذ 4 دورات من تنفس (4-7-8) لتهدئة نبض القلب وتخفيف التوتر.',
      'غيّر مكانك أو تحرك لبضع خطوات لكسر الارتباط البصري بالعادة.',
      'سجّل نجاحك في مقاومة الرغبة داخل قسم التعافي لتعزيز ثقتك.',
    ],
  },
  {
    id: 'g2',
    category: 'habits',
    readMinutes: 3,
    titleEn: 'Anchor New Habits to Daily Prayers',
    titleAr: 'ربط العادات الجديدة بالصلوات الخمس',
    summaryEn: 'Islamic prayer times already give your day five natural rhythm points that require zero willpower to remember.',
    summaryAr: 'تمنحك الصلوات الخمس خمس محطات زمنية ثابتة في اليوم تسهل بناء العادات دون مجهود ذهني إضافي.',
    stepsEn: [
      'After Fajr: Complete morning adhkar and take a quiet 10-minute walk before screens.',
      'After Dhuhr: Drink 500 ml of water and pause for three slow breaths.',
      'After Asr: Review one daily task or send a quick check-in to family.',
      'After Maghrib: Log expenses and move today’s smoke-free savings mentally toward your goal.',
      'After Isha: Write a three-line reflection and prepare for restorative sleep.',
    ],
    stepsAr: [
      'بعد الفجر: أذكار الصباح ومشي هادئ لمدة 10 دقائق بعيداً عن الشاشات.',
      'بعد الظهر: شرب كوبين من الماء وثلاث أنفاس عميقة هادئة.',
      'بعد العصر: مراجعة مهمة يومية مهمة أو التواصل مع الأسرة.',
      'بعد المغرب: تسجيل مصروفات اليوم ومراقبة نمو مدخراتك.',
      'بعد العشاء: تدوين تأمل قصير والاستعداد لنوم عميق ومريح.',
    ],
  },
  {
    id: 'g3',
    category: 'finance',
    readMinutes: 4,
    titleEn: 'Redirecting Smoke-Free Money Intentionally',
    titleAr: 'توجيه أموال الإقلاع بوعي وبركة',
    summaryEn: 'Money left unallocated disappears into small impulse buys. Give every saved unit a visible destination.',
    summaryAr: 'المال غير الموجّه يضيع في المشتريات اليومية العفوية. امنح كل مبلغ توفره وجهة واضحة.',
    stepsEn: [
      'Split your saved amount across three buckets: Emergency Reserve, Family/Personal Goal, and Charity (Sadaqah).',
      'Automate or log a weekly transfer equal to what you used to spend on packs.',
      'Check your 1-year and 5-year projections whenever motivation dips.',
      'Celebrate milestone weeks with a healthy reward funded strictly by real savings.',
    ],
    stepsAr: [
      'قسّم مدخرات الإقلاع بين ثلاثة مسارات: طوارئ، وهدف شخصي أو عائلي، وصدقة.',
      'حوّل أسبوعياً المبلغ الذي كنت تنفقه سابقاً على العلب إلى حساب ادخار مستقل.',
      'راجع توقعات التوفير السنوية كلما شعرت بضعف في الدافعية.',
      'كافئ نفسك عند إنجاز كل مرحلة بمكافأة صحية نافعة من مدخراتك الحقيقية.',
    ],
  },
  {
    id: 'g4',
    category: 'spiritual',
    readMinutes: 3,
    titleEn: 'Replacing Stress Habits with Dhikr',
    titleAr: 'استبدال عادات التوتر بالذكر والسكينة',
    summaryEn: 'Smoking often masquerades as a break from pressure. True rest comes from quiet breath and remembrance.',
    summaryAr: 'كثيراً ما يخفي التدخين حاجةً لاستراحة قصيرة من الضغط. الراحة الحقيقية تبدأ بالتنفس والذكر.',
    stepsEn: [
      'When work stress spikes, step back and recite SubhanAllah and Alhamdulillah 10 times slowly.',
      'Pair Istighfar with steady nasal breathing to calm racing thoughts.',
      'Keep a quiet intention (niyyah) that protecting your body is an act of gratitude and stewardship.',
      'End each evening by forgiving yourself for imperfect moments and renewing tomorrow’s resolve.',
    ],
    stepsAr: [
      'عند ارتفاع ضغط العمل، خذ استراحة دقيقة وسبّح الله عشر مرات بهدوء.',
      'اجمع بين الاستغفار والتنفس البطيء من الأنف لتهدئة الأفكار المتسارعة.',
      'استحضر نية أن حماية صحتك شكر لله وأداء لأمانة الجسد.',
      'اختم مساءك بمسامحة نفسك وتجديد العزم الصادق ليوم الغد.',
    ],
  },
];

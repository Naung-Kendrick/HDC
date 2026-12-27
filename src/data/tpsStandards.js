export const FILE_REQUIREMENTS = [
  {
    mm: 'Excel Sheet တစ်ခုတည်းသာ ပါဝင်ရမည် (ဖျောက်ထားသော Hidden Sheet များ လုံးဝမပါရ)',
    en: 'Must contain only one visible Excel sheet (no extra or hidden sheets)',
  },
  {
    mm: 'ရပ်ကွက် / ရွာ / အုပ်စု တစ်ခုလျှင် ဖိုင်တစ်ဖိုင်စီသာ ခွဲတင်ရမည်',
    en: 'One file per ward, village, or group',
  },
  {
    mm: 'ဖိုင်တင်သွင်းခြင်းမပြုမီ error အားလုံးကို ရှင်းလင်းထားရမည်ဖြစ်ပြီး မပြည့်စုံသော (သို့) မပြီးပြတ်သေးသော ဒေတာများကို ချန်မထားရပါ',
    en: 'Clear all errors and do not leave incomplete or unfinished rows',
  },
  {
    mm: 'Excel တွင် Merge Cells နှင့် Formula Error (#REF!, #N/A, #VALUE!) များ လုံးဝမပါရ — တွေ့ရှိပါက စစ်ဆေးမှု မအောင်မြင်ပါ',
    en: 'No merged cells or Excel formula errors (#REF!, #N/A, #VALUE!) allowed (auto-rejected)',
  },
  {
    mm: 'ဒေတာ၏ ပထမဆုံးစာတန်း နှင့် အိမ်ထောင်ဦးစီး (ဦးစီး) တိုင်းတွင် အိမ်ထောင်စုနံပါတ် (ဥပမာ - ကောင်းတပ်-၁) မဖြစ်မနေ ပါရှိရမည်',
    en: 'First data row and every "ဦးစီး" row must explicitly contain Household No. (no carry-forward)',
  },
  {
    mm: 'ဖိုင်တစ်ဖိုင်တွင် ရပ်ကွက်/ရွာ/အုပ်စု (၁) ခု၊ မြို့နယ် (၁) ခု နှင့် ခရိုင် (၁) ခုတည်းသာ ပါဝင်ရမည်',
    en: '1 File = 1 Exact Ward/Village/Group, 1 Exact Township, 1 Exact District',
  },
];

export const DO_RULES = [
  {
    mm: 'ယူနီကုဒ် မြန်မာဖောင့် (Pyidaungsu) အသုံးပြုရန်',
    en: 'Use Unicode Myanmar font (Pyidaungsu)',
  },
  {
    mm: 'လိုအပ်သော အချက်အလက်ကွက်လပ်များအားလုံး ဖြည့်စွက်ရန်',
    en: 'Fill all required fields completely',
  },
  {
    mm: 'စာမတင်မီ စာလုံးပေါင်းသတ်ပုံကို စစ်ဆေးရန်',
    en: 'Check Myanmar spelling before upload',
  },
  {
    mm: 'မွေးသက္ကရာဇ်ကို မြန်မာဂဏန်းနှင့် အစက် (.) ဖြင့် ရက်.လ.ခုနှစ် (ဥပမာ - ၁၅.၀၆.၁၉၈၅) ပုံစံသုံးရန်',
    en: 'Use dot-separated dd.mm.yyyy in Myanmar digits (e.g., ၁၅.၀၆.၁၉၈၅)',
  },
  {
    mm: 'အိမ်ထောင်စုစာရင်း နံပါတ်များကို မှန်ကန်မှု ရှိ၊ မရှိ စစ်ဆေးရန်',
    en: 'Verify household numbers (e.g., ကောင်းတပ်-၁)',
  },
  {
    mm: "Ta'ang Land ID နံပါတ်ကို English နံပါတ်ဖြင့် ဂဏန်း ၁၅ မှ ၁၉ လုံး ( No - 01001412000123456 ) အတိုင်း ရိုက်သွင်းရန်",
    en: 'Enter full 15–19 digit Ta\'ang Land ID in English digits with "No - " prefix',
  },
  {
    mm: 'လူမျိုး (Nationality) နှင့် ဘာသာ (Religious) ကို မဖြစ်မနေ ဖြည့်သွင်းရန် (ဘာသာ: ဗုဒ္ဓ၊ ခရစ်ယာန်၊ အစ္စလာမ်၊ ဟိန္ဒူ၊ နတ်)',
    en: 'Nationality and Religious are required (Religions: ဗုဒ္ဓ, ခရစ်ယာန်, အစ္စလာမ်, ဟိန္ဒူ, နတ်)',
  },
  {
    mm: 'ရပ်ကွက် ၊ ရွာ နှင့် အုပ်စု အကွက်များနောက်တွင် "ရပ်ကွက်" ၊ "ရွာ" ၊ "အုပ်စု" မဖြစ်မနေ ထည့်ပေးရန်',
    en: 'Always append "ရပ်ကွက်", "ရွာ", or "အုပ်စု" after the name with a space',
  },
  {
    mm: 'မြို့နယ် နှင့် ခရိုင် နောက်တွင် "မြို့နယ်" ၊ "ခရိုင်" မဖြစ်မနေ ထည့်ပေးရန် (ဥပမာ - နမ္မတူ မြို့နယ် ၊ မန်တုံ ခရိုင်)',
    en: 'Always append "မြို့နယ်" and "ခရိုင်" to Township and District',
  },
  {
    mm: 'Verified Excel ထုတ်ယူရာတွင် မမြင်ရသော Zero-Width Character များကို အလိုအလျောက် ရှင်းလင်းပေးပါမည်',
    en: 'Invisible zero-width/NBSP characters are automatically stripped on Verified export',
  },
];

export const DONT_RULES = [
  {
    mm: 'သတ်မှတ်ထားသော ရွာ၊ ရပ်ကွက်၊ အုပ်စု စသည့် အသုံးအနှုန်းမှလွဲ၍ အခြားစကားလုံးများ လုံးဝမသုံးရ',
    en: 'Use only standard "ရွာ", "ရပ်ကွက်", "အုပ်စု" terminology',
  },
  {
    mm: 'ရွာ ကို "ကျေးရွာ" ဟု မရေးရ၊ အုပ်စု ကို "ကျေးရွာအုပ်စု / ရွာအုပ်စု" ဟု မရေးရ၊ ရပ်ကွက် ကို "ရပ်ကွပ် / ရက်ကွက်" ဟု မှားမရေးရ',
    en: 'Never write "ကျေးရွာ", "ကျေးရွာအုပ်စု", or misspell "ရပ်ကွက်"',
  },
  {
    mm: 'ရွာ နှင့် အုပ်စု ရေးပါက ကြားတွင် ကော်မာ (,) မှတစ်ပါး အခြားသင်္ကေတများ လုံးဝမသုံးရ',
    en: 'Use only an English comma (,) between Village and Group',
  },
  {
    mm: 'Nationality၊ Resident၊ Religious ကွက်များကို အတိုကောက်များ (တအ ×၊ ကရ ×၊ ခရယ ×) ဖြင့် မဖြည့်ရ (တအာင်း ✓၊ ကရင် ✓၊ ခရစ်ယာန် ✓)',
    en: 'No abbreviations for Nationality, Resident Status, or Religion',
  },
  {
    mm: 'မွေးသက္ကရာဇ်တွင် အစက် (.) အစား (-), (,), (/) များ မသုံးရ',
    en: 'Use only dots (.) as separators in Date of Birth',
  },
  {
    mm: 'လိုအပ်သော အချက်အလက်ကွက်လပ်များကို ဗလာ (အလွတ်) မထားရ',
    en: 'Do not leave required fields empty',
  },
  {
    mm: 'ဇော်ဂျီနှင့် ယူနီကုဒ် ဖောင့်များကို ရောနှောမသုံးရ',
    en: 'Do not mix Zawgyi and Unicode fonts',
  },
  {
    mm: 'Excel တွင် ကွက်လပ် (Cells) များကို ပေါင်းစပ်ခြင်း (Merge cells) မပြုရ',
    en: 'Do not merge cells in Excel',
  },
  {
    mm: 'ဒေတာအချက်အလက်များ၊ Ta\'ang Land ID၊ Previous ID နှင့် လူပုဂ္ဂိုလ် (အမည်+မွေးသက္ကရာဇ်+အဖေအမည်) များကို ထပ်ခါတလဲလဲ မထည့်ရ',
    en: 'Do not enter duplicate Ta\'ang Land IDs, Previous IDs, or persons (Name + DOB + Father\'s Name)',
  },
  {
    mm: 'အိမ်ထောင်စုတစ်ခုတွင် ဦးစီး ၁ ဦးထက်ပိုခြင်း/မပါခြင်း နှင့် အိမ်ထောင်စုနံပါတ် ကြားခံထပ်ခြင်း မဖြစ်ရ',
    en: 'No 0 or 2+ "ဦးစီး" per household, and no non-contiguous duplicate Household No.',
  },
  {
    mm: 'အနာဂတ် မွေးသက္ကရာဇ် သို့မဟုတ် ဖြည့်သွင်းရက်စွဲထက် နောက်ကျသော မွေးသက္ကရာဇ် မထည့်ရ',
    en: 'No future Date of Birth, and DOB cannot be after Submission Date',
  },
  {
    mm: 'ကျား/မ နှင့် တော်စပ်ပုံ ဆန့်ကျင်ဘက် မှားယွင်းခြင်း (ဥပမာ - ခင်ပွန်း + မ၊ ဇနီး + ကျား) မဖြစ်ရ',
    en: 'Gender must match male-only/female-only Household Relationships',
  },
];

export const FIELD_CHECKLIST = [
  { mm: 'အိမ်ထောင်စုနံပါတ်', en: 'Household No.', level: 'required', example: 'ကောင်းတပ်-၁ / မိုင်းဘော်(၁)-၁' },
  { mm: 'အမည်', en: 'Name', level: 'required', example: 'မောင်အောင်' },
  { mm: 'မွေးသက္ကရာဇ်', en: 'Date of birth', level: 'required', example: '၁၅.၀၆.၁၉၈၅' },
  { mm: 'ကျား/မ', en: 'Gender', level: 'required', example: 'က / ကျား / မ' },
  { mm: 'တော်စပ်ပုံ', en: 'Household Relationship', level: 'required', example: 'ဦးစီး / ဇနီး / သား' },
  { mm: 'လူမျိုး', en: 'Nationality', level: 'required', example: 'တအာင်း (ဖခင်လူမျိုးအတိုင်း တစ်ခုတည်း)' },
  { mm: 'နေထိုင်ခွင့်အဆင့်', en: 'Resident Status', level: 'required', example: 'တအာင်း' },
  { mm: 'ဘာသာ', en: 'Religious', level: 'required', example: 'ဗုဒ္ဓ / ခရစ်ယာန် / အစ္စလာမ် / ဟိန္ဒူ / နတ်' },
  { mm: 'ရပ်ကွက် / ကျေးရွာအုပ်စု / ကျေးရွာ', en: 'Ward / Village / Group', level: 'required', example: 'ကောင်းသာ ရွာ, အေးချမ်းသာယာ အုပ်စု' },
  { mm: 'မြို့နယ်', en: 'Township', level: 'required', example: 'နမ္မတူ မြို့နယ်' },
  { mm: 'ခရိုင်', en: 'District', level: 'required', example: 'မန်တုံ ခရိုင်' },
  { mm: 'ယခင်အမှတ်စဉ် (ရှိပါက)', en: 'Previous ID No.', level: 'conditional', example: '၁၃/နမတ(နိုင်)၀၅၀၉၈၃ / NTU-127191 / MNTN-၀၀၁၂၇၄' },
  { mm: "Ta'ang Land ID Number (ကတ်ရှိသူများသာ)", en: "Ta'ang Land ID No.", level: 'conditional', example: 'No - 01001412000123456' },
];

export const TPS_STANDARD_GROUPS = [
  {
    id: 'ids',
    titleMm: '၁။ Ta\'ang Land ID နှင့် အင်္ဂလိပ်နံပါတ် စည်းမျဉ်းများ',
    titleEn: 'Ta\'ang Land ID & English Digit Rules',
    items: [
      { num: 1, text: "Ta'ang Land ID (တအာင်းပြည် သက်သေခံ ကဒ်ပြား) များကို English နံပါတ် ဖြင့်သာ ဖြည့်သွင်းရမည်။" },
      { num: 2, text: "Ta'ang Land ID နံပါတ်ကို English နံပါတ်ဖြင့် ဖြည့်သွင်းရာတွင် ( No - 01001412000123456 ) ပုံစံ အတိုင်း ရိုက်သွင်းရပါမည်။" },
      { num: 3, text: 'No နှင့် - ကြား ၊ - နှင့် English ဂဏန်း ကြားတို့တွင် Space bar (ခေါ်) တစ်ကွက်ကျ ရမည်။' },
      { num: 4, text: "Ta'ang Land ID (တအာင်းပြည် သက်သေခံ ကဒ်ပြား) ကို English နံပါတ် သုံးခြင်းမှ လွဲ၍ အားလုံးကို မြန်မာ လိုသာ ရိုက်နှိပ်ဖြည့်သွင်းရမည်။" },
      { num: 5, text: "Ta'ang Land ID ကဒ် မပြုလုပ်ရသေးသော နေရာတွင် ID Card နံပါတ်ကို အလွတ်ထားနိုင်ပါသည် (တစ်ဦးချင်းနှင့် အိမ်ထောင်စုအလိုက် Optional) — ဖြည့်သွင်းပါက ဂဏန်း ၁၅ မှ ၁၉ လုံးအပြည့်သာ လက်ခံပါသည်။ (Optional per person and per household; when filled, full 15–19 digits required, no short prefix-only codes like No - 01003 ❌)" },
      { num: 34, text: "Ta'ang Land ID အတွင်းရှိ မွေးသက္ကရာဇ်ဂဏန်း (ရှေ့ဂဏန်း ၅ လုံးနောက်ရှိ ၆–၈ လုံး၊ အနောက်တွင် serial ၄–၆ လုံး) သည် Date of birth ကော်လံနှင့် မဖြစ်မနေ ကိုက်ညီရပါမည် — မကိုက်ညီပါက Hard Error အဖြစ် ပယ်ချပါမည်။ (DOB encoded in Ta'ang Land ID after the first 5 digits must match the Date of birth column, followed by a 4–6 digit serial.)" },
    ],
  },
  {
    id: 'font',
    titleMm: '၂။ ယူနီကုဒ် နှင့် ဖောင့်စည်းမျဉ်းများ',
    titleEn: 'Unicode & Myanmar Font Rules',
    items: [
      { num: 6, text: 'မြန်မာ လို ရိုက်ရာတွင် (Pyidaungsu Font) Unicode ဖြစ်သည့် Font များဖြင့်သာ ရိုက်နှိပ်ရမည်။' },
      { num: 7, text: 'Zawgyi code (ဇော်ဂျီဖောင့်) ဖြင့် လုံးဝ လုံးဝ မရိုက်နှိပ်ရ။' },
      { num: 8, text: 'Zawgyi code နှင့် Unicode များကိုလဲ ရောနှော ရိုက်နှိပ်ခြင်း မပြုလုပ်ရ။' },
    ],
  },
  {
    id: 'household_dates',
    titleMm: '၃။ အိမ်ထောင်စုနံပါတ် နှင့် ရက်စွဲစည်းမျဉ်းများ',
    titleEn: 'Household No. & Date Format Rules',
    items: [
      { num: 9, text: 'ပထမဆုံး အကွက်ဖြစ်သည့် Household No. အကွက်တွင် ရပ်ကွက်(သို့)ရွာ နှင့် အိမ်ထောင်စု အမှတ်စဉ် (ဥပမာ ကောင်းတပ်-၁) ရိုက်နှိပ်ရာတွင် ကောင်းတပ် နှင့် - ကြား ၊ - နှင့် ၁ ကြားတွင် Space bar လုံးဝမခြား ရပါ။ (သီးခြားနာမည်မရှိဘဲ နံပါတ်တပ် ရပ်ကွက်ဖြစ်ပါက "ရပ်ကွက်-၁" အစား "မိုင်းဘော်(၁)-၁" ပုံစံဖြင့် ရေးရမည်)' },
      { num: 10, text: 'အိမ်ထောင်စု နှင့် အမှတ်စဉ်ကို Space bar ခြားပြီး ရိုက်နှိပ်ပြီးသော အဖွဲ့များမှ စာရင်းများလဲ အသုံးပြုလို့ရပါသည်။' },
      { num: 11, text: 'မွေးသက္ကရာဇ် (Date of birth) နှင့် ဖြည့်သွင်းရက်စွဲ (Submission Date) တို့၏ Standard Format (စံနှုန်း) မှာ ရက်.လ.ခုနှစ် ဖြစ်ပါသည် (၁.၃.၁၉၉၉ / ၁၀.၁၀.၂၀၂၆)။ ဖြည့်သွင်းရက်စွဲ ထည့်သွင်းထားပါက ခုနှစ် (၂၀၂၀ မှ ယနေ့အထိ)၊ ပြက္ခဒိန်မှန်ကန်မှု၊ အနာဂတ်ရက်စွဲမဖြစ်ရန် နှင့် မွေးသက္ကရာဇ်ထက် မစောရန် တင်းကျပ်စွာ စစ်ဆေးပါမည်။' },
      { num: 12, text: 'မွေးသက္ကရာဇ် ရက်၊လ မသိသူများ ၊ မရှိသူများ ကို ခန့်မှန်းပြီး မဖြစ်မနေ ထည့်ပေးပါရန်။' },
      { num: 13, text: 'မွေးသက္ကရာဇ် (Date of birth) ရိုက်ရာတွင် တစ်ခုနှင့် တစ်ခု ကြားကို ( . ) သာ သုံးရပါမည် (ဥပမာ - ၁.၃.၁၉၉၉) ၊ (-) နှင့် (,) (/) အခြားသော သင်္ကေတ များ လုံးဝမသုံးရ။' },
    ],
  },
  {
    id: 'nationality',
    titleMm: '၄။ လူမျိုး၊ နေထိုင်ခွင့် နှင့် ဘာသာ စည်းမျဉ်းများ',
    titleEn: 'Nationality, Resident Status & Religion Rules',
    items: [
      { num: 14, text: 'အခြားသော အကွက်များဖြစ်သည့် Nationality ၊ Resident ၊ Religious အကွက်များကို အတိုကောက်ဖြင့် လုံးဝ မဖြည့်သွင်းရ (ဥပမာ - တအ × (တအာင်း ✓), ကရ × (ကရင် ✓), ခရယ × (ခရစ်ယာန် ✓))။' },
      { num: 15, text: 'Nationality / Resident အကွက်များတွင် "+" နှင့် အခြား သင်္ကေတများ (- / : =) လုံးဝ မသုံးရ — ဖခင်၏ လူမျိုးအတိုင်း လူမျိုးတစ်ခုတည်းသာ ဖြည့်သွင်းရမည်။ (ဥပမာ - ဗမာ ✓၊ ဗမာ+ရှမ်း ×)' },
    ],
  },
  {
    id: 'locations',
    titleMm: '၅။ ရပ်ကွက် / ရွာ / အုပ်စု / မြို့နယ် / ခရိုင် စည်းမျဉ်းများ',
    titleEn: 'Location Naming & Suffix Rules',
    items: [
      { num: 16, text: 'Ward (ရပ်ကွက်) / Village (ရွာ) / Group (အုပ်စု) ဆိုသည့်အတိုင်း အရှေ့မှ အနောက် အစဉ်လိုက် သက်ဆိုင်ရာ ခေါင်းစဉ်အတိုင်း ဖြည့်သွင်းပေးရပါမည်။ (ဥပမာ - ကောင်းသာ ရွာ , အေးချမ်းသာယာ အုပ်စု)' },
      { num: 17, text: 'ရွာ နဲ့ အုပ်စု ရေးမည်ဆိုပါက ရွာ နှင့် အုပ်စု ကြားတွင် ကော်မာ (,) ခြား ပေးရမည်။ (အခြား သင်္ကေတ များမသုံးရ)' },
      { num: 18, text: 'ရပ်ကွက် ၊ ရွာ နှင့် အုပ်စု အကွက်များဖြည့်သွင်းရာတွင် (အောင်မေတ္တာ ရပ်ကွက် ၊ အောင်ချမ်းသာ ရွာ ၊ အောင်မင်္ဂလာ အုပ်စု) ဆိုသော နောက်တွင် ရပ်ကွက် ၊ ရွာ နှင့် အုပ်စု မဖြစ်မနေ ထည့်ပေးရမည်။' },
      { num: 19, text: 'ရွာ ကို ကျေးရွာ ဟု လုံးဝ မရေးရ ၊ အုပ်စု ကို ကျေးရွာအုပ်စု၊ ရွာအုပ်စု ဟု လုံးဝ မရေးရ ၊ ရပ်ကွက် ကို ရပ်ကွပ်/ရက်ကွက် ဟု စာလုံးပေါင်း လုံးဝ မမှားရ။' },
      { num: 20, text: 'သတ်မှတ်ထားသော ရွာ ၊ ရပ်ကွက် ၊ အုပ်စု စသည့် အသုံးအနှုန်းသာ သုံးရပါမည်။ (မိမိဆန္ဒအလျောက် အခြားအသုံးအနှုန်းများအား လုံးဝ အသုံးမပြုရ)' },
      { num: 21, text: 'အောင်မေတ္တာ ရပ်ကွက် ၊ အောင်ချမ်းသာ ရွာ ၊ အောင်မင်္ဂလာ အုပ်စု စသည်ဖြင့် အမည် နှင့် (ရပ်ကွက် ၊ ရွာ ၊ အုပ်စု) ကြားတွင် Space bar (ခေါ်) တစ်ကွက် ခြားပေးရမည်။' },
      { num: 22, text: 'ရပ်ကွက် ဆိုပါက (ဥပမာ အောင်မင်္ဂလာ ရပ်ကွက်) သို့မဟုတ် သီးခြားနာမည်မရှိသော နံပါတ်တပ် ရပ်ကွက်ဖြစ်ပါက (ဥပမာ ရပ်ကွက်(၁)၊ ရပ်ကွက်(၃)) ဟု ရေးနိုင်ပါသည်။ ရွာ နှင့် အုပ်စု ဆိုပါက ရွာကို အရင်ရေးရမည် (ဥပမာ ကုန်းဆာ ရွာ , ကုန်းဆာ အုပ်စု)' },
      { num: 23, text: 'မြို့နယ် နှင့် ခရိုင် နောက်တွင်လဲ နမ္မတူ မြို့နယ် ၊ မန်တုံ ခရိုင် (မြို့နယ် နှင့် ခရိုင်) ကို မဖြစ်မနေ ထည့်ပေးရမည်။' },
    ],
  },
  {
    id: 'integrity',
    titleMm: '၆။ ဖိုင်တစ်ခုလုံး နှင့် လိုင်းအချင်းချင်း စစ်ဆေးမှု စည်းမျဉ်းများ',
    titleEn: 'Cross-Row & File-Level Integrity Rules',
    items: [
      { num: 24, text: 'ဦးစီး လိုင်းတိုင်းတွင် အိမ်ထောင်စုနံပါတ် အသစ် မဖြစ်မနေ ဖြည့်ရမည် (ရှေ့နံပါတ်ကို အလိုအလျောက် ဆက်မယူပါ)။ အိမ်ထောင်စုတစ်ခုလျှင် ဦးစီး (၁) ဦးတည်းသာ ရှိရမည်။ (Every "ဦးစီး" row requires an explicit Household No.; exactly 1 head per household.)' },
      { num: 25, text: 'အိမ်ထောင်စုနံပါတ်များကို ကြားခံထပ်ခြင်း (Non-contiguous duplicate Household No.) နှင့် အစဉ်လိုက် ကျော်သွားသော နံပါတ်များ (Sequence gaps) ကို Error အဖြစ် ပယ်ချပါမည်။' },
      { num: 26, text: "Ta'ang Land ID No. ထပ်ခြင်း၊ Previous ID No. ထပ်ခြင်း နှင့် လူပုဂ္ဂိုလ်ထပ်ခြင်း (Name + Date of Birth + Father's Name နှင့် အဖေအမည်ဗလာဖြစ်ပါက Mother's Name fallback) အားလုံးကို Hard Error အဖြစ် ပယ်ချပြီး သီးသန့် Finder ဇယားများနှင့် Error Report (.xlsx) Sheet များတွင် အုပ်စုလိုက် ဖော်ပြပေးပါမည်။" },
      { num: 27, text: 'ဖိုင်တစ်ဖိုင်တွင် တူညီသော Ward / Village / Group (၁) ခု၊ Township (၁) ခု နှင့် District (၁) ခုတည်းသာ ပါဝင်ရမည် (အုပ်စုတူသော်လည်း ရွာနှစ်ရွာ သို့မဟုတ် ရပ်ကွက်နှစ်ခု ရောနှောပါဝင်ပါက ကွဲလွဲနေသော လိုင်းတိုင်းကို Hard Error အဖြစ် ပယ်ချပါမည်)။ ထို့အပြင် Official Ta\'ang Land Gazetteer ဖြင့် ဖိုင်တစ်ခုလုံး တစ်သမတ်တည်း စာလုံးပေါင်းမှားနေသော ခရိုင်/မြို့နယ်/ရပ်ကွက်/အုပ်စု/ရွာ အမည်များ (ဥပမာ - ဟိုမန် အုပ်စု → ဟိုမန်း အုပ်စု၊ နမ္မတု မြို့နယ် → နမ္မတူ မြို့နယ်) ကိုလည်း Hard Error အဖြစ် စစ်ဆေးပေးပါသည်။' },
      { num: 28, text: 'ကျား/မ နှင့် တော်စပ်ပုံ ကိုက်ညီရမည် (ဥပမာ - ခင်ပွန်း + မ ❌၊ ဇနီး + ကျား ❌)။ ကျား/မ နှင့် အလုပ်အကိုင် (ကျောင်းသား + မ ❌၊ ကျောင်းသူ + ကျား/က ❌) နှင့် အမည်ရှေ့ဆက်နှင့် ကျား/မ မကိုက်ညီပါကလည်း Error အဖြစ် ပယ်ချပါမည်။' },
      { num: 29, text: 'ExcelJS ဖြင့် စစ်ဆေးပြီး Merge Cells၊ Hidden Sheets၊ Excel Formula Error (#REF!, #N/A, #VALUE!) နှင့် Header ထပ်နေမှုများကို လက်မခံပါ (Max 10MB)။ Verified Export တွင် canonical headers ("House NO.")၊ household_no/date/previous_id/occupation normalize၊ carry-forward ဖြည့်သွင်းခြင်း၊ freeze header row နှင့် zero-width/formula injection ရှင်းလင်းခြင်းတို့ကို အလိုအလျောက် ပြုလုပ်ပေးပါသည်။' },
      { num: 30, text: "Ta'ang Land ID No. သည် တစ်ဦးချင်းနှင့် အိမ်ထောင်စုအလိုက် Optional ဖြစ်ပြီး ဗလာထားနိုင်ပါသည်။ သို့သော် ဖိုင်အတွင်း တူညီသော Ta'ang Land ID (Space/Hyphen/မြန်မာဂဏန်း ကွဲလွဲမှုအပါအဝင်) နှစ်ကြိမ်နှင့်အထက် ထပ်နေပါက Hard Error အဖြစ် ပယ်ချပြီး Duplicate Ta'ang Land ID Finder နှင့် Error Report တွင် အုပ်စုလိုက် ဖော်ပြပေးပါမည်။" },
      { num: 31, text: 'အသက်နှင့် မိသားစုတော်စပ်ပုံ/မိဘအမည်/အလုပ်အကိုင် ယုတ္တိစစ်ဆေးမှု (Hard Errors): အသက် ၁၃၀ နှစ်ကျော် (Extreme Age — အသက် ၁၁၁–၁၃၀ နှစ်ကြား အဘိုး/အဘွားများကို Pass ပေးပြီး Non-Blocking Review Notice ပြပါမည်)၊ မိဘအရင်းအမည်တူ ဦးစီးထက် သား/သမီး အသက်ကြီးနေခြင်း (နောက်အိမ်ထောင် ဇနီး/ခင်ပွန်းနှင့် မနှိုင်းယှဉ်ပါ)၊ မြေး/မြစ်က ဦးစီးထက်ကြီးနေခြင်း၊ မိဘ/အဘိုးအဘွားက ဦးစီးထက်ငယ်နေခြင်း (သားအရင်းက ဦးစီးဖြစ်ပြီး အသက်ကြီးသော ဖခင်/မိခင် ပါဝင်ခြင်းကို ပုံမှန်အတိုင်း ခွင့်ပြုပါသည်)၊ အိမ်ထောင်စုအတွင်း မိဘအမည် စာလုံးပေါင်းကွဲလွဲမှု၊ အသက် ၁၅ နှစ်အောက် ဦးစီး/အိမ်ထောင်ဖက်၊ အသက် ၄ နှစ်အောက် သို့မဟုတ် ၈၀ နှစ်အထက် ကျောင်းသား/ကျောင်းသူ၊ အသက် ၆ နှစ်အောက် ကလေးငယ် အလုပ်အကိုင် နှင့် အသက် ၁၂ နှစ်အောက် မဖြစ်နိုင်သော ရာထူး/အလုပ်များ (ပင်စင်စား/အငြိမ်းစား/ယာဉ်မောင်း/ဆရာဝန်/သူနာပြု/အုပ်ချုပ်ရေးမှူး/ဝန်ထမ်း) ကို Error အဖြစ် စစ်ဆေးပါမည်။' },
      { num: 32, text: 'Offline 3-Layer အလုပ်အကိုင် စာလုံးပေါင်းစစ်ဆေးမှု (Hard Errors): Layer 1 (မြန်မာအလုပ်အကိုင်အဘိဓာန် + Compound Word Segmentation + English Allowlist)၊ Layer 2 (အဖြစ်များသော စာလုံးပေါင်းအမှား Aliases ဥပမာ - N..G.O → NGO၊ ကုပ္မဏီဝန်ထမ်း → ကုမ္ပဏီဝန်ထမ်း၊ စဉ်ပင်ဝန်ထမ်း → စည်ပင်ဝန်ထမ်း၊ မှိခို → မှီခို + အခြားကော်လံတန်ဖိုး/ကျားမဆန့်ကျင်ဘက်) နှင့် Layer 3 (ဖိုင်အတွင်း Fuzzy Typo စစ်ဆေးမှု) အားလုံးကို Error အဖြစ် စစ်ဆေးပေးပါမည်။' },
      { num: 33, text: 'မိဘအမည် နှင့် အလုပ်အကိုင် စည်းမျဉ်း (Hard Errors): Father\'s Name သို့မဟုတ် Mother\'s Name အနည်းဆုံးတစ်ခု မဖြစ်မနေ ဖြည့်သွင်းရမည် (တစ်ခုရှိပါက Pass ဖြစ်မည်၊ နှစ်ခုလုံးဗလာဖြစ်ပါက Hard Error)။ Occupation ဗလာ (သို့မဟုတ် "-") ကိုလည်း Error အဖြစ် ပယ်ချပါမည်။' },
    ],
  },
];

export const EXPECTED_COLUMNS_SPEC = [
  { header: 'Household No.', mm: 'အိမ်ထောင်စုနံပါတ်', required: true, example: 'ကောင်းတပ်-၁ / မိုင်းဘော်(၁)-၁' },
  { header: 'Name', mm: 'အမည်', required: true, example: 'မောင်အောင်' },
  { header: 'Date of birth', mm: 'မွေးသက္ကရာဇ်', required: true, example: '၁၅.၀၆.၁၉၈၅' },
  { header: 'Gender', mm: 'ကျား/မ', required: true, example: 'က / ကျား / မ' },
  { header: "Father's Name", mm: 'အဖေရဲ့အမည်', required: false, example: 'ဦးဘ' },
  { header: "Mother's Name", mm: 'အမေရဲ့အမည်', required: false, example: 'ဒေါ်မြ' },
  { header: 'Household Relationship', mm: 'တော်စပ်ပုံ', required: true, example: 'ဦးစီး / ဇနီး / သား' },
  { header: 'Occupation', mm: 'အလုပ်အကိုင်', required: true, example: 'တောင်သူ / လက်ဖက် / NGO (Myanmar or English)' },
  { header: 'Previous ID No.', mm: 'ယခင်အမှတ်စဉ်', required: false, example: '၁၃/နမတ(နိုင်)၀၅၀၉၈၃ / NTU-127191' },
  { header: "Ta'ang Land ID No.", mm: 'တအာင်းပြည်မြေအမှတ်', required: false, example: 'No - 01001412000123456' },
  { header: 'Nationality', mm: 'လူမျိုး', required: true, example: 'တအာင်း' },
  { header: 'Resident Status', mm: 'နေထိုင်ခွင့်အဆင့်', required: true, example: 'တအာင်း' },
  { header: 'Religious', mm: 'ဘာသာ', required: true, example: 'ဗုဒ္ဓ / ခရစ်ယာန် / အစ္စလာမ် / ဟိန္ဒူ / နတ်' },
  { header: 'House NO.', mm: 'အိမ်နံပါတ်', required: false, example: '၁၂ / 12 (House No. or House NO.)' },
  { header: 'Ward / Village / Group', mm: 'ရပ်ကွက်/ရွာ/အုပ်စု', required: true, example: 'ကောင်းသာ ရွာ, အေးချမ်းသာယာ အုပ်စု' },
  { header: 'Township', mm: 'မြို့နယ်', required: true, example: 'နမ္မတူ မြို့နယ်' },
  { header: 'District', mm: 'ခရိုင်', required: true, example: 'မန်တုံ ခရိုင်' },
  { header: 'Submission Date', mm: 'ဖြည့်သွင်းရက်စွဲ', required: false, example: '၁၀.၁၀.၂၀၂၆' },
];

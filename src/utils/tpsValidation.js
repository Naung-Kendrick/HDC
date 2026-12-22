import * as XLSX from 'xlsx';
import XLSXStylePkg from 'xlsx-js-style';
import Papa from 'papaparse';
import rabbit from 'rabbit-node';
import {
  checkOccupationRow,
  detectIntraFileOccupationTypos,
  normalizeOccupationText,
} from './occupationSpellCheck.js';

const { zg2uni } = rabbit;
const StyledXLSX = XLSXStylePkg?.utils ? XLSXStylePkg : XLSXStylePkg?.default || XLSXStylePkg;

// ============ MYANMAR TEXT UTILITIES (Matching CsvUploader ruleset) ============

export const isZawgyi = (text) => {
  if (!text) return false;
  const str = String(text);

  // 1. Definite Zawgyi code points
  if (/[\u1060-\u1097\u1033\u1034]/.test(str)) return true;

  // 2. ေ at start of string or after boundary/whitespace before consonant
  if (/(?:^|[\s,.\-()\/0-9၀-၉])\u1031[\u1000-\u1021]/.test(str)) return true;

  // 3. ေ after final syllable markers (asat, tone, vowels) followed by consonant
  if (/[\u103A\u1038\u1037\u1036\u102B\u102C\u102D\u102E\u102F\u1030\u1032]\u1031[\u1000-\u1021]/.test(str)) return true;

  // 4. Zawgyi diacritic reversals
  if (/\u103A[\u102F\u1030]/.test(str)) return true;
  if (/[\u102F\u1030]\u103D/.test(str)) return true;
  if (/\u103E\u103D/.test(str)) return true;
  if (/\u1039[^\u1000-\u1021]|\u1039$/.test(str)) return true;

  // 5. \u104E inside word (used as diacritic in Zawgyi)
  if (/[\u1000-\u1021]\u104E/.test(str)) return true;

  return false;
};

export const normalizeMyanmarUnicode = (text) => {
  if (!text) return text;
  let s = String(text);
  s = s.replace(/\u1025\u103A/g, '\u1009\u103A');
  s = s.replace(/\u1025\u1039/g, '\u1009\u1039');
  return s;
};

export const ensureUnicode = (text) => {
  if (!text) return text;
  let str = String(text);
  if (isZawgyi(str)) {
    str = zg2uni(str);
  }
  return normalizeMyanmarUnicode(str);
};

export const deepEnsureUnicode = (value) => {
  if (typeof value === 'string') return ensureUnicode(value);
  if (Array.isArray(value)) return value.map(deepEnsureUnicode);
  if (value !== null && typeof value === 'object') {
    const result = {};
    for (const key of Object.keys(value)) {
      result[key] = deepEnsureUnicode(value[key]);
    }
    return result;
  }
  return value;
};

// ── Whitespace & Digit Normalization ──
export const normalizeWhitespace = (text) => {
  if (text === null || text === undefined) return '';
  let s = String(text);
  s = s.replace(/[\u200B-\u200D\uFEFF]/g, '');
  s = s.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ');
  s = s.replace(/\s+/g, ' ');
  return s.trim();
};

export const normalizeCommaList = (text) => {
  if (!text) return text;
  const parts = String(text).split(/[,၊]/).map(p => normalizeWhitespace(p)).filter(p => p !== '');
  return parts.join(', ');
};

export const myanmarToArabicDigits = (text) => {
  if (!text) return text;
  return String(text).replace(/[၀-၉]/g, ch => String('၀၁၂၃၄၅၆၇၈၉'.indexOf(ch)));
};

export const arabicToMyanmarDigits = (text) => {
  if (!text) return text;
  return String(text).replace(/[0-9]/g, ch => '၀၁၂၃၄၅၆၇၈၉'[parseInt(ch, 10)]);
};

// ── ID Normalization ──
export const normalizeTaangLandId = (text) => {
  if (text === null || text === undefined) return '';
  let s = String(text).trim();
  if (s === '') return '';

  s = myanmarToArabicDigits(s);
  s = s.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '');
  s = s.replace(/[–—]/g, '-');
  s = s.replace(/\s*-\s*/g, '-');

  if (/^[Nn][Oo]/i.test(s)) {
    const digits = s.replace(/^[Nn][Oo][-.,;:|\\/_=#~\s]*/i, '');
    return 'No - ' + digits;
  } else if (/^\d/.test(s)) {
    return 'No - ' + s;
  }
  return s;
};

export const getCanonicalTaangLandIdKey = (rawValue) => {
  const cleaned = String(rawValue ?? '')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (cleaned === '-' || cleaned === '—' || lower === 'n/a' || lower === 'na' || cleaned === 'မရှိ') {
    return null;
  }
  let s = myanmarToArabicDigits(cleaned);
  s = s.replace(/[\s\-–—.,/_]+/g, '');
  s = s.replace(/^no/i, '');
  const canonicalDigits = s.replace(/\D/g, '');
  if (!canonicalDigits) return null;
  return `No - ${canonicalDigits}`;
};

export const normalizePreviousId = (text) => {
  if (text === null || text === undefined) return '';
  let s = String(text);
  s = s.replace(/[\u200B-\u200D\uFEFF]/g, '');
  s = s.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ');
  const trimmed = s.trim();
  if (trimmed === '' || trimmed === '-' || trimmed.toLowerCase() === 'n/a' || trimmed.toLowerCase() === 'na' || trimmed === 'မရှိ') {
    return trimmed === '-' ? '-' : '';
  }

  s = s.replace(/[–—]/g, '-');
  s = s.replace(/\s*-\s*/g, '-');
  s = s.replace(/\s*\/\s*/g, '/');
  s = s.replace(/\s*\(\s*/g, '(');
  s = s.replace(/\s*\)\s*/g, ')');
  s = s.replace(/\s+/g, '');

  s = s.replace(/\/([^\/()]+)\/([၀-၉0-9]+)$/, '($1)$2');

  if (/^[a-zA-Z]+-/.test(s)) {
    s = s.replace(/^([a-zA-Z]+)-(.*)$/, (match, prefix, digits) => {
      return prefix.toUpperCase() + '-' + arabicToMyanmarDigits(digits);
    });
    return s;
  }

  if (/^[\u1000-\u102A]+-/.test(s)) {
    s = s.replace(/^([\u1000-\u102A]+)-(.*)$/, (match, prefix, digits) => {
      return prefix + '-' + arabicToMyanmarDigits(digits);
    });
    return s;
  }

  s = arabicToMyanmarDigits(s);
  return s;
};

export const normalizeNationality = (text) => {
  if (text === null || text === undefined) return '';
  let s = String(text);
  s = s.replace(/[\u200B-\u200D\uFEFF]/g, '');
  s = s.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ');
  s = s.replace(/\s*\+\s*/g, '+');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
};

export const isAllowedEnglishOccupation = (text) => {
  if (!text) return false;
  const s = String(text).trim();
  return /^tea(\s+(farm|farmer|plantation|worker|garden))?$/i.test(s);
};

export const normalizeOccupation = (text) => {
  if (text === null || text === undefined) return '';
  const cleaned = normalizeOccupationText(text);
  if (isAllowedEnglishOccupation(cleaned)) {
    return 'လက်ဖက်';
  }
  return cleaned;
};

export const normalizeDateOfBirth = (text) => {
  if (text === null || text === undefined) return '';
  let s = String(text).trim();
  if (s === '') return '';
  s = s.replace(/[\u200B-\u200D\uFEFF]/g, '');
  s = s.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ');
  s = s.replace(/\s+/g, '');
  s = s.replace(/[-\/\uff0e\u3002\u104a\u104b,]/g, '.');
  const parts = s.split('.');
  if (parts.length === 3 && parts.every(p => /^\d+$/.test(myanmarToArabicDigits(p)))) {
    const [d, m, y] = parts;
    const padArabic = (v) => { const a = myanmarToArabicDigits(v); return a.length === 1 ? '0' + a : a; };
    const padArabicYear = (v) => {
      let arabic = myanmarToArabicDigits(v);
      if (arabic.length === 2) {
        const yr = parseInt(arabic, 10);
        arabic = String(yr >= 30 ? 1900 + yr : 2000 + yr);
      }
      return arabic;
    };
    const englishDob = `${padArabic(d)}.${padArabic(m)}.${padArabicYear(y)}`;
    return arabicToMyanmarDigits(englishDob);
  }
  return arabicToMyanmarDigits(s);
};

const parseAndValidateMyanmarDate = (
  text,
  fieldLabel = 'မွေးသက္ကရာဇ်',
  { required = false, disallowFuture = false, minYear = 1900 } = {}
) => {
  const isDob = fieldLabel === 'မွေးသက္ကရာဇ်';
  const exampleDate = isDob ? '၁၅.၀၆.၁၉၈၅' : '၁၀.၁၀.၂၀၂၆';
  const reqMsg = `${fieldLabel} ဖြည့်စွက်ရန် လိုအပ်ပါသည် (${isDob ? 'Date of Birth is required' : 'Date is required'}, format: d.m.yyyy or dd.mm.yyyy)`;

  if (text === null || text === undefined) return { error: required ? reqMsg : null, date: null };
  const raw = String(text).replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();
  if (raw === '' || raw === '-') return { error: required ? reqMsg : null, date: null };

  if (/[a-zA-Z0-9]/.test(raw)) {
    return {
      error: `${fieldLabel} "${text}" တွင် အင်္ဂလိပ်ဂဏန်း သို့မဟုတ် အင်္ဂလိပ်စာလုံးများ လုံးဝမသုံးရပါ — မြန်မာဂဏန်းများကိုသာ သုံးရပါမည် (ဥပမာ - ${exampleDate})`,
      date: null,
    };
  }
  if (/[-/,]/.test(raw)) {
    return {
      error: `${fieldLabel} "${text}" တွင် (-), (/) သို့မဟုတ် (,) မသုံးရပါ — အစက် (.) ဖြင့်သာ ရေးရမည် (ဥပမာ - ${exampleDate})`,
      date: null,
    };
  }
  const s = myanmarToArabicDigits(raw);
  const match = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!match) {
    return {
      error: `${fieldLabel} "${text}" ပုံစံမမှန်ပါ။ စံပုံစံ - dd.mm.yyyy ဥပမာ - ${exampleDate} (Required: dd.mm.yyyy with dots)`,
      date: null,
    };
  }
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  const now = new Date();
  const currentYear = now.getFullYear();
  if (month < 1 || month > 12) return { error: `${fieldLabel} "${text}" တွင် လအမှားဖြစ်နေသည် (Month must be 01-12)`, date: null };
  if (day < 1 || day > 31) return { error: `${fieldLabel} "${text}" တွင် ရက်အမှားဖြစ်နေသည် (Day must be 01-31)`, date: null };
  if (year < minYear || year > currentYear) return { error: `${fieldLabel} "${text}" တွင် ခုနှစ်အမှားဖြစ်နေသည် (Year must be ${minYear}-${currentYear})`, date: null };
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    const maxDays = new Date(year, month, 0).getDate();
    return {
      error: `${fieldLabel} "${text}" မှားနေပါသည် — ${arabicToMyanmarDigits(year)} ခုနှစ် ${arabicToMyanmarDigits(month)} လပိုင်းတွင် ရက်ပေါင်း ${arabicToMyanmarDigits(maxDays)} ရက်သာရှိပါသည် (${month}/${year} only has ${maxDays} days)`,
      date: null,
    };
  }
  if (disallowFuture) {
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (dt > todayMidnight) {
      return {
        error: `${fieldLabel} "${text}" သည် အနာဂတ်ရက်စွဲ ဖြစ်နေပါသည် — ယနေ့ထက်ကျော်လွန်သော ရက်စွဲ မဖြစ်ရပါ (Date cannot be in the future)`,
        date: null,
      };
    }
  }
  return { error: null, date: dt };
};

export const validateDateOfBirth = (text) =>
  parseAndValidateMyanmarDate(text, 'မွေးသက္ကရာဇ်', { required: true, disallowFuture: true, minYear: 1900 }).error;

export const validateSubmissionDate = (text) =>
  parseAndValidateMyanmarDate(text, 'ဖြည့်သွင်းရက်စွဲ', { required: false, disallowFuture: true, minYear: 2020 }).error;

// ── Myanmar Unicode Dictionaries ──
const MYANMAR_SYLLABLE_PAT = /[\u1000-\u1021\u1023-\u1027\u1029\u102A\u103F\u1040-\u1049\u104E](\u1039[\u1000-\u1021]|[\u103B-\u103E\u105A-\u105D])*\u103A?[\u1037\u1038]?/g;

export const DICTS = {
  genders: ['က', 'ကျား', 'မ'],
  religions: ['ဗုဒ္ဓ', 'ခရစ်ယာန်', 'အစ္စလာမ်', 'ဟိန္ဒူ', 'နတ်'],
  nationalities: [
    'တအာင်း', 'ဗမာ', 'ရှမ်း', 'ကချင်', 'ကရင်', 'ချင်း', 'မွန်', 'ရခိုင်',
    'ဝ', 'ပအိုဝ်း', 'ဓနု', 'ကိုးကန့်', 'လားဟူ', 'လီဆူ', 'အင်းသား', 'ကယား',
    'တရုတ်', 'ကုလား', 'ပြည်နယ်ခြားသား',
    'မုန်းဝန်း', 'မုန်းဝန်း (ဗမာ)', 'မုန်းဝန်း(ဗမာ)', 'ခိုလုံလီဆူ', 'ခိုလုံလီရှော',
    'ဂေါ်ရခါး', 'နီပေါလ်', 'အိန္ဒိယ', 'ဘင်္ဂါလီ', 'ပါကစ္စတန်', 'ဘင်္ဂလားဒေ့ရှ်', 'ပန်ချာပီ',
    // ၁။ ကချင်မျိုးနွယ်စု (၁၂ မျိုး)
    'တရုမ်း', 'ဒလောင်', 'ဂျိန်းဖော', 'ဂေါ်ရီ', 'ခခု', 'ဒူလင်း',
    'မရူ (လော်ဝေါ်)', 'မရူ', 'လော်ဝေါ်', 'ရဝမ်',
    'လရှီ (လချိတ်)', 'လရှီ', 'လချိတ်', 'အဇီး (ဇိုင်ဝါး)', 'အဇီး', 'ဇိုင်ဝါး',
    // ၂။ ကယားမျိုးနွယ်စု (၉ မျိုး)
    'ဇယိမ်း', 'ကယန်း (ပဒေါင်)', 'ကယန်း', 'ပဒေါင်', 'ဂေခို', 'ဂေဘား',
    'ပရဲ (ကယော)', 'ပရဲ', 'ကယော', 'မနုမနော', 'ယင်းတလဲ', 'ယင်းဘော်',
    // ၃။ ကရင်မျိုးနွယ်စု (၁၁ မျိုး)
    'ကရင်ဖြူ', 'ပလေကီး (ပလေချီး)', 'ပလေကီး', 'ပလေချီး',
    'မွန်ကရင် (စာဖြူ)', 'မွန်ကရင်', 'စာဖြူ', 'စကောကရင်', 'တလှေပွား',
    'ပကူး', 'ဘွဲ', 'မောနေပွား', 'မိုးပွား', 'ရှူး (ပိုးကရင်)', 'ရှူး', 'ပိုးကရင်',
    // ၄။ ချင်းမျိုးနွယ်စု (၅၃ မျိုး)
    'မယ်တိုင် (ကသည်း)', 'မယ်တိုင်', 'ကသည်း', 'ဆလိုင်း', 'ကလင်တော (လူရှေ)', 'ကလင်တော', 'လူရှေ',
    'ခမီ', 'အဝခမီ', 'ခေါနိုး', 'ခေါင်စို', 'ခေါင်ဆိုင်ချင်း', 'ခွာဆင်းမ်',
    'ခွန်လီ (ခေါ်) ဆင်မ်', 'ခွန်လီ', 'ဆင်မ်', 'ဂန်တဲ့', 'ဂွေးတဲ', 'ငွန်း',
    'ဆီစာန်', 'ဆင်တန်', 'ဆိုင်းဇန်', 'ဇာဟောင်', 'ဇိုတုံး', 'ဇိုဖေ', 'ဇို', 'ဇန်ညှပ်',
    'တပေါင်', 'တီးတိန် (တဲဒင်မ်)', 'တီးတိန်', 'တဲဒင်မ်', 'တေဇန်', 'တိုင်ချွန်း', 'သဒို', 'တောရ်',
    'ဒင်မ်', 'ဒိုင် (ယင်ဒူး)', 'ဒိုင်', 'ယင်ဒူး', 'နာဂ', 'တန်ဒူး', 'မာရင်', 'ပနမ်း',
    'မကန်း', 'မတူ', 'မီရမ် (ခေါ်) မရာ', 'မီရမ်', 'မရာ', 'မီအဲ', 'မွင်း',
    'လူရှိုင်း (လူရှေ)', 'လူရှိုင်း', 'လေးမြို့', 'လင်တဲ', 'လောက်ထူ', 'လိုင်', 'လိုင်ဇို',
    'ဝါကင်းမ် (မရို)', 'ဝါကင်းမ်', 'မရို', 'ဟွာလ်ငို', 'အနူး', 'အနန်', 'အူပူ', 'လျင်းတု',
    'အရှိုချင်း (မြေပြန့်)', 'အရှိုချင်း', 'ရောင်ထု',
    // ၅။ ဗမာမျိုးနွယ်စု (၉ မျိုး)
    'ထားဝယ်', 'မြိတ်', 'ယော', 'ရဘိန်း', 'ကဒူး', 'ကနန်း', 'ဆလုံ', 'ဖွန်း (ဖုန်း)', 'ဖွန်း', 'ဖုန်း',
    // ၇။ ရခိုင်မျိုးနွယ်စု (၇ မျိုး)
    'ကမန်', 'ဒိုင်းနက်', 'မရမာကြီး', 'မြို', 'သက်',
    // ၈။ ရှမ်းမျိုးနွယ်စု (၃၃ မျိုး)
    'ယွန်း (လာအို)', 'ယွန်း', 'လာအို', 'ကွီ', 'ဖျင်', 'ယောင်', 'ဓနော', 'ပလေး', 'အင်',
    'စုံ (ဆံ)', 'စုံ', 'ဆံ', 'ခမူ', 'ကော် (အခါအီကော)', 'ကော်', 'အခါအီကော', 'အခါ', 'အီကော',
    'ခန္တီးရှမ်း', 'ဂုံ (ခွန်)', 'ဂုံ', 'ခွန်', 'တောင်ရိုး', 'ပလောင်', 'မြောင်ဇီး',
    'ယင်းကျား', 'ယင်းနက်', 'ရှမ်းကလေး', 'ရှမ်းကြီး', 'အိုက်ဆွယ်',
    'ပအိုဝ်း (တောင်သူ)', 'တောင်သူ', 'တိုင်းလွယ်', 'တိုင်းလျမ်', 'တိုင်းလုံ', 'တိုင်းလေ့',
    'မိုင်းသာ', 'မောရှမ်း',
  ],
  relationships: [
    'ဦးစီး', 'ဇနီး', 'ခင်ပွန်း', 'သား', 'သမီး', 'မြေး', 'မြစ်',
    'မွေးစားဖခင်', 'မွေးစားမိခင်', 'မွေးစားသား', 'မွေးစားသမီး',
    'မွေးစားအစ်ကို', 'မွေးစားအစ်မ', 'မွေးစားညီ', 'မွေးစားမောင်', 'မွေးစားညီမ',
    'မွေးစားမြေး', 'မွေးစားချွေးမ', 'မွေးစားသားမက်', 'မွေးစားတူ', 'မွေးစားတူမ',
    'မွေးစားအဘိုး', 'မွေးစားအဘွား',
    'မယားပါသား', 'မယားပါသမီး', 'မယားပါမြေး', 'မယားပါချွေးမ', 'မယားပါသားမက်',
    'လင်ပါသား', 'လင်ပါသမီး', 'လင်ပါမြေး', 'လင်ပါချွေးမ', 'လင်ပါသားမက်',
    'ဖခင်', 'မိခင်', 'ပထွေး', 'မိထွေး',
    'ပထွေးပါအစ်ကို', 'ပထွေးပါအစ်မ', 'ပထွေးပါညီ', 'ပထွေးပါမောင်', 'ပထွေးပါညီမ',
    'မိထွေးပါအစ်ကို', 'မိထွေးပါအစ်မ', 'မိထွေးပါညီ', 'မိထွေးပါမောင်', 'မိထွေးပါညီမ',
    'ပထွေးယောက္ခထီး', 'မိထွေးယောက္ခမ',
    'မယားညီအစ်ကို', 'လင်ညီအစ်မ', 'ခမည်းခမက်',
    'အဘိုး', 'အဘွား', 'အစ်ကို', 'အစ်မ', 'ညီ', 'မောင်', 'ညီမ',
    'ချွေးမ', 'သားမက်', 'မြေးချွေးမ', 'မြေးသားမက်', 'မြစ်ချွေးမ', 'မြစ်သားမက်',
    'မြေးချွေးမဝမ်းကွဲ', 'မြေးသားမက်ဝမ်းကွဲ',
    'ယောက္ခထီး', 'ယောက္ခမ', 'ယောက်ဖ', 'ခယ်မ', 'မရီး', 'ညီမရီး', 'ညီ၏ဇနီး', 'ခဲအို', 'မတ်', 'ညီမခင်ပွန်း', 'ယောင်းမ',
    'ဦးလေး', 'အဒေါ်', 'တူ', 'တူမ', 'တူချွေးမ', 'တူသားမက်', 'တူချွေးမဝမ်းကွဲ', 'တူသားမက်ဝမ်းကွဲ',
    'ဝမ်းကွဲ', 'အစ်ကိုဝမ်းကွဲ', 'အစ်မဝမ်းကွဲ', 'ညီဝမ်းကွဲ', 'မောင်ဝမ်းကွဲ', 'ညီမဝမ်းကွဲ',
    'အစ်ကို နှစ်ဝမ်းကွဲ', 'အစ်ကို သုံးဝမ်းကွဲ',
    'အစ်မ နှစ်ဝမ်းကွဲ', 'အစ်မ သုံးဝမ်းကွဲ',
    'ညီ နှစ်ဝမ်းကွဲ', 'ညီ သုံးဝမ်းကွဲ',
    'မောင် နှစ်ဝမ်းကွဲ', 'မောင် သုံးဝမ်းကွဲ',
    'ညီမ နှစ်ဝမ်းကွဲ', 'ညီမ သုံးဝမ်းကွဲ',
    'ပ-အိမ်ထောင် ဇနီး', 'ပ-အိမ်ထောင် ခင်ပွန်း',
    'ပ-အိမ်ထောင် သား', 'ပ-အိမ်ထောင် သမီး',
    'ပ-အိမ်ထောင် ချွေးမ', 'ပ-အိမ်ထောင် သားမက်',
    'ပ-အိမ်ထောင် မြေး',
    'ပ-အိမ်ထောင် မယားပါသား', 'ပ-အိမ်ထောင် မယားပါသမီး',
    'ပ-အိမ်ထောင် လင်ပါသား', 'ပ-အိမ်ထောင် လင်ပါသမီး',
    'ဒု-အိမ်ထောင် ဇနီး', 'ဒု-အိမ်ထောင် ခင်ပွန်း',
    'ဒု-အိမ်ထောင် သား', 'ဒု-အိမ်ထောင် သမီး',
    'ဒု-အိမ်ထောင် ချွေးမ', 'ဒု-အိမ်ထောင် သားမက်',
    'ဒု-အိမ်ထောင် မြေး',
    'ဒု-အိမ်ထောင် မယားပါသား', 'ဒု-အိမ်ထောင် မယားပါသမီး',
    'ဒု-အိမ်ထောင် လင်ပါသား', 'ဒု-အိမ်ထောင် လင်ပါသမီး',
    'တ-အိမ်ထောင် ဇနီး', 'တ-အိမ်ထောင် ခင်ပွန်း',
    'တ-အိမ်ထောင် သား', 'တ-အိမ်ထောင် သမီး',
    'တ-အိမ်ထောင် ချွေးမ', 'တ-အိမ်ထောင် သားမက်',
    'တ-အိမ်ထောင် မြေး',
    // ချွေးမဘက်မှ ဆွေမျိုးများ
    'ချွေးမ၏ အစ်ကို', 'ချွေးမ၏ မောင်', 'ချွေးမ၏ အစ်မ', 'ချွေးမ၏ ညီမ',
    'ချွေးမ၏ ဖခင်', 'ချွေးမ၏ မိခင်', 'ချွေးမ၏ တူ', 'ချွေးမ၏ တူမ',
    'ချွေးမ၏ ဦးလေး', 'ချွေးမ၏ အဒေါ်',
    // သားမက်ဘက်မှ ဆွေမျိုးများ
    'သားမက်၏ အစ်ကို', 'သားမက်၏ ညီ', 'သားမက်၏ အစ်မ', 'သားမက်၏ ညီမ',
    'သားမက်၏ ဖခင်', 'သားမက်၏ မိခင်', 'သားမက်၏ တူ', 'သားမက်၏ တူမ',
    'သားမက်၏ ဦးလေး', 'သားမက်၏ အဒေါ်',
    // ဇနီး / ခင်ပွန်းဘက်မှ တစ်ဆင့်ခံ ဆွေမျိုးများ
    'ယောက်ဖ၏ ဇနီး', 'မရီး၏ ခင်ပွန်း', 'ခယ်မ၏ ခင်ပွန်း', 'မတ်၏ ဇနီး', 'ယောင်းမ၏ ခင်ပွန်း',
    'ဇနီး၏ တူ', 'ဇနီး၏ တူမ', 'ခင်ပွန်း၏ တူ', 'ခင်ပွန်း၏ တူမ',
    'ဇနီး၏ ဦးလေး', 'ဇနီး၏ အဒေါ်', 'ခင်ပွန်း၏ ဦးလေး', 'ခင်ပွန်း၏ အဒေါ်',
    'ဇနီး၏ အဘိုး', 'ဇနီး၏ အဘွား', 'ခင်ပွန်း၏ အဘိုး', 'ခင်ပွန်း၏ အဘွား',
    // ညီအစ်ကိုမောင်နှမများ၏ အိမ်ထောင်ဖက်ဘက်မှ ဆွေမျိုးများ
    'မရီး၏ မောင်', 'မရီး၏ အစ်ကို', 'မရီး၏ ညီမ', 'မရီး၏ အစ်မ', 'မရီး၏ ဖခင်', 'မရီး၏ မိခင်',
    'ခဲအို၏ ညီ', 'ခဲအို၏ အစ်ကို', 'ခဲအို၏ ညီမ', 'ခဲအို၏ အစ်မ', 'ခဲအို၏ ဖခင်', 'ခဲအို၏ မိခင်',
    'ယောင်းမ၏ အစ်ကို', 'ယောင်းမ၏ မောင်', 'ယောင်းမ၏ ညီမ', 'ယောင်းမ၏ အစ်မ',
    // မြေးချွေးမ / မြေးသားမက်ဘက်မှ ဆွေမျိုးများ
    'မြေးချွေးမ၏ အစ်ကို', 'မြေးချွေးမ၏ မောင်', 'မြေးချွေးမ၏ အစ်မ', 'မြေးချွေးမ၏ ညီမ',
    'မြေးချွေးမ၏ ဖခင်', 'မြေးချွေးမ၏ မိခင်',
    'မြေးသားမက်၏ အစ်ကို', 'မြေးသားမက်၏ ညီ', 'မြေးသားမက်၏ အစ်မ', 'မြေးသားမက်၏ ညီမ',
    'မြေးသားမက်၏ ဖခင်', 'မြေးသားမက်၏ မိခင်',
    // မအေတူဖအေကွဲ / ဖအေတူမအေကွဲ ဆွေမျိုးများ
    'မအေတူဖအေကွဲ အစ်ကို', 'မအေတူဖအေကွဲ အစ်မ', 'မအေတူဖအေကွဲ ညီ', 'မအေတူဖအေကွဲ မောင်', 'မအေတူဖအေကွဲ ညီမ',
    'ဖအေတူမအေကွဲ အစ်ကို', 'ဖအေတူမအေကွဲ အစ်မ', 'ဖအေတူမအေကွဲ ညီ', 'ဖအေတူမအေကွဲ မောင်', 'ဖအေတူမအေကွဲ ညီမ',
    'မအေတူဖအေကွဲ တူ', 'မအေတူဖအေကွဲ တူမ', 'ဖအေတူမအေကွဲ တူ', 'ဖအေတူမအေကွဲ တူမ',
    'မအေတူဖအေကွဲ မရီး', 'မအေတူဖအေကွဲ ယောင်းမ', 'မအေတူဖအေကွဲ ခဲအို', 'မအေတူဖအေကွဲ ယောက်ဖ',
    'ဖအေတူမအေကွဲ မရီး', 'ဖအေတူမအေကွဲ ယောင်းမ', 'ဖအေတူမအေကွဲ ခဲအို', 'ဖအေတူမအေကွဲ ယောက်ဖ',
    'မအေတူဖအေကွဲ ဦးလေး', 'မအေတူဖအေကွဲ ဘကြီး', 'မအေတူဖအေကွဲ ဘထွေး', 'မအေတူဖအေကွဲ ဦးရီး',
    'မအေတူဖအေကွဲ အဒေါ်', 'မအေတူဖအေကွဲ ကြီးတော်', 'မအေတူဖအေကွဲ ဒေါ်လေး',
    'ဖအေတူမအေကွဲ ဦးလေး', 'ဖအေတူမအေကွဲ ဘကြီး', 'ဖအေတူမအေကွဲ ဘထွေး', 'ဖအေတူမအေကွဲ ဦးရီး',
    'ဖအေတူမအေကွဲ အဒေါ်', 'ဖအေတူမအေကွဲ ကြီးတော်', 'ဖအေတူမအေကွဲ ဒေါ်လေး',
    'အခြားဆွေမျိုး', 'မှီခို',
  ],
};

const segmentSyllables = (text) => {
  if (!text) return [];
  return text.match(MYANMAR_SYLLABLE_PAT) || [];
};

const getLevenshteinDistance = (a, b) => {
  const tmp = [];
  for (let i = 0; i <= a.length; i++) tmp[i] = [i];
  for (let j = 0; j <= b.length; j++) tmp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      tmp[i][j] = Math.min(
        tmp[i - 1][j] + 1,
        tmp[i][j - 1] + 1,
        tmp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return tmp[a.length][b.length];
};

const RELIGION_ALIASES = {
  'ဗုဒ္ဓဘာသာ': 'ဗုဒ္ဓ',
  'နတ်ကိုးကွယ်': 'နတ်',
  'နတ်ကိုးကွယ်မှု': 'နတ်',
  'ခရစ်ယန်': 'ခရစ်ယာန်',
  'ခရယ': 'ခရစ်ယာန်',
  'အစ္စလမ်': 'အစ္စလာမ်',
  'မူဆလင်': 'အစ္စလာမ်',
  'ဟိန္ဒု': 'ဟိန္ဒူ',
};

const NATIONALITY_ALIASES = {
  'လီရှော': 'ခိုလုံလီရှော',
  'ပလောင်': 'တအာင်း',
  'တအ': 'တအာင်း',
  'သျှမ်း': 'ရှမ်း',
  'မြန်မာ': 'ဗမာ',
  'ကရ': 'ကရင်',
  'နီပေါ': 'နီပေါလ်',
};

const RELATIONSHIP_ALIASES = {
  // ၁. ဦးစီး
  'အိမ်ထောင်ဦးစီး': 'ဦးစီး',
  'ဦးစီးသူ': 'ဦးစီး',
  'အိမ်ဦးစီး': 'ဦးစီး',
  // ၂. ဇနီး
  'ဇနီးမယား': 'ဇနီး',
  'ဇနီးသည်': 'ဇနီး',
  'မယား': 'ဇနီး',
  // ၃. ခင်ပွန်း
  'ခင်ပွန်းသည်': 'ခင်ပွန်း',
  'ယောက်ျား': 'ခင်ပွန်း',
  'လင်': 'ခင်ပွန်း',
  // ၄. သား
  'သားကြီး': 'သား',
  'သားလတ်': 'သား',
  'သားငယ်': 'သား',
  'သားတော်': 'သား',
  // ၅. သမီး
  'သမီးကြီး': 'သမီး',
  'သမီးလတ်': 'သမီး',
  'သမီးငယ်': 'သမီး',
  'သမီးတော်': 'သမီး',
  // ၆. မြေး
  'မြေးယောက်ျား': 'မြေး',
  'မြေးမိန်းမ': 'မြေး',
  'မြေးသား': 'မြေး',
  'မြေးသမီး': 'မြေး',
  // ၇. မြစ်
  'မြစ်ယောက်ျား': 'မြစ်',
  'မြစ်မိန်းမ': 'မြစ်',
  'မြစ်သား': 'မြစ်',
  'မြစ်သမီး': 'မြစ်',
  // ၈. မွေးစားသား
  'မွေးစားသားငယ်': 'မွေးစားသား',
  'မွေးသား': 'မွေးစားသား',
  // ၉. မွေးစားသမီး
  'မွေးစားသမီးငယ်': 'မွေးစားသမီး',
  'မွေးသမီး': 'မွေးစားသမီး',
  // ၁၀. မယားပါသား
  'မယားသား': 'မယားပါသား',
  'မယားပါသားကြီး': 'မယားပါသား',
  // ၁၁. မယားပါသမီး
  'မယားသမီး': 'မယားပါသမီး',
  'မယားပါသမီးကြီး': 'မယားပါသမီး',
  // ၁၂. လင်ပါသား
  'ခင်ပွန်းသား': 'လင်ပါသား',
  'လင်သား': 'လင်ပါသား',
  'ခင်ပွန်းပါသား': 'လင်ပါသား',
  // ၁၃. လင်ပါသမီး
  'ခင်ပွန်းသမီး': 'လင်ပါသမီး',
  'လင်သမီး': 'လင်ပါသမီး',
  'ခင်ပွန်းပါသမီး': 'လင်ပါသမီး',
  // ၁၄. ဖခင်
  'အဖေ': 'ဖခင်',
  'အဖ': 'ဖခင်',
  'ဖေဖေ': 'ဖခင်',
  'ခမည်း': 'ဖခင်',
  // ၁၅. မိခင်
  'အမေ': 'မိခင်',
  'အမိ': 'မိခင်',
  'မေမေ': 'မိခင်',
  'မယ်တော်': 'မိခင်',
  // ၁၆. ပထွေး
  'ထွေးအဖ': 'ပထွေး',
  'အဖေထွေး': 'ပထွေး',
  'ပထွေးတော်': 'ပထွေး',
  // ၁၇. မိထွေး
  'ထွေးအမ': 'မိထွေး',
  'အမေထွေး': 'မိထွေး',
  'မိထွေးတော်': 'မိထွေး',
  // ၁၈. အဘိုး
  'ဖိုးဖိုး': 'အဘိုး',
  'အဖိုး': 'အဘိုး',
  'ဘိုးဘိုး': 'အဘိုး',
  // ၁၉. အဘွား
  'ဖွားဖွား': 'အဘွား',
  'အဖွား': 'အဘွား',
  'ဘွားဘွား': 'အဘွား',
  // ၂၀. အစ်ကို
  'အကို': 'အစ်ကို',
  'ကိုကြီး': 'အစ်ကို',
  'အစ်ကိုကြီး': 'အစ်ကို',
  // ၂၁. အစ်မ
  'မမ': 'အစ်မ',
  'အမ': 'အစ်မ',
  'အစ်မကြီး': 'အစ်မ',
  // ၂၂. ညီ
  'ညီလေး': 'ညီ',
  'ညီငယ်': 'ညီ',
  // ၂၃. မောင်
  'မောင်လေး': 'မောင်',
  'မောင်ငယ်': 'မောင်',
  // ၂၄. ညီမ
  'နှမ': 'ညီမ',
  'ညီမလေး': 'ညီမ',
  'နှမလေး': 'ညီမ',
  // ၂၅. ချွေးမ
  'ချွေးမကြီး': 'ချွေးမ',
  'ချွေးမငယ်': 'ချွေးမ',
  // ၂၆. သားမက်
  'သမက်': 'သားမက်',
  'သားမက်ကြီး': 'သားမက်',
  // ၂၇. မြေးချွေးမ
  'မြေးချွေး': 'မြေးချွေးမ',
  'မြေးရဲ့ချွေးမ': 'မြေးချွေးမ',
  // ၂၈. မြေးသားမက်
  'မြေးသမက်': 'မြေးသားမက်',
  'မြေးရဲ့သားမက်': 'မြေးသားမက်',
  // ၂၉. ယောက္ခထီး
  'ယောက်ခထီး': 'ယောက္ခထီး',
  'ယောက္ခမယောက်ျား': 'ယောက္ခထီး',
  'ယောက္ခထီးကြီး': 'ယောက္ခထီး',
  // ၃၀. ယောက္ခမ
  'ယောက်ခမ': 'ယောက္ခမ',
  'ယောက္ခမမိန်းမ': 'ယောက္ခမ',
  'ယောက္ခမကြီး': 'ယောက္ခမ',
  // ၃၁. ယောက်ဖ
  'ယောက်ဖလေး': 'ယောက်ဖ',
  'ယောက်ဖကြီး': 'ယောက်ဖ',
  'ယောက္ဖ': 'ယောက်ဖ',
  // ၃၂. ခယ်မ
  'ခဲမ': 'ခယ်မ',
  'ခယ်မလေး': 'ခယ်မ',
  // ၃၃. မရီး
  'မရီ': 'မရီး',
  'မရီးကြီး': 'မရီး',
  // ၃၄. ခဲအို
  'ခယ်အို': 'ခဲအို',
  'ခဲအိုကြီး': 'ခဲအို',
  // ၃၅. မတ်
  'မတ်လေး': 'မတ်',
  'မတ်ကြီး': 'မတ်',
  // ၃၆. ယောင်းမ
  'ယောင်းမလေး': 'ယောင်းမ',
  'ယောင်းမကြီး': 'ယောင်းမ',
  // ၃၇. ဦးလေး
  'ဦးကြီး': 'ဦးလေး',
  'ဘကြီး': 'ဦးလေး',
  'ဦးမင်း': 'ဦးလေး',
  'ဘထွေး': 'ဦးလေး',
  // ၃၈. အဒေါ်
  'ဒေါ်လေး': 'အဒေါ်',
  'ဒေါ်ကြီး': 'အဒေါ်',
  'အရီး': 'အဒေါ်',
  'ဒေါ်ဒေါ်': 'အဒေါ်',
  // ၃၉. တူ
  'တူလေး': 'တူ',
  'တူကြီး': 'တူ',
  // ၄၀. တူမ
  'တူမလေး': 'တူမ',
  'တူမကြီး': 'တူမ',
  // ၄၁. တူချွေးမ
  'တူချွေး': 'တူချွေးမ',
  'တူရဲ့ချွေးမ': 'တူချွေးမ',
  // ၄၂. တူသားမက်
  'တူသမက်': 'တူသားမက်',
  'တူရဲ့သားမက်': 'တူသားမက်',
  // ၄၃. ဝမ်းကွဲ
  'ဝမ်းကွဲမောင်နှမ': 'ဝမ်းကွဲ',
  'ဝမ်းကွဲအစ်ကို': 'အစ်ကိုဝမ်းကွဲ',
  'ဝမ်းကွဲညီမ': 'ညီမဝမ်းကွဲ',
  'အစ်ကိုနှစ်ဝမ်းကွဲ': 'အစ်ကို နှစ်ဝမ်းကွဲ',
  'အစ်ကိုသုံးဝမ်းကွဲ': 'အစ်ကို သုံးဝမ်းကွဲ',
  'အစ်မနှစ်ဝမ်းကွဲ': 'အစ်မ နှစ်ဝမ်းကွဲ',
  'အစ်မသုံးဝမ်းကွဲ': 'အစ်မ သုံးဝမ်းကွဲ',
  'ညီနှစ်ဝမ်းကွဲ': 'ညီ နှစ်ဝမ်းကွဲ',
  'ညီသုံးဝမ်းကွဲ': 'ညီ သုံးဝမ်းကွဲ',
  'မောင်နှစ်ဝမ်းကွဲ': 'မောင် နှစ်ဝမ်းကွဲ',
  'မောင်သုံးဝမ်းကွဲ': 'မောင် သုံးဝမ်းကွဲ',
  'ညီမနှစ်ဝမ်းကွဲ': 'ညီမ နှစ်ဝမ်းကွဲ',
  'ညီမသုံးဝမ်းကွဲ': 'ညီမ သုံးဝမ်းကွဲ',
  // ၄၄. အခြားဆွေမျိုး
  'ဆွေမျိုး': 'အခြားဆွေမျိုး',
  'အခြား': 'အခြားဆွေမျိုး',
  'ဆွေကြီး': 'အခြားဆွေမျိုး',
  'ဆွေငယ်': 'အခြားဆွေမျိုး',
  // ၄၅. မှီခို
  'မှီခိုသူ': 'မှီခို',
  'အိမ်ထောင်မှီခို': 'မှီခို',
  'ဧည့်သည်': 'မှီခို',
  // ၄၆–၈၀. မွေးစား / ပထွေး / မိထွေး / မယားပါ / လင်ပါ / ခမည်းခမက်
  'မွေးစားအဖေ': 'မွေးစားဖခင်',
  'မွေးစားဖေဖေ': 'မွေးစားဖခင်',
  'မွေးစားအမေ': 'မွေးစားမိခင်',
  'မွေးစားမေမေ': 'မွေးစားမိခင်',
  'မွေးစားအကို': 'မွေးစားအစ်ကို',
  'မွေးစားမမ': 'မွေးစားအစ်မ',
  'မွေးစားညီလေး': 'မွေးစားညီ',
  'မွေးစားမောင်လေး': 'မွေးစားမောင်',
  'မွေးစားနှမ': 'မွေးစားညီမ',
  'မွေးစားချွေး': 'မွေးစားချွေးမ',
  'မွေးစားသမက်': 'မွေးစားသားမက်',
  'မွေးစားအဖိုး': 'မွေးစားအဘိုး',
  'မွေးစားအဖွား': 'မွေးစားအဘွား',
  'မယားပါချွေး': 'မယားပါချွေးမ',
  'မယားပါသမက်': 'မယားပါသားမက်',
  'လင်ပါချွေး': 'လင်ပါချွေးမ',
  'လင်ပါသမက်': 'လင်ပါသားမက်',
  'ပထွေးပါ အစ်ကို': 'ပထွေးပါအစ်ကို',
  'ပထွေးပါအကို': 'ပထွေးပါအစ်ကို',
  'ပထွေးပါ အစ်မ': 'ပထွေးပါအစ်မ',
  'ပထွေးပါ အမ': 'ပထွေးပါအစ်မ',
  'ပထွေးပါ ညီ': 'ပထွေးပါညီ',
  'ပထွေးပါ မောင်': 'ပထွေးပါမောင်',
  'ပထွေးပါ ညီမ': 'ပထွေးပါညီမ',
  'မိထွေးပါ အစ်ကို': 'မိထွေးပါအစ်ကို',
  'မိထွေးပါအကို': 'မိထွေးပါအစ်ကို',
  'မိထွေးပါ အစ်မ': 'မိထွေးပါအစ်မ',
  'မိထွေးပါ အမ': 'မိထွေးပါအစ်မ',
  'မိထွေးပါ ညီ': 'မိထွေးပါညီ',
  'မိထွေးပါ မောင်': 'မိထွေးပါမောင်',
  'မိထွေးပါ ညီမ': 'မိထွေးပါညီမ',
  'ပထွေးယောက်ခထီး': 'ပထွေးယောက္ခထီး',
  'မိထွေးယောက်ခမ': 'မိထွေးယောက္ခမ',
  'မယားညီအကို': 'မယားညီအစ်ကို',
  'ခမက်': 'ခမည်းခမက်',
};

const getNearestDictMatch = (word, dict, aliases = {}) => {
  if (!word) return null;
  if (aliases[word]) return aliases[word];

  const wordSyllables = segmentSyllables(word);
  let bestScore = Infinity;
  let bestMatch = null;

  for (const entry of dict) {
    const dist = getLevenshteinDistance(word, entry);
    const maxLen = Math.max(word.length, entry.length);
    const entrySyllables = segmentSyllables(entry);
    const sameFirstSyllable =
      wordSyllables.length > 0 &&
      entrySyllables.length > 0 &&
      wordSyllables[0] === entrySyllables[0];
    const isPrefix = entry.startsWith(word) || word.startsWith(entry);

    // Lower score = closer match; reward shared prefix or first syllable
    const effectiveScore = dist - (isPrefix ? 2 : 0) - (sameFirstSyllable ? 1.5 : 0);
    const isReasonableMatch =
      isPrefix ||
      sameFirstSyllable ||
      dist <= Math.max(2, Math.floor(maxLen * 0.55));

    if (isReasonableMatch && effectiveScore < bestScore) {
      bestScore = effectiveScore;
      bestMatch = entry;
    }
  }

  return bestMatch;
};

const getNearestNationality = (word) =>
  getNearestDictMatch(word, DICTS.nationalities, NATIONALITY_ALIASES);

const getNearestRelationship = (word) =>
  getNearestDictMatch(word, DICTS.relationships, RELATIONSHIP_ALIASES);

const getSpellingSuggestion = (word, dict) => {
  if (!word || !dict) return null;
  let minDistance = 999;
  let closestMatch = null;
  for (const entry of dict) {
    const dist = getLevenshteinDistance(word, entry);
    if (dist > 0 && dist <= 2 && dist < minDistance) {
      minDistance = dist;
      closestMatch = entry;
    }
  }
  return closestMatch;
};

const validateDiacriticOrdering = (syllable) => {
  if (!syllable) return null;
  // Strip Kinzi (\u1004\u103A\u1039) so words with Kinzi + vowels (e.g. မင်္ဂလာ, အင်္ဂါ) do not trigger false positives
  const cleaned = syllable.replace(/\u1004\u103A\u1039/g, '');
  const medials = 'ျြွှ', vowels = 'ါာိီုူေဲ', asat = '်', tones = '့း';
  let maxMedialIdx = -1, minVowelIdx = 999, maxVowelIdx = -1, asatIdx = -1, minToneIdx = 999;
  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    if (medials.includes(char)) maxMedialIdx = Math.max(maxMedialIdx, i);
    if (vowels.includes(char)) { minVowelIdx = Math.min(minVowelIdx, i); maxVowelIdx = Math.max(maxVowelIdx, i); }
    if (char === asat) asatIdx = i;
    if (tones.includes(char)) minToneIdx = Math.min(minToneIdx, i);
  }
  if (maxMedialIdx !== -1 && minVowelIdx !== 999 && maxMedialIdx > minVowelIdx)
    return 'မီးစွဲသင်္ကေတများသည် သရသင်္ကေတများ၏ ရှေ့တွင်ရှိရမည် (Medial signs must appear before vowel signs)';
  if (maxVowelIdx !== -1 && asatIdx !== -1 && maxVowelIdx > asatIdx)
    return 'သရသင်္ကေတများသည် အသတ် (်) ၏ ရှေ့တွင်ရှိရမည် (Vowel signs must appear before asat)';
  if (asatIdx !== -1 && minToneIdx !== 999 && asatIdx > minToneIdx)
    return 'အသတ် (်) သည် အောက်ကမြစ်/ဝစ္စပေါက်တို့၏ ရှေ့တွင်ရှိရမည် (Asat must appear before tone marks)';
  if (maxVowelIdx !== -1 && minToneIdx !== 999 && maxVowelIdx > minToneIdx)
    return 'သရသင်္ကေတများသည် အောက်ကမြစ်/ဝစ္စပေါက်တို့၏ ရှေ့တွင်ရှိရမည် (Vowel signs must appear before tone marks)';
  return null;
};

export const validateMyanmarText = (text, fieldKey = null) => {
  if (!text || typeof text !== 'string') return null;
  const str = text.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (str === '' || str === '-') return null;
  const hasMyanmarChars = /[\u1000-\u109F]/.test(str);
  if (!hasMyanmarChars) return null;

  const issues = [];

  if (/([\u102B-\u103E])\1/.test(str)) {
    const match = str.match(/([\u102B-\u103E])\1/);
    const dupChar = match[1];
    let customMsg = `သရ/အသံပြောင်းသင်္ကေတ "${dupChar}" အား နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Duplicate diacritic/vowel sign)`;
    if (dupChar === 'း') customMsg = `ဝစ္စနှစ်လုံးပေါက် (း) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Visarga - e.g. "လားး")`;
    if (dupChar === 'ံ') customMsg = `သေးသေးတင် (ံ) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Anusvara - e.g. "ကံံ")`;
    if (dupChar === '့') customMsg = `အောက်ကမြစ် (့) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Dot-Below - e.g. "က့့")`;
    if (dupChar === 'ါ' || dupChar === 'ာ') customMsg = `ရေးချ (${dupChar}) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double -aa vowel - e.g. "လာာ")`;
    if (dupChar === 'ိ') customMsg = `လုံးကြီးတင် (ိ) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Lon-gyi-tin)`;
    if (dupChar === 'ီ') customMsg = `ဆံခတ် (ီ) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double San-khat - e.g. "ဒီီ")`;
    if (dupChar === 'ု' || dupChar === 'ူ') customMsg = `တစ်ချောင်းငင်/နှစ်ချောင်းငင် (${dupChar}) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Lower Vowel - e.g. "သူူ")`;
    if (dupChar === '်') customMsg = `အသတ် (်) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Asat - e.g. "မင်း်")`;
    if (dupChar === 'ျ') customMsg = `ယပင့် (ျ) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Ya-Pin - e.g. "ကျျ")`;
    if (dupChar === 'ြ') customMsg = `ရရစ် (ြ) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Ya-Yit - e.g. "ကြြ")`;
    if (dupChar === 'ွ') customMsg = `ဝဆွဲ (ွ) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Wa-Sway - e.g. "ကွွ")`;
    if (dupChar === 'ှ') customMsg = `ဟထိုး (ှ) နှစ်ကြိမ်ဆက်တိုက် ထပ်ရိုက်မိနေပါသည် (Double Ha-Hto - e.g. "လှှ")`;
    issues.push(customMsg);
  }

  if (/[\u102D\u102E\u1036][\u102D\u102E\u1036]/.test(str)) {
    const match = str.match(/([\u102D\u102E\u1036])([\u102D\u102E\u1036])/);
    if (match && match[1] !== match[2]) {
      issues.push(`အပေါ်တင်သရများ ထပ်ဆင့်ငြိစွန်းနေပါသည် "${match[1]}" နှင့် "${match[2]}" (Upper Vowel Clash - e.g. "နီိ")`);
    }
  }
  if (/[\u102F\u1030][\u102F\u1030]/.test(str)) {
    const match = str.match(/([\u102F\u1030])([\u102F\u1030])/);
    if (match && match[1] !== match[2]) {
      issues.push(`အောက်ဆွဲသရများ ထပ်ဆင့်ငြိစွန်းနေပါသည် "${match[1]}" နှင့် "${match[2]}" (Lower Vowel Clash - e.g. "ထူု")`);
    }
  }

  if (/[\u1023\u1024\u1025\u1027\u1028\u1029\u102A][\u102B-\u103E]/.test(str)) {
    const match = str.match(/([\u1023\u1024\u1025\u1027\u1028\u1029\u102A])([\u102B-\u103E])/);
    issues.push(`အသံပြည့်သရ "${match[1]}" ပေါ်တွင် နောက်ထပ် သရသင်္ကေတ "${match[2]}" ထပ်ဆင့်မွမ်းမံခြင်းမှာ အမှားဖြစ်ပါသည် (Redundant independent vowel marking)`);
  }
  if (/ဦ[\u102B-\u1037\u1039-\u103E]/.test(str)) {
    const match = str.match(/ဦ([\u102B-\u1037\u1039-\u103E])/);
    issues.push(`အသံပြည့်သရ "ဦ" ပေါ်တွင် နောက်ထပ် သရသင်္ကေတ "${match[1]}" ထပ်ဆင့်မွမ်းမံခြင်းမှာ အမှားဖြစ်ပါသည် (Redundant independent vowel marking)`);
  }

  if (/\u1004\u103A\u1039([\u1000-\u1021])\1/.test(str)) {
    const match = str.match(/\u1004\u103A\u1039([\u1000-\u1021])\1/);
    issues.push(`ကင်းစီး (င်္) အောက်တွင် ဗျည်း "${match[1]}" နှစ်ကြိမ်ထပ်နေပါသည် (Kinzi duplication - e.g. "မင်္ဂဂါ")`);
  }

  if (/(\u1039)\1/.test(str)) issues.push('မမှန်ကန်သော ပေါင်းစပ်မှု - Stacking mark (္) ဆင့်ထပ်နေပါသည် (Duplicate virama)');
  if (/\u1031[^\u1000-\u102A\u1040-\u1049]*\u1031/.test(str)) issues.push('ေသင်္ကေတ တစ်လုံးထက်ပို၍ ရှေ့ဆင့်နောက်ဆင့် ဖြစ်နေပါသည် (Multiple ေ in sequence)');

  const syllablesForECheck = segmentSyllables(str);
  for (const syl of syllablesForECheck) {
    const eCount = (syl.match(/\u1031/g) || []).length;
    if (eCount > 1) {
      issues.push(`သတ်ပုံမှားယွင်းနေပါသည် - စာလုံး "${syl}" တွင် ေ တစ်လုံးထက်ပိုနေပါသည်`);
      break;
    }
  }
  if (/\u1039[^\u1000-\u102A]/.test(str)) issues.push('ဗျည်းဆင့်သင်္ကေတ (္) ပြီးနောက် ဗျည်းအက္ခရာ မရှိပါ (Invalid stacking)');
  if (/\u1039$/.test(str)) issues.push('စာသားအဆုံးတွင် ဗျည်းဆင့်သင်္ကေတ (္) မရှိရပါ (Stacking mark at end)');

  const syllables = segmentSyllables(str);
  for (const syl of syllables) {
    const orderingError = validateDiacriticOrdering(syl);
    if (orderingError) {
      issues.push(`အစီအစဉ်လွဲမှားမှု "${syl}": ${orderingError}`);
    }
  }

  if (fieldKey) {
    if (fieldKey === 'religious') {
      if (!DICTS.religions.some(r => r === str)) {
        const sugg = RELIGION_ALIASES[str] || getSpellingSuggestion(str, DICTS.religions);
        if (sugg) {
          issues.push(`ဘာသာ "${str}" သည် စံစာရင်းတွင် မပါဝင်ပါ — အနီးစပ်ဆုံး "${sugg}" ကို ဆိုလိုပါသလား? (Did you mean "${sugg}"?)`);
        } else {
          issues.push(`ဘာသာ "${str}" သည် သတ်မှတ်ထားသော ဘာသာစာရင်း (${DICTS.religions.join('၊ ')}) တွင် မပါဝင်ပါ (Invalid religion: "${str}")`);
        }
      }
    } else if (fieldKey === 'nationality' || fieldKey === 'resident_status') {
      if (/[+\-/:=]/.test(str)) {
        issues.push('လူမျိုးအကွက်တွင် "+" သို့မဟုတ် ပေါင်းစပ်သင်္ကေတများ မသုံးရပါ — ဖခင်၏ လူမျိုးအတိုင်း လူမျိုးတစ်ခုတည်းသာ ဖြည့်သွင်းပါ (Single nationality only — follow father\'s nationality; "+" is not allowed)');
      } else if (!DICTS.nationalities.some(r => r === str)) {
        const sugg = getNearestNationality(str);
        if (sugg) {
          issues.push(`လူမျိုး "${str}" သည် စံစာရင်းတွင် မပါဝင်ပါ — အနီးစပ်ဆုံး "${sugg}" ကို ဆိုလိုပါသလား? (Did you mean "${sugg}"?)`);
        } else {
          issues.push(`လူမျိုး "${str}" သည် သတ်မှတ်ထားသော လူမျိုးစာရင်း (${DICTS.nationalities.join('၊ ')}) တွင် မပါဝင်ပါ (Invalid nationality: "${str}")`);
        }
      }
    } else if (fieldKey === 'household_relationship') {
      if (!DICTS.relationships.some(r => r === str)) {
        const sugg = getNearestRelationship(str);
        if (sugg) {
          issues.push(`တော်စပ်ပုံ "${str}" သည် စံစာရင်းတွင် မပါဝင်ပါ — အနီးစပ်ဆုံး "${sugg}" ကို ဆိုလိုပါသလား? (Did you mean "${sugg}"?)`);
        } else {
          issues.push(`တော်စပ်ပုံ "${str}" သည် သတ်မှတ်ထားသော တော်စပ်ပုံစာရင်း (${DICTS.relationships.join('၊ ')}) တွင် မပါဝင်ပါ (Invalid household relationship: "${str}")`);
        }
      }
    }
  }

  if (fieldKey !== 'occupation') {
    const myanmarSegments = str.split(/[\s,\-\/\.\(\)\+0-9၀-၉]+/);
    for (const seg of myanmarSegments) {
      if (/[\u1000-\u109F]/.test(seg) && /[a-zA-Z]/.test(seg)) {
        issues.push('အင်္ဂလိပ်စာလုံးနှင့် မြန်မာစာလုံး ရောနှောမသုံးရပါ (Latin characters mixed with Myanmar)');
        break;
      }
    }
  }

  return issues.length > 0 ? issues.join('; ') : null;
};

// ── Auto-correct helpers ──
export const autoCorrectDistrict = (value) => {
  if (!value || typeof value !== 'string') return value;
  const str = value.trim();
  if (str === '') return str;
  const m = str.match(/^(.+?)ခရိုင်$/);
  if (m && !str.includes(' ခရိုင်')) return `${m[1].trim()} ခရိုင်`;
  return str;
};

export const autoCorrectTownship = (value) => {
  if (!value || typeof value !== 'string') return value;
  const str = value.trim();
  if (str === '') return str;
  const m = str.match(/^(.+?)မြို့နယ်$/);
  if (m && !str.includes(' မြို့နယ်')) return `${m[1].trim()} မြို့နယ်`;
  return str;
};

export const autoCorrectWardVillageGroup = (value) => {
  if (!value || typeof value !== 'string') return value;
  const raw = value.trim();
  if (raw === '') return raw;

  const segments = raw
    .split(/[,၊]/)
    .map((part) => {
      let seg = part.trim();
      if (!seg) return '';
      seg = seg.replace(/ရက်ကွက်/g, 'ရပ်ကွက်');
      seg = seg.replace(/ရပ်ကွပ်/g, 'ရပ်ကွက်');
      seg = seg.replace(/ကျေးရွာအုပ်စု/g, 'အုပ်စု');
      seg = seg.replace(/ရွာအုပ်စု/g, 'အုပ်စု');
      seg = seg.replace(/ကျေးရွာ/g, 'ရွာ');

      const suffixMatch = seg.match(/^(.+?)\s*(ရပ်ကွက်|ရွာ|အုပ်စု)$/);
      if (suffixMatch) {
        const baseName = suffixMatch[1].trim();
        if (baseName) return `${baseName} ${suffixMatch[2]}`;
      }
      return seg;
    })
    .filter(Boolean);

  return segments.join(', ');
};

export const formatHouseholdNo = (value) => {
  if (!value) return value;
  let v = String(value).replace(/\s*-\s*/g, '-');
  v = v.replace(/-/g, ' - ');
  v = v.replace(/  +/g, ' ').trim();
  return v;
};

// ── Strict validators ──
export const validateHouseholdNo = (value) => {
  if (!value || typeof value !== 'string' || value.trim() === '') return 'အိမ်ထောင်စုနံပါတ် မဖြစ်မနေလိုအပ်ပါသည်';
  const str = value.trim();
  if (str === 'UNKNOWN' || str === 'UNKNOWN-1') return 'အိမ်ထောင်စုနံပါတ်သည် "UNKNOWN" ဖြစ်လို့မရပါ';
  if (/[/.,၊]/.test(str)) return 'ခွဲပြားခြင်း အမှတ်များဖြစ်သော /, ., နှင့် , များကို မသုံးရပါ - ဟိုင်ဖင် (-) သာသုံးပါ';

  if (/ရပ်ကွက်|ရွာ|အုပ်စု/.test(str)) {
    return 'ရပ်ကွက်၊ ရွာ၊ အုပ်စု ဟူသော စကားလုံးများ မပါဝင်ရပါ — ဥပမာ "ဟိုခိုရပ်ကွက်-၂" အစား "ဟိုခို-၂" ဟုရေးပါ။ နံပါတ်တပ် ရပ်ကွက်ဖြစ်ပါက "ရပ်ကွက်-၁" အစား "မိုင်းဘော်(၁)-၁" ကဲ့သို့ မြို့/ရပ်ကွက်အမှတ်(နံပါတ်)-အိမ်ထောင်စုနံပါတ် ပုံစံဖြင့် ရေးရမည်';
  }

  const hhNoRegex = /^[a-zA-Z\u1000-\u109F\s]+(?:\s*\([a-zA-Z\u1000-\u109F0-9၀-၉\s]+\))?\s*[-–—]\s*[0-9၀-၉]+$/;
  if (!hhNoRegex.test(str)) return 'ပုံစံမမှန်ပါ - "အမည်-နံပါတ်" သို့မဟုတ် "အမည်(၁)-နံပါတ်" ပုံစံဖြစ်ရမည် (ဥပမာ - ကောင်းတပ်-၁၊ မိုင်းဘော်(၁)-၁)';

  const seqMatch = str.match(/[-–—]\s*([0-9၀-၉]+)$/);
  if (seqMatch && parseInt(myanmarToArabicDigits(seqMatch[1]), 10) === 0) {
    return `အိမ်ထောင်စုနံပါတ် "${str}" ၏ အမှတ်စဉ်သည် ၀ (0) မဖြစ်ရပါ — ၁ မှ စတင်ရပါမည် (Household sequence number cannot be 0; must start from 1)`;
  }
  return null;
};

export const validateTaangLandId = (value) => {
  if (!value || typeof value !== 'string' || value.trim() === '') return null;
  const str = value.trim();

  if (!str.startsWith('No - ')) {
    return 'နံပါတ်ပုံစံသည် "No - " ဖြင့် စတင်ရပါမည် (ဥပမာ - No - 01001412000123456)';
  }

  const numericPart = str.substring(5);
  if (!/^[0-9]+$/.test(numericPart)) {
    return 'Ta\'ang Land ID နံပါတ်ကို English နံပါတ်ဖြင့်သာ ဖြည့်သွင်းရပါမည် (English digits only)';
  }

  if (numericPart.length < 15 || numericPart.length > 19) {
    return `Ta'ang Land ID နံပါတ်သည် ဂဏန်း ၁၅ လုံးမှ ၁၉ လုံးအတွင်း ဖြစ်ရပါမည် — မြို့နယ်ကုဒ်အတို (ဥပမာ No - 01003) ကိုသာ မထည့်ရပါ (Must be 15-19 digits, e.g. No - 01001412000123456)`;
  }
  return null;
};

export const validateTaangLandIdDobMatch = (taangLandId, dobDate, rawDobText = '') => {
  if (!taangLandId || typeof taangLandId !== 'string' || taangLandId.trim() === '') return null;
  if (validateTaangLandId(taangLandId) !== null) return null;
  if (!(dobDate instanceof Date) || Number.isNaN(dobDate.getTime())) return null;

  const digits = String(taangLandId).trim().substring(5);
  const rest = digits.slice(5);

  const d = dobDate.getDate();
  const m = dobDate.getMonth() + 1;
  const y = dobDate.getFullYear();

  const dd = String(d).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const candidates = Array.from(new Set([
    `${d}${m}${y}`,
    `${dd}${m}${y}`,
    `${d}${mm}${y}`,
    `${dd}${mm}${y}`,
  ]));

  const isMatch = candidates.some(
    (cand) => rest.startsWith(cand) && /^\d{4,6}$/.test(rest.slice(cand.length))
  );
  if (isMatch) return null;

  const embeddedMatch = rest.match(/^(\d{2,4}(?:19|20)\d{2})/);
  const embeddedPreview = embeddedMatch
    ? embeddedMatch[1]
    : rest.slice(0, Math.max(0, rest.length - 6));
  const dobDisplay = rawDobText || `${d}.${m}.${y}`;

  return `Ta'ang Land ID "${taangLandId}" အတွင်းရှိ မွေးသက္ကရာဇ်ဂဏန်း (${embeddedPreview}) သည် မွေးသက္ကရာဇ်ကော်လံ "${dobDisplay}" (${d}${m}${y}) နှင့် မကိုက်ညီပါ — ID နံပါတ် သို့မဟုတ် မွေးသက္ကရာဇ်ကို ပြန်လည်စစ်ဆေးပါ (DOB encoded in Ta'ang Land ID does not match Date of birth column)`;
};

export const validatePreviousId = (value) => {
  if (!value || typeof value !== 'string') return null;
  const str = value.trim();
  if (str === '' || str === '-' || str.toLowerCase() === 'n/a' || str.toLowerCase() === 'na' || str === 'မရှိ') {
    return null;
  }

  const nrcRegex = /^(?:[၁-၉]|၁[၀-၄])\/[\u1000-\u102A\u103B-\u103E]+\([\u1000-\u103E]+\)[၀-၉]{6}$/;
  if (nrcRegex.test(str)) {
    return null;
  }

  const codeRegex = /^(?:[A-Z]{2,10}|[\u1000-\u102A]{2,10})-(?:[0-9]{4,8}|[၀-၉]{4,8})$/;
  if (codeRegex.test(str)) {
    return null;
  }

  const legacyIdRegex = /^([A-Z]{1,2}\/)?[A-Z]{1,4}(\/[A-Z])?[-/ ]?[0-9]{4,6}(\(D\)|\/D)?$/;
  if (legacyIdRegex.test(str)) {
    return null;
  }

  if (str.includes('/') && !/^[A-Za-z]/.test(str)) {
    const slashParts = str.split('/');
    const statePart = slashParts[0];

    const stateNum = parseInt(myanmarToArabicDigits(statePart), 10);
    if (isNaN(stateNum) || stateNum < 1 || stateNum > 14) {
      return `တိုင်း/ပြည်နယ် အမှတ်စဉ် မှားယွင်းနေပါသည် "${statePart}" - ၁ မှ ၁၄ အတွင်း ဖြစ်ရပါမည် (State code must be 1 to 14, e.g. ၁၃/)`;
    }

    if (!str.includes('(') || !str.includes(')')) {
      return `နိုင်ငံသားစိစစ်ရေးကတ် အမျိုးအစား ကွင်းစကွင်းပိတ် ထည့်သွင်းရန် လိုအပ်ပါသည် (ဥပမာ - (နိုင်))`;
    }

    const digitsMatch = str.match(/[၀-၉0-9]+$/);
    if (!digitsMatch || digitsMatch[0].length !== 6) {
      return `မှတ်ပုံတင်နံပါတ်အဆုံးတွင် ဂဏန်း ၆ လုံး ဖြစ်ရပါမည် (ဥပမာ - ၀၅၀၉၈၃)`;
    }

    return `Previous ID No. "${str}" ပုံစံမမှန်ပါ။ စံပုံစံ - "၁၃/နမတ(နိုင်)၀၅၀၉၈၃"`;
  }

  if (str.includes('-')) {
    const parts = str.split('-');
    const prefix = parts[0].trim();
    const digits = parts[1] ? parts[1].trim() : '';

    if (!/^[A-Z]{1,10}$/.test(prefix) && !/^[\u1000-\u102A]{2,10}$/.test(prefix)) {
      return `ရှေ့အက္ခရာကုဒ် "${prefix}" ပုံစံမမှန်ပါ — စာလုံးအကြီးဖြင့် ရေးပါ (ဥပမာ - A, BG, NTU, E/KME, SH/LSO, RGN/A သို့မဟုတ် မတန)`;
    }

    if (!/^(?:[0-9]{4,8}|[၀-၉]{4,8})$/.test(digits)) {
      return `ဟိုင်ဖင် (-) နောက်တွင် English ဂဏန်း သို့မဟုတ် မြန်မာဂဏန်း ၄ မှ ၈ လုံး ထည့်သွင်းရပါမည် — ရောနှောမသုံးရပါ (ဥပမာ - NTU-127191 သို့မဟုတ် MNTN-၀၀၁၂၇၄)`;
    }

    return `Previous ID No. "${str}" ပုံစံမမှန်ပါ။ စံပုံစံ - "NTU-127191", "MNTN-၀၀၁၂၇၄" သို့မဟုတ် "၁၃/နမတ(နိုင်)၀၅၀၉၈၃"`;
  }

  return `Previous ID No. "${str}" ပုံစံမမှန်ပါ။ စံပုံစံ - "၁၃/နမတ(နိုင်)၀၅၀၉၈၃", "NTU-127191", "E/KME-292998", "SH/LSO-123456", "A-123456" သို့မဟုတ် "MNTN-၀၀၁၂၇၄" ဖြစ်ရပါမည်`;
};

const detectWardVillageGroupType = (value) => {
  if (!value || typeof value !== 'string') return 'unknown';
  const str = value.trim();
  if (str.includes('ရပ်ကွက်')) return 'ward';
  if (str.includes('အုပ်စု')) return 'group';
  if (str.includes('ရွာ')) return 'village';
  return 'unknown';
};

const GENDER_NEUTRAL_RELATIONSHIPS = new Set([
  'ဦးစီး',
  'မြေး',
  'မြစ်',
  'ဝမ်းကွဲ',
  'အခြားဆွေမျိုး',
  'မှီခို',
  'ခမည်းခမက်',
  'မယားညီအစ်ကို',
  'လင်ညီအစ်မ',
]);

const MALE_ONLY_ROLES = [
  'ခင်ပွန်း', 'ဖခင်', 'သားမက်', 'သား', 'အစ်ကို', 'မောင်', 'ညီ',
  'အဘိုး', 'ဦးလေး', 'ဘကြီး', 'ဘထွေး', 'ဦးရီး', 'တူ',
  'ယောက်ဖ', 'ယောက္ခထီး', 'ခဲအို', 'မတ်', 'ပထွေး',
];

const FEMALE_ONLY_ROLES = [
  'ဇနီး', 'မိခင်', 'ချွေးမ', 'သမီး', 'အစ်မ', 'ညီမ',
  'အဘွား', 'အဒေါ်', 'ကြီးတော်', 'ဒေါ်လေး', 'တူမ',
  'ခယ်မ', 'ယောက္ခမ', 'ညီမရီး', 'မရီး', 'ယောင်းမ', 'မိထွေး',
];

const GENDERED_ROLE_ENTRIES = [
  ...MALE_ONLY_ROLES.map((role) => ({ role, expected: 'male' })),
  ...FEMALE_ONLY_ROLES.map((role) => ({ role, expected: 'female' })),
].sort((a, b) => b.role.length - a.role.length);

const getExpectedGenderForRelationship = (relationship) => {
  const rel = String(relationship ?? '')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!rel || GENDER_NEUTRAL_RELATIONSHIPS.has(rel)) return null;

  // 1. If possessive ("၏"), take the final person role after the last "၏"
  let role = rel.includes('၏') ? rel.slice(rel.lastIndexOf('၏') + 1).trim() : rel;

  // 2. Strip trailing cousin modifiers (e.g. "အစ်ကို နှစ်ဝမ်းကွဲ" -> "အစ်ကို", "မြေးချွေးမဝမ်းကွဲ" -> "မြေးချွေးမ")
  role = role.replace(/\s*(?:နှစ်|သုံး)?ဝမ်းကွဲ$/, '').trim();

  // 3. Take the final space-separated token (e.g. "ပ-အိမ်ထောင် ဇနီး" -> "ဇနီး", "မအေတူဖအေကွဲ အစ်ကို" -> "အစ်ကို")
  if (role.includes(' ')) {
    const parts = role.split(' ').filter(Boolean);
    role = parts[parts.length - 1];
  }

  if (!role || GENDER_NEUTRAL_RELATIONSHIPS.has(role)) return null;

  // 4. Match exact or longest gendered suffix (e.g. "မြေးချွေးမ" -> "ချွေးမ", "ညီမခင်ပွန်း" -> "ခင်ပွန်း")
  for (const entry of GENDERED_ROLE_ENTRIES) {
    if (role === entry.role || role.endsWith(entry.role)) {
      return entry.expected;
    }
  }

  return null;
};

export const validateGenderRelationshipConsistency = (gender, relationship) => {
  const g = String(gender ?? '').replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();
  const rel = String(relationship ?? '').replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();
  if (!g || !rel) return null;

  const expected = getExpectedGenderForRelationship(rel);
  if (expected === 'male' && g === 'မ') {
    return `တော်စပ်ပုံ "${rel}" သည် အမျိုးသားဖြစ်ရမည် — ကျား/မ အကွက်တွင် "${g}" ဟု မှားယွင်းနေပါသည် (Male-only relationship "${rel}" cannot have gender "မ")`;
  }
  if (expected === 'female' && (g === 'က' || g === 'ကျား')) {
    return `တော်စပ်ပုံ "${rel}" သည် အမျိုးသမီးဖြစ်ရမည် — ကျား/မ အကွက်တွင် "${g}" ဟု မှားယွင်းနေပါသည် (Female-only relationship "${rel}" cannot have gender "${g}")`;
  }
  return null;
};

export const validateGender = (value) => {
  if (value === null || value === undefined) return null;
  const str = String(value).replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (str === '') return null;
  if (!DICTS.genders.includes(str)) {
    return `ကျား/မ အကွက်တွင် "${str}" သည် ခွင့်ပြုထားသော စာလုံးမဟုတ်ပါ — "က"၊ "ကျား" သို့မဟုတ် "မ" တစ်ခုတည်းသာ ဖြည့်သွင်းရပါမည် (Only "က", "ကျား", or "မ" is allowed)`;
  }
  return null;
};

export const validateWardVillageGroup = (value) => {
  if (!value || typeof value !== 'string' || value.trim() === '') return 'ရပ်ကွက်/ရွာ/အုပ်စု မဖြစ်မနေလိုအပ်ပါသည်';
  const raw = value.trim();
  if (/ရက်ကွက်|ရပ်ကွပ်/.test(raw)) {
    return 'စာလုံးပေါင်းမှားနေပါသည် — "ရပ်ကွက်" ဟု မှန်ကန်စွာ ရေးသားပါ';
  }
  if (/ကျေးရွာအုပ်စု|ရွာအုပ်စု/.test(raw)) {
    return '"ကျေးရွာအုပ်စု / ရွာအုပ်စု" ဟု မရေးရပါ — "အုပ်စု" ဟုသာ ရေးသားပါ';
  }
  if (/ကျေးရွာ/.test(raw)) {
    return '"ကျေးရွာ" ဟု မရေးရပါ — "ရွာ" ဟုသာ ရေးသားပါ';
  }
  if (raw.includes('၊')) {
    return 'ရွာနှင့် အုပ်စုကြားတွင် မြန်မာပုဒ်ဖြတ် (၊) မသုံးရပါ — English ကော်မာ (,) သာ သုံးပါ';
  }
  const segments = raw.split(',').map(s => s.trim()).filter(Boolean);
  for (const seg of segments) {
    if (seg === 'ရပ်ကွက်' || seg === 'ရွာ' || seg === 'အုပ်စု') {
      return `ရပ်ကွက် / ရွာ / အုပ်စု အမည် မပါရှိပါ — "${seg}" ရှေ့တွင် အမည်ဖြည့်သွင်းပါ (Location name required before "${seg}", e.g. "အောင်ချမ်းသာ ${seg}")`;
    }
    if (
      (seg.endsWith('ရပ်ကွက်') && !seg.endsWith(' ရပ်ကွက်')) ||
      (seg.endsWith('ရွာ') && !seg.endsWith(' ရွာ')) ||
      (seg.endsWith('အုပ်စု') && !seg.endsWith(' အုပ်စု'))
    ) {
      return `အမည်နှင့် "ရပ်ကွက် / ရွာ / အုပ်စု" ကြားတွင် Space bar တစ်ချက် ခြားပေးရမည် (ဥပမာ — "အောင်မေတ္တာ ရပ်ကွက်") (Single space required before suffix)`;
    }
    if (/\s{2,}(ရပ်ကွက်|ရွာ|အုပ်စု)$/.test(seg)) {
      return `အမည်နှင့် "ရပ်ကွက် / ရွာ / အုပ်စု" ကြားတွင် Space bar တစ်ချက်တည်းသာ ခြားရပါမည် (Only a single space allowed before suffix)`;
    }
    const suffixMatch = seg.match(/^(.+) (ရပ်ကွက်|ရွာ|အုပ်စု)$/);
    if (!suffixMatch || !suffixMatch[1].trim()) {
      return `"${seg}" သည် " ရပ်ကွက်" ၊ " ရွာ" သို့မဟုတ် " အုပ်စု" ဖြင့် အဆုံးသတ်ရမည် — ဥပမာ "အောင်မေတ္တာ ရပ်ကွက်" ၊ "အောင်ချမ်းသာ ရွာ" ၊ "အောင်မင်္ဂလာ အုပ်စု" (Each segment must end with " ရပ်ကွက်", " ရွာ", or " အုပ်စု")`;
    }
  }
  return null;
};

// ============ EXCEL HEADER MAPPING ============

export const STANDARD_CSV_HEADERS = [
  'Household No.',
  'Name',
  'Date of birth',
  'Gender',
  "Father's Name",
  "Mother's Name",
  'Household Relationship',
  'Occupation',
  'Previous ID No.',
  "Ta'ang Land ID No.",
  'Nationality',
  'Resident Status',
  'Religious',
  'House NO.',
  'Ward / Village / Group',
  'Township',
  'District',
  'Submission Date',
];

export const ExcelHeaderMap = {
  'Household No.': 'household_no',
  'Name': 'name',
  'Date of birth': 'date_of_birth',
  'Gender': 'gender',
  "Father's Name": 'fathers_name',
  "Mother's Name": 'mothers_name',
  'Household Relationship': 'household_relationship',
  'Occupation': 'occupation',
  'Previous ID No.': 'previous_id_no',
  'Previous ID No': 'previous_id_no',
  'Previous ID': 'previous_id_no',
  'Previous Id No.': 'previous_id_no',
  'Previous Id No': 'previous_id_no',
  'Previous Id': 'previous_id_no',
  "Ta'ang Land ID No.": 'taang_land_id_no',
  'Nationality': 'nationality',
  'Resident Status': 'resident_status',
  'Religious': 'religious',
  'House NO.': 'house_no',
  'House No.': 'house_no',
  'House No': 'house_no',
  'Ward / Village / Group': 'ward_village_group',
  'Township': 'township',
  'District': 'district',
  'Submission Date': 'submission_date',
};

const normalizeHeaderText = (h) =>
  String(h ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u2018\u2019\u02BC`]/g, "'")
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

const NORMALIZED_HEADER_MAP = Object.fromEntries(
  Object.entries(ExcelHeaderMap).map(([k, v]) => [normalizeHeaderText(k), v])
);

const resolveHeaderKey = (h) => NORMALIZED_HEADER_MAP[normalizeHeaderText(h)] || null;

const KEY_TO_CANONICAL_HEADER = {};
for (const header of STANDARD_CSV_HEADERS) {
  const key = resolveHeaderKey(header);
  if (key && !KEY_TO_CANONICAL_HEADER[key]) {
    KEY_TO_CANONICAL_HEADER[key] = header;
  }
}

export const formatDateCellToMyanmar = (val) => {
  if (!(val instanceof Date) || Number.isNaN(val.getTime())) return '';
  // Guard against SheetJS cellDates timezone/rounding shifts (e.g. 23:59:xx of previous UTC day or UTC+06:30 midnight)
  const adjusted =
    val.getUTCHours() >= 12
      ? new Date(val.getTime() + 12 * 60 * 60 * 1000)
      : val;
  const dd = String(adjusted.getUTCDate()).padStart(2, '0');
  const mm = String(adjusted.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = String(adjusted.getUTCFullYear());
  return arabicToMyanmarDigits(`${dd}.${mm}.${yyyy}`);
};

export const MYANMAR_FIELDS = [
  { key: 'name', label: 'အမည်' },
  { key: 'fathers_name', label: 'အဖေရဲ့အမည်' },
  { key: 'mothers_name', label: 'အမေရဲ့အမည်' },
  { key: 'household_relationship', label: 'တော်စပ်ပုံ' },
  { key: 'occupation', label: 'အလုပ်အကိုင်' },
  { key: 'nationality', label: 'လူမျိုး' },
  { key: 'religious', label: 'ဘာသာ' },
  { key: 'ward_village_group', label: 'ရပ်ကွက်/ရွာ/အုပ်စု' },
  { key: 'township', label: 'မြို့နယ်' },
  { key: 'district', label: 'ခရိုင်' },
  { key: 'resident_status', label: 'နေထိုင်ခွင့်အဆင့်' },
];

export const FieldLabels = {
  household_no: 'အိမ်ထောင်စုနံပါတ်',
  name: 'အမည်',
  date_of_birth: 'မွေးသက္ကရာဇ်',
  gender: 'ကျား/မ',
  fathers_name: 'အဖေရဲ့အမည်',
  mothers_name: 'အမေရဲ့အမည်',
  household_relationship: 'တော်စပ်ပုံ',
  occupation: 'အလုပ်အကိုင်',
  previous_id_no: 'ယခင်အမှတ်စဉ်',
  nationality: 'လူမျိုး',
  resident_status: 'နေထိုင်ခွင့်အဆင့်',
  religious: 'ဘာသာ',
  house_no: 'အိမ်နံပါတ်',
  ward_village_group: 'ရပ်ကွက်/ရွာ/အုပ်စု',
  township: 'မြို့နယ်',
  district: 'ခရိုင်',
  submission_date: 'ဖြည့်သွင်းရက်စွဲ',
};

// ============ FILE READING & PROCESSING ============

export const excelToJson = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array', cellText: true, cellDates: true });
        const sheetNames = workbook.SheetNames || [];
        const firstSheet = workbook.Sheets[sheetNames[0]];
        const merges = Array.isArray(firstSheet?.['!merges']) ? firstSheet['!merges'] : [];
        const rawRows = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' });
        const jsonData = rawRows.map((row) =>
          Array.isArray(row)
            ? row.map((val) => (val instanceof Date ? formatDateCellToMyanmar(val) : val))
            : row
        );
        resolve({ jsonData, sheetNames, merges });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file. Please verify the file is not corrupted.'));
    reader.readAsArrayBuffer(file);
  });
};

const cleanText = (val) =>
  String(val ?? '')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export const stripLocationSuffix = (seg) =>
  cleanText(seg)
    .replace(/\s+(ရပ်ကွက်|အုပ်စု|ရွာ)$/, '')
    .trim();

export const toMyanmarSkeleton = (text) => {
  if (!text) return '';
  return String(text)
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    // Strip tone marks: visarga (း), dot-below (့), anusvara (ံ)
    .replace(/[\u1038\u1037\u1036]/g, '')
    // Normalize vowel length pairs: ါ->ာ, ီ->ိ, ူ->ု
    .replace(/\u102B/g, '\u102C')
    .replace(/\u102E/g, '\u102D')
    .replace(/\u1030/g, '\u102F')
    // Collapse whitespace and remove parentheses/hyphens for skeleton comparison only
    .replace(/[\s()\-–—]/g, '');
};

const LOCALITY_MODIFIER_PAIRS = [
  ['အထက်', 'အောက်'],
  ['အရှေ့', 'အနောက်'],
  ['တောင်', 'မြောက်'],
  ['ဟောင်း', 'သစ်'],
  ['ကြီး', 'လေး'],
  ['မ', 'ခွဲ'],
];

const hasLocalityModifier = (str, mod) => {
  if (mod.length === 1) {
    const esc = mod.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:\\(\\s*${esc}\\s*\\)|(?:^|\\s)${esc}(?=\\s|$)|${esc}$)`).test(str);
  }
  return str.includes(mod);
};

const stripLocalityModifier = (str, mod) => {
  const esc = mod.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (mod.length === 1) {
    return str
      .replace(new RegExp(`(?:\\(\\s*${esc}\\s*\\)|(?:^|\\s)${esc}(?=\\s|$)|${esc}$)`, 'g'), '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return str
    .replace(new RegExp(`(?:\\(\\s*${esc}\\s*\\)|${esc})`, 'g'), '')
    .replace(/\s+/g, ' ')
    .trim();
};

export const isDistinctLegitimatePair = (baseA, baseB) => {
  const a = cleanText(baseA);
  const b = cleanText(baseB);
  if (!a || !b) return false;

  // 1. Differing ward/village numbers (e.g. မိုင်းဘော်(၁) vs မိုင်းဘော်(၂), ပန်လုံ ၁ vs ပန်လုံ ၂)
  const digitsA = (myanmarToArabicDigits(a).match(/\d+/g) || []).join(',');
  const digitsB = (myanmarToArabicDigits(b).match(/\d+/g) || []).join(',');
  if ((digitsA || digitsB) && digitsA !== digitsB) {
    return true;
  }

  // 2. Standard Myanmar locality modifier pairs (e.g. ဟောင်း/သစ်, အထက်/အောက်, ကြီး/လေး)
  for (const [mod1, mod2] of LOCALITY_MODIFIER_PAIRS) {
    const aHas1 = hasLocalityModifier(a, mod1);
    const aHas2 = hasLocalityModifier(a, mod2);
    const bHas1 = hasLocalityModifier(b, mod1);
    const bHas2 = hasLocalityModifier(b, mod2);

    if ((aHas1 && !aHas2 && bHas2 && !bHas1) || (aHas2 && !aHas1 && bHas1 && !bHas2)) {
      const coreA = toMyanmarSkeleton(stripLocalityModifier(a, aHas1 ? mod1 : mod2));
      const coreB = toMyanmarSkeleton(stripLocalityModifier(b, bHas1 ? mod1 : mod2));
      if (coreA && coreA === coreB) {
        return true;
      }
    }
  }

  return false;
};

const MALE_NAME_PREFIXES = ['ဦး', 'မောင်', 'ကို', 'မိုင်း', 'စိုင်း', 'ခွန်', 'ဆလိုင်း'];
const FEMALE_NAME_PREFIXES = ['ဒေါ်', 'လွေး', 'နန်း'];
const MALE_MA_EXCEPTIONS = [
  'မောင်', 'မိုင်း', 'မင်း', 'မြတ်', 'မြင့်', 'မိုး', 'မြ', 'မာန်', 'မာဃ',
  'မျိုး', 'မန်း', 'မွန်', 'မော်', 'မဟာ', 'မြိုင်', 'မြေ', 'မေတ္တာ', 'မှူး',
  'မာ', 'မြဲ', 'မြင်', 'မြို့', 'မုန်', 'မေ',
];

const DEPENDENT_NON_ADULT_OCCUPATIONS = new Set([
  '',
  '-',
  'မှီခို',
  'မရှိ',
  'ကလေး',
  'မူကြို',
  'ကျောင်းသား',
  'ကျောင်းသူ',
]);

const ADULT_LABOR_OCCUPATIONS = new Set([
  'တောင်သူ',
  'တောင်ယာ',
  'လယ်ယာ',
  'လက်ဖက်',
  'ဝန်ထမ်း',
  'ယာဉ်မောင်း',
  'ကုန်သည်',
  'ရောင်းဝယ်',
  'ပင်စင်စား',
]);

const calculateExactAgeYears = (dobDate, refDate = new Date()) => {
  if (!(dobDate instanceof Date) || Number.isNaN(dobDate.getTime())) return null;
  let age = refDate.getFullYear() - dobDate.getFullYear();
  const monthDiff = refDate.getMonth() - dobDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && refDate.getDate() < dobDate.getDate())) {
    age--;
  }
  return age;
};

const checkGenderNamePrefixWarning = (name, gender) => {
  const n = cleanText(name);
  const g = cleanText(gender);
  if (!n || !g) return null;

  if (g === 'မ' && MALE_NAME_PREFIXES.some((p) => n.startsWith(p))) {
    return `အမည် "${n}" သည် အမျိုးသားအမည်ရှေ့ဆက်ဖြင့် စတင်သော်လည်း ကျား/မ အကွက်တွင် "${g}" ဖြစ်နေပါသည် — မှန်ကန်မှု ရှိ/မရှိ ပြန်လည်စစ်ဆေးပါ (Name prefix suggests male, but gender is "မ")`;
  }

  const isFemalePrefix =
    FEMALE_NAME_PREFIXES.some((p) => n.startsWith(p)) ||
    (n.startsWith('မ') && !MALE_MA_EXCEPTIONS.some((ex) => n.startsWith(ex)));
  if ((g === 'က' || g === 'ကျား') && isFemalePrefix) {
    return `အမည် "${n}" သည် အမျိုးသမီးအမည်ရှေ့ဆက်ဖြင့် စတင်သော်လည်း ကျား/မ အကွက်တွင် "${g}" ဖြစ်နေပါသည် — မှန်ကန်မှု ရှိ/မရှိ ပြန်လည်စစ်ဆေးပါ (Name prefix suggests female, but gender is "${g}")`;
  }

  return null;
};

const mapToSortedCounts = (countMap) =>
  Array.from(countMap.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count);

export const processData = (rawData, meta = {}) => {
  if (!rawData || rawData.length < 2) {
    throw new Error('ဖိုင်ထဲတွင် ဒေတာစာကြောင်းများ မရှိပါ (Excel file is empty or has no data rows)');
  }

  const headers = rawData[0].map(h => String(h ?? '').trim());
  const rows = rawData.slice(1);

  const matchedKeys = new Set();
  const seenKeyHeaders = new Map();
  const unknownHeaders = [];
  headers.forEach((h) => {
    if (!h) return;
    const key = resolveHeaderKey(h);
    if (key) {
      matchedKeys.add(key);
      if (!seenKeyHeaders.has(key)) seenKeyHeaders.set(key, []);
      seenKeyHeaders.get(key).push(h);
    } else {
      unknownHeaders.push(h);
    }
  });

  const duplicateHeaders = Array.from(seenKeyHeaders.entries())
    .filter(([, list]) => list.length > 1)
    .map(([key, list]) => ({ key, headers: list }));

  const requiredStandardKeys = [
    'household_no',
    'name',
    'date_of_birth',
    'gender',
    'household_relationship',
    'nationality',
    'resident_status',
    'religious',
    'ward_village_group',
    'township',
    'district',
  ];
  const missingStandardHeaders = requiredStandardKeys.filter(k => !matchedKeys.has(k));

  let currentHouseholdNo = '';
  let currentWard = '';
  let currentTownship = '';
  let currentDistrict = '';

  const errorByRow = new Map();
  const validRowByRow = new Map();
  const warnings = [];
  const pendingRowOccErrors = new Map();
  const allRowsList = [];
  const todayRef = new Date();
  let processedCount = 0;
  let blankFathersNameCount = 0;
  let blankMothersNameCount = 0;
  let missingBothParentsCount = 0;
  let blankOccupationCount = 0;

  const addRowError = (rowNumber, parsedRow, field, value, issue) => {
    validRowByRow.delete(rowNumber);
    if (errorByRow.has(rowNumber)) {
      const existing = errorByRow.get(rowNumber).spellingIssues;
      const alreadyExists = existing.some(
        (e) => e.field === field && e.value === value && e.issue === issue
      );
      if (!alreadyExists) {
        existing.push({ field, value, issue });
      }
    } else {
      errorByRow.set(rowNumber, {
        rowNumber,
        data: parsedRow,
        missingFields: [],
        spellingIssues: [{ field, value, issue }],
        severity: 'error',
      });
    }
  };

  for (const dup of duplicateHeaders) {
    addRowError(
      0,
      { name: '', household_no: '' },
      'Header ကော်လံ ထပ်နေမှု',
      dup.headers.join(' / '),
      `Excel ပထမတန်းတွင် ကော်လံခေါင်းစဉ်များ (${dup.headers.join('၊ ')}) သည် တူညီသော အကွက် "${dup.key}" သို့ ထပ်နေပါသည် — ပိုနေသော ကော်လံကို ဖျက်ပေးပါ (Duplicate mapped headers for "${dup.key}": ${dup.headers.join(', ')})`
    );
  }

  rows.forEach((row, index) => {
    const rowData = {};
    headers.forEach((header, i) => {
      const key = resolveHeaderKey(header);
      if (key) {
        const rawCell = row[i];
        rowData[key] =
          rawCell instanceof Date
            ? formatDateCellToMyanmar(rawCell)
            : rawCell !== undefined && rawCell !== null
              ? String(rawCell).trim()
              : '';
      }
    });

    const hasAnyValue = Object.values(rowData).some(val => val !== undefined && val !== null && String(val).trim() !== '');
    if (!hasAnyValue) return;

    const rawHn = cleanText(rowData.household_no);
    const rawRel = cleanText(rowData.household_relationship);
    const rawWard = cleanText(rowData.ward_village_group);
    const rawTownship = cleanText(rowData.township);
    const rawDistrict = cleanText(rowData.district);

    const isHeadMissingHn = rawRel === 'ဦးစီး' && rawHn === '';

    if (rawHn !== '') {
      currentHouseholdNo = rawHn;
    } else if (isHeadMissingHn) {
      // Do NOT silently carry forward previous Household No. on a new head row
      currentHouseholdNo = '';
    } else if (processedCount === 0 && rawHn === '') {
      currentHouseholdNo = 'UNKNOWN-1';
    }

    if (rawWard !== '') currentWard = rawWard;
    if (rawTownship !== '') currentTownship = rawTownship;
    if (rawDistrict !== '') currentDistrict = rawDistrict;

    const cell = (key) => (rowData[key] || '').trim();

    const parsedRow = {
      rowNumber: index + 2,
      household_no: currentHouseholdNo,
      name: cell('name'),
      date_of_birth: cell('date_of_birth'),
      gender: cell('gender'),
      fathers_name: cell('fathers_name'),
      mothers_name: cell('mothers_name'),
      household_relationship: cell('household_relationship'),
      occupation: normalizeOccupation(cell('occupation')),
      previous_id_no: cell('previous_id_no'),
      taang_land_id_no: cell('taang_land_id_no'),
      nationality: cell('nationality'),
      resident_status: cell('resident_status'),
      religious: cell('religious'),
      house_no: cell('house_no'),
      ward_village_group: currentWard,
      township: currentTownship,
      district: currentDistrict,
      submission_date: cell('submission_date'),
      address: `${cell('house_no')}, ${currentWard}, ${currentTownship}, ${currentDistrict}`,
    };

    processedCount++;
    const rowNum = index + 2;
    const rowItem = { rowNumber: rowNum, data: parsedRow, rawHn, rawRel, dobDate: null, ageYears: null };
    allRowsList.push(rowItem);

    const missingFields = [];
    if (!parsedRow.name || parsedRow.name.trim() === '') missingFields.push('အမည်');
    if (!parsedRow.household_no || parsedRow.household_no.trim() === '' || parsedRow.household_no === 'UNKNOWN-1') missingFields.push('အိမ်ထောင်စုနံပါတ်');
    if (!parsedRow.date_of_birth || parsedRow.date_of_birth.trim() === '') missingFields.push('မွေးသက္ကရာဇ်');
    if (!parsedRow.ward_village_group || parsedRow.ward_village_group.trim() === '') missingFields.push('ရပ်ကွက်/ရွာ/အုပ်စု');
    if (!parsedRow.township || parsedRow.township.trim() === '') missingFields.push('မြို့နယ်');
    if (!parsedRow.district || parsedRow.district.trim() === '') missingFields.push('ခရိုင်');
    if (!parsedRow.gender || parsedRow.gender.trim() === '') missingFields.push('ကျား/မ');
    if (!parsedRow.household_relationship || parsedRow.household_relationship.trim() === '') missingFields.push('တော်စပ်ပုံ');
    if (!cleanText(parsedRow.nationality)) missingFields.push('လူမျိုး');
    if (!cleanText(parsedRow.resident_status)) missingFields.push('နေထိုင်ခွင့်အဆင့်');
    if (!cleanText(parsedRow.religious)) missingFields.push('ဘာသာ');

    const spellingIssues = [];
    let hasCriticalError = false;

    if (isHeadMissingHn) {
      spellingIssues.push({
        field: 'အိမ်ထောင်စုနံပါတ်',
        value: '(ဗလာ)',
        issue: 'အိမ်ထောင်ဦးစီး (ဦးစီး) အသစ်တိုင်းတွင် အိမ်ထောင်စုနံပါတ် (Household No.) အသစ်ကို မဖြစ်မနေ ဖြည့်သွင်းရပါမည် — အိမ်ထောင်စုနှစ်ခု ပေါင်းစပ်မသွားစေရန် ရှေ့မှနံပါတ်ကို အလိုအလျောက် ဆက်မယူပါ (New household head "ဦးစီး" must explicitly enter a new Household No. to avoid merging two households)',
      });
      hasCriticalError = true;
    }

    // ── Zawgyi / Non-Unicode font check (strict verification, no auto-conversion) ──
    const ZAWGYI_CHECK_FIELDS = [
      { key: 'household_no', label: 'အိမ်ထောင်စုနံပါတ်' },
      { key: 'gender', label: 'ကျား/မ' },
      ...MYANMAR_FIELDS,
      { key: 'previous_id_no', label: 'ယခင်အမှတ်စဉ်' },
      { key: 'house_no', label: 'အိမ်နံပါတ်' },
    ];
    const zawgyiFields = new Set();
    for (const zf of ZAWGYI_CHECK_FIELDS) {
      const val = parsedRow[zf.key];
      if (val && isZawgyi(val)) {
        zawgyiFields.add(zf.key);
        spellingIssues.push({
          field: zf.label,
          value: val,
          issue: 'ဇော်ဂျီဖောင့် (Zawgyi) ဖြင့် ရိုက်နှိပ်ထားပါသည် — Pyidaungsu ယူနီကုဒ် (Unicode) ဖြင့်သာ ရိုက်နှိပ်ပါ (Zawgyi detected; Unicode required)',
        });
        hasCriticalError = true;
      }
    }

    Object.keys(rowData).forEach(key => {
      if (key !== 'taang_land_id_no' && key !== 'previous_id_no' && key !== 'house_no' && key !== 'occupation') {
        const rawVal = rowData[key];
        if (rawVal && /[a-zA-Z0-9]/.test(rawVal)) {
          const label = FieldLabels[key] || key;
          let customMsg = `အင်္ဂလိပ်စာလုံး သို့မဟုတ် အင်္ဂလိပ်ဂဏန်းများ လုံးဝမသုံးရပါ - မြန်မာစာနှင့် မြန်မာဂဏန်းများကိုသာ သုံးရပါမည်။`;
          if (key === 'date_of_birth') {
            customMsg = `မွေးသက္ကရာဇ်တွင် အင်္ဂလိပ်ဂဏန်း သို့မဟုတ် အင်္ဂလိပ်စာလုံးများ လုံးဝမသုံးရပါ - မြန်မာဂဏန်းများကိုသာ သုံးရပါမည် (ဥပမာ - ၁၂.၃.၁၉၉၉)`;
          } else if (key === 'submission_date') {
            customMsg = `ဖြည့်သွင်းရက်စွဲတွင် အင်္ဂလိပ်ဂဏန်း သို့မဟုတ် အင်္ဂလိပ်စာလုံးများ လုံးဝမသုံးရပါ - မြန်မာဂဏန်းများကိုသာ သုံးရပါမည် (ဥပမာ - ၁၀.၁၀.၂၀၂၆)`;
          }
          spellingIssues.push({ field: label, value: rawVal, issue: customMsg });
          hasCriticalError = true;
        }
      }
    });

    if (!isHeadMissingHn) {
      const hnError = validateHouseholdNo(parsedRow.household_no);
      if (hnError) {
        spellingIssues.push({ field: 'အိမ်ထောင်စုနံပါတ်', value: parsedRow.household_no, issue: hnError });
        hasCriticalError = true;
      }
    }

    for (const field of MYANMAR_FIELDS) {
      if (zawgyiFields.has(field.key)) continue;
      const issue = validateMyanmarText(parsedRow[field.key], field.key);
      if (issue) spellingIssues.push({ field: field.label, value: parsedRow[field.key], issue });
    }

    const dobRes = parseAndValidateMyanmarDate(parsedRow.date_of_birth, 'မွေးသက္ကရာဇ်', {
      required: true,
      disallowFuture: true,
    });
    const subDateRes = /[a-zA-Z0-9]/.test(parsedRow.submission_date)
      ? { error: null, date: null }
      : parseAndValidateMyanmarDate(parsedRow.submission_date, 'ဖြည့်သွင်းရက်စွဲ', {
        required: false,
        disallowFuture: true,
        minYear: 2020,
      });
    if (subDateRes.error) {
      spellingIssues.push({ field: 'ဖြည့်သွင်းရက်စွဲ', value: parsedRow.submission_date, issue: subDateRes.error });
      hasCriticalError = true;
    }

    if (dobRes.error) {
      spellingIssues.push({ field: 'မွေးသက္ကရာဇ်', value: parsedRow.date_of_birth, issue: dobRes.error });
    } else if (dobRes.date) {
      rowItem.dobDate = dobRes.date;
      if (subDateRes.date && dobRes.date > subDateRes.date) {
        spellingIssues.push({
          field: 'မွေးသက္ကရာဇ်',
          value: parsedRow.date_of_birth,
          issue: `မွေးသက္ကရာဇ် (${parsedRow.date_of_birth}) သည် ဖြည့်သွင်းရက်စွဲ (${parsedRow.submission_date}) ထက် နောက်ကျနေပါသည် (Date of birth cannot be after submission date)`,
        });
        hasCriticalError = true;
      }
      const ageRefDate = subDateRes.date && dobRes.date <= subDateRes.date ? subDateRes.date : todayRef;
      rowItem.ageYears = calculateExactAgeYears(dobRes.date, ageRefDate);
    }

    const occClean = cleanText(parsedRow.occupation);
    const fNameClean = cleanText(parsedRow.fathers_name);
    const mNameClean = cleanText(parsedRow.mothers_name);
    const hasFatherName = Boolean(fNameClean && fNameClean !== '-');
    const hasMotherName = Boolean(mNameClean && mNameClean !== '-');

    if (!hasFatherName) blankFathersNameCount++;
    if (!hasMotherName) blankMothersNameCount++;

    // At least one of Father's Name or Mother's Name is required (Hard Error if both are blank)
    if (!hasFatherName && !hasMotherName) {
      missingBothParentsCount++;
      missingFields.push('အဖေ သို့မဟုတ် အမေအမည်');
      spellingIssues.push({
        field: 'အဖေ / အမေအမည်',
        value: '(ဗလာ)',
        issue: `အဖေရဲ့အမည် သို့မဟုတ် အမေရဲ့အမည် အနည်းဆုံးတစ်ခု မဖြစ်မနေ ဖြည့်သွင်းရပါမည် (At least Father's Name or Mother's Name is required)`,
      });
      hasCriticalError = true;
    }

    // Blank Occupation (Hard Error)
    if (!occClean || occClean === '-') {
      blankOccupationCount++;
      spellingIssues.push({
        field: 'အလုပ်အကိုင် (ဗလာ)',
        value: occClean || '(ဗလာ)',
        issue: `အလုပ်အကိုင် (Occupation) မဖြည့်သွင်းရသေးပါ — မဖြစ်မနေ ဖြည့်သွင်းပေးပါ (Occupation is blank)`,
      });
      hasCriticalError = true;
    }

    // Row-level Age & Family / Occupation Logic Checks (Hard Errors)
    if (rowItem.ageYears !== null) {
      const age = rowItem.ageYears;
      const ageMm = arabicToMyanmarDigits(age);

      // 2c: Underage Head or Spouse
      if (age < 15 && (rawRel === 'ဦးစီး' || rawRel === 'ဇနီး' || rawRel === 'ခင်ပွန်း')) {
        spellingIssues.push({
          field: 'အသက် နှင့် တော်စပ်ပုံ',
          value: `${rawRel} (${ageMm} နှစ်)`,
          issue: `တော်စပ်ပုံ "${rawRel}" ၏ အသက်သည် ${ageMm} နှစ် (၁၅ နှစ်အောက်) ဖြစ်နေပါသည် — မွေးသက္ကရာဇ် သို့မဟုတ် တော်စပ်ပုံကို ပြန်လည်စစ်ဆေးပါ (Underage household head/spouse: ${age} years old)`,
        });
        hasCriticalError = true;
      }

      // 2d: Student Occupation vs. Age
      if ((occClean === 'ကျောင်းသား' || occClean === 'ကျောင်းသူ') && (age < 4 || age > 30)) {
        spellingIssues.push({
          field: 'အသက် နှင့် အလုပ်အကိုင်',
          value: `${occClean} (${ageMm} နှစ်)`,
          issue: `အလုပ်အကိုင် "${occClean}" ဖြစ်သော်လည်း အသက် ${ageMm} နှစ် ဖြစ်နေပါသည် (ပုံမှန် ၄ မှ ၃၀ နှစ်အတွင်း) — မွေးသက္ကရာဇ် သို့မဟုတ် အလုပ်အကိုင်ကို ပြန်လည်စစ်ဆေးပါ (Unusual student age: ${age} years old)`,
        });
        hasCriticalError = true;
      }

      // 2e: Young Child with Adult Occupation
      if (occClean && occClean !== '-') {
        if (age < 6 && !DEPENDENT_NON_ADULT_OCCUPATIONS.has(occClean)) {
          spellingIssues.push({
            field: 'အသက် နှင့် အလုပ်အကိုင်',
            value: `${occClean} (${ageMm} နှစ်)`,
            issue: `အသက် ${ageMm} နှစ် (၆ နှစ်အောက်) ကလေးငယ်တွင် အလုပ်အကိုင် "${occClean}" ဖြည့်သွင်းထားပါသည် — မှန်ကန်မှု ရှိ/မရှိ ပြန်လည်စစ်ဆေးပါ (Young child age ${age} has non-dependent occupation "${occClean}")`,
          });
          hasCriticalError = true;
        } else if (age < 10 && ADULT_LABOR_OCCUPATIONS.has(occClean)) {
          spellingIssues.push({
            field: 'အသက် နှင့် အလုပ်အကိုင်',
            value: `${occClean} (${ageMm} နှစ်)`,
            issue: `အသက် ${ageMm} နှစ် (၁၀ နှစ်အောက်) ကလေးငယ်တွင် လူကြီးအလုပ်အကိုင် "${occClean}" ဖြည့်သွင်းထားပါသည် — မှန်ကန်မှု ရှိ/မရှိ ပြန်လည်စစ်ဆေးပါ (Child under 10 age ${age} has adult occupation "${occClean}")`,
          });
          hasCriticalError = true;
        }
      }
    }

    // Offline 3-Layer Occupation Spell-Check (All findings enforced as Hard Errors)
    if (!zawgyiFields.has('occupation')) {
      const occCheck = checkOccupationRow(parsedRow.occupation, parsedRow.gender);
      if (occCheck) {
        if (occCheck.severity === 'error') {
          spellingIssues.push({
            field: occCheck.field,
            value:
              occCheck.field === 'ကျား/မ နှင့် အလုပ်အကိုင်'
                ? `${parsedRow.gender} / ${parsedRow.occupation}`
                : parsedRow.occupation,
            issue: occCheck.issue,
          });
          hasCriticalError = true;
        } else if (occCheck.severity === 'warning') {
          pendingRowOccErrors.set(rowNum, {
            rowNumber: rowNum,
            data: parsedRow,
            field: occCheck.field,
            value: parsedRow.occupation,
            issue: occCheck.issue,
          });
        }
      }
    }

    if (!zawgyiFields.has('gender')) {
      const genderError = validateGender(parsedRow.gender);
      if (genderError) {
        spellingIssues.push({ field: 'ကျား/မ', value: parsedRow.gender, issue: genderError });
        hasCriticalError = true;
      } else {
        const consistencyError = validateGenderRelationshipConsistency(
          parsedRow.gender,
          parsedRow.household_relationship
        );
        if (consistencyError) {
          spellingIssues.push({
            field: 'ကျား/မ နှင့် တော်စပ်ပုံ',
            value: `${parsedRow.gender} / ${parsedRow.household_relationship}`,
            issue: consistencyError,
          });
          hasCriticalError = true;
        }
        const nameGenderWarn = checkGenderNamePrefixWarning(parsedRow.name, parsedRow.gender);
        if (nameGenderWarn) {
          spellingIssues.push({
            field: 'အမည် နှင့် ကျား/မ',
            value: `${parsedRow.name} (${parsedRow.gender})`,
            issue: nameGenderWarn,
          });
          hasCriticalError = true;
        }
      }
    }

    const wardError = validateWardVillageGroup(parsedRow.ward_village_group);
    if (wardError) spellingIssues.push({ field: 'ရပ်ကွက်/ရွာ/အုပ်စု', value: parsedRow.ward_village_group, issue: wardError });

    if (parsedRow.district && parsedRow.district.includes('ရူကော')) {
      spellingIssues.push({
        field: 'ခရိုင်',
        value: parsedRow.district,
        issue: `ခရိုင်အမည် "${parsedRow.district}" သည် စံစာရင်းတွင် မပါဝင်ပါ — "မန်တုံ ခရိုင်" ကို ဆိုလိုပါသလား?`,
      });
    } else if (parsedRow.district && !parsedRow.district.endsWith(' ခရိုင်')) {
      spellingIssues.push({ field: 'ခရိုင်', value: parsedRow.district, issue: '" ခရိုင်" ဟူသောစကားလုံးဖြင့် အဆုံးသတ်ရမည်။ ဥပမာ — "မန်တုံ ခရိုင်"' });
    }

    if (parsedRow.township && !parsedRow.township.endsWith(' မြို့နယ်')) {
      spellingIssues.push({ field: 'မြို့နယ်', value: parsedRow.township, issue: '" မြို့နယ်" ဟူသောစကားလုံးဖြင့် အဆုံးသတ်ရမည်။ ဥပမာ — "နမ္မတူ မြို့နယ်"' });
    }

    const prevIdError = validatePreviousId(parsedRow.previous_id_no);
    if (prevIdError) {
      spellingIssues.push({ field: 'ယခင်အမှတ်စဉ်', value: parsedRow.previous_id_no, issue: prevIdError });
      hasCriticalError = true;
    }

    const tlidError = validateTaangLandId(parsedRow.taang_land_id_no);
    if (tlidError) {
      spellingIssues.push({ field: 'တအာင်းပြည်မြေအမှတ်', value: parsedRow.taang_land_id_no, issue: tlidError });
      hasCriticalError = true;
    } else if (parsedRow.taang_land_id_no && rowItem.dobDate) {
      const tlidDobError = validateTaangLandIdDobMatch(
        parsedRow.taang_land_id_no,
        rowItem.dobDate,
        parsedRow.date_of_birth
      );
      if (tlidDobError) {
        spellingIssues.push({
          field: 'တအာင်းပြည်မြေအမှတ် နှင့် မွေးသက္ကရာဇ်',
          value: `${parsedRow.taang_land_id_no} / ${parsedRow.date_of_birth}`,
          issue: tlidDobError,
        });
        hasCriticalError = true;
      }
    }

    if (missingFields.length > 0 || hasCriticalError || spellingIssues.length > 0) {
      errorByRow.set(rowNum, { rowNumber: rowNum, data: parsedRow, missingFields, spellingIssues, severity: 'error' });
    } else {
      validRowByRow.set(rowNum, parsedRow);
    }
  });

  if (processedCount === 0) {
    throw new Error('ဒေတာဖြည့်သွင်းထားသော စာကြောင်းများ မတွေ့ရှိပါ (No populated data rows found beneath header row)');
  }

  // ============ CROSS-ROW & FILE-LEVEL INTEGRITY CHECKS ============

  const householdGroups = new Map();
  const seenBlocks = new Map();
  let prevHnBlock = null;

  const tlidMap = new Map();
  const prevIdMap = new Map();
  const personMap = new Map();
  const personMotherFallbackMap = new Map();

  const districtRowsMap = new Map();
  const townshipRowsMap = new Map();
  const locationCountMap = new Map();
  const wardSegments = new Map();
  const groupSegments = new Map();
  const villageSegments = new Map();
  const hnPrefixes = new Map();
  const religionCountMap = new Map();
  const nationalityCountMap = new Map();
  const occupationCountMap = new Map();

  const trackSegment = (map, value, item, hnKey) => {
    if (!value) return;
    if (!map.has(value)) map.set(value, { rows: [], households: new Set() });
    const entry = map.get(value);
    entry.rows.push(item);
    if (hnKey && hnKey !== 'UNKNOWN-1') entry.households.add(hnKey);
  };

  let headCount = 0;
  let maleCount = 0;
  let femaleCount = 0;

  const getCanonicalHouseholdNoKey = (hn) =>
    cleanText(hn).replace(/\s*[-–—]\s*/g, '-');

  for (const item of allRowsList) {
    const { rowNumber, data, rawRel } = item;
    const hnKey = getCanonicalHouseholdNoKey(data.household_no);

    if (rawRel === 'ဦးစီး') headCount++;
    const gClean = cleanText(data.gender);
    if (gClean === 'က' || gClean === 'ကျား') maleCount++;
    else if (gClean === 'မ') femaleCount++;

    // Group households & detect non-contiguous duplicate Household No. (Rules 1B & 1C)
    if (hnKey && hnKey !== 'UNKNOWN-1') {
      if (!householdGroups.has(hnKey)) householdGroups.set(hnKey, []);
      householdGroups.get(hnKey).push(item);

      if (hnKey !== prevHnBlock) {
        if (seenBlocks.has(hnKey)) {
          const firstRow = seenBlocks.get(hnKey);
          addRowError(
            rowNumber,
            data,
            'အိမ်ထောင်စုနံပါတ်',
            data.household_no,
            `အိမ်ထောင်စုနံပါတ် "${hnKey}" သည် Row ${firstRow} တွင် ပါဝင်ပြီးနောက် အခြားအိမ်ထောင်စုကြားခံ၍ ထပ်မံပေါ်လာပါသည် — အိမ်ထောင်စုတစ်ခုတည်းကို တစ်ဆက်တည်းထားပါ သို့မဟုတ် နံပါတ်အသစ်ပေးပါ (Non-contiguous duplicate Household No. "${hnKey}", first appeared at Row ${firstRow})`
          );
        } else {
          seenBlocks.set(hnKey, rowNumber);
        }
        prevHnBlock = hnKey;
      }

      const prefixMatch = hnKey.match(/^(.+?)\s*[-–—]\s*[0-9၀-၉]+$/);
      if (prefixMatch) {
        const prefix = prefixMatch[1].trim();
        trackSegment(hnPrefixes, prefix, item, hnKey);
      }
    }

    // Rule 2A: Duplicate Ta'ang Land ID No. (canonical digit matching)
    const canonicalTlid = getCanonicalTaangLandIdKey(data.taang_land_id_no);
    if (canonicalTlid) {
      if (!tlidMap.has(canonicalTlid)) tlidMap.set(canonicalTlid, []);
      tlidMap.get(canonicalTlid).push(item);
    }

    // Rule 2B: Duplicate Previous ID No.
    const rawPrevId = cleanText(data.previous_id_no);
    if (
      rawPrevId !== '' &&
      rawPrevId !== '-' &&
      rawPrevId.toLowerCase() !== 'n/a' &&
      rawPrevId.toLowerCase() !== 'na' &&
      rawPrevId !== 'မရှိ'
    ) {
      const normPrev = normalizePreviousId(rawPrevId).toUpperCase();
      if (normPrev && normPrev !== '-') {
        if (!prevIdMap.has(normPrev)) prevIdMap.set(normPrev, []);
        prevIdMap.get(normPrev).push(item);
      }
    }

    // Rule 2C: Duplicate Person (Name + DOB + Father's Name, with Mother's Name fallback)
    const pName = cleanText(data.name);
    const pDobRaw = cleanText(data.date_of_birth);
    const pFather = cleanText(data.fathers_name);
    const pMother = cleanText(data.mothers_name);
    if (pName && pDobRaw) {
      const pDobNorm = normalizeDateOfBirth(pDobRaw);
      if (pFather && pFather !== '-') {
        const personKey = `${pName}||${pDobNorm}||${pFather}`;
        if (!personMap.has(personKey)) personMap.set(personKey, []);
        personMap.get(personKey).push(item);
      }
      if (pMother && pMother !== '-') {
        const motherKey = `${pName}||${pDobNorm}||${pMother}`;
        if (!personMotherFallbackMap.has(motherKey)) personMotherFallbackMap.set(motherKey, []);
        personMotherFallbackMap.get(motherKey).push(item);
      }
    }

    // Rule 3: Location & summary counters
    const distVal = cleanText(data.district);
    if (distVal) {
      if (!districtRowsMap.has(distVal)) districtRowsMap.set(distVal, []);
      districtRowsMap.get(distVal).push(item);
    }
    const twnVal = cleanText(data.township);
    if (twnVal) {
      if (!townshipRowsMap.has(twnVal)) townshipRowsMap.set(twnVal, []);
      townshipRowsMap.get(twnVal).push(item);
    }
    const locVal = cleanText(data.ward_village_group);
    if (locVal) {
      locationCountMap.set(locVal, (locationCountMap.get(locVal) || 0) + 1);
      const segments = locVal.split(',').map((s) => cleanText(s)).filter(Boolean);
      for (const seg of segments) {
        const segType = detectWardVillageGroupType(seg);
        if (segType === 'ward') trackSegment(wardSegments, seg, item, hnKey);
        else if (segType === 'group') trackSegment(groupSegments, seg, item, hnKey);
        else if (segType === 'village') trackSegment(villageSegments, seg, item, hnKey);
      }
    }
    const relVal = cleanText(data.religious);
    if (relVal) religionCountMap.set(relVal, (religionCountMap.get(relVal) || 0) + 1);
    const natVal = cleanText(data.nationality);
    if (natVal) nationalityCountMap.set(natVal, (nationalityCountMap.get(natVal) || 0) + 1);
    const occSummaryVal = cleanText(data.occupation);
    if (occSummaryVal && occSummaryVal !== '-' && occSummaryVal !== '—') {
      occupationCountMap.set(occSummaryVal, (occupationCountMap.get(occSummaryVal) || 0) + 1);
    }
  }

  // Rule 3C: Detect Excel Auto-Fill Drag Series on Submission Date (e.g. ၃၀.၉.၂၀၂၅ -> ၃၀.၉.2026 -> ၃၀.၉.2027 or +1 day/year series)
  const parsedSubDates = allRowsList.map((item) => {
    const raw = cleanText(item.data.submission_date);
    if (!raw || raw === '-') return null;
    const m = myanmarToArabicDigits(raw).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (!m) return null;
    const day = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const year = parseInt(m[3], 10);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) return null;
    return { item, day, month, year, ts: dt.getTime() };
  });

  const flagAutoFillRuns = (isStepFn, minRunLen, kindLabelMm, kindLabelEn) => {
    let run = [];
    const flush = () => {
      if (run.length >= minRunLen) {
        const startRow = run[0].item.rowNumber;
        const endRow = run[run.length - 1].item.rowNumber;
        for (let k = 1; k < run.length; k++) {
          const cur = run[k].item;
          addRowError(
            cur.rowNumber,
            cur.data,
            'ဖြည့်သွင်းရက်စွဲ',
            cur.data.submission_date,
            `ဖြည့်သွင်းရက်စွဲ "${cur.data.submission_date}" သည် Excel တွင် ဆွဲချ (Auto-Fill) လုပ်မိ၍ ${kindLabelMm} အလိုအလျောက် တိုးသွားပုံပေါ်ပါသည် (Row ${startRow}–${endRow}) — "Copy Cells" ဖြင့် တူညီသော ရက်စွဲကိုသာ ပြန်ဖြည့်ပါ (Excel Auto-Fill ${kindLabelEn} series detected across Rows ${startRow}–${endRow}; use Copy Cells)`
          );
        }
      }
      run = [];
    };

    for (let i = 0; i < parsedSubDates.length; i++) {
      const cur = parsedSubDates[i];
      if (!cur) {
        flush();
        continue;
      }
      if (run.length === 0) {
        run.push(cur);
      } else {
        const prev = run[run.length - 1];
        if (cur.item.rowNumber === prev.item.rowNumber + 1 && isStepFn(prev, cur)) {
          run.push(cur);
        } else {
          flush();
          run.push(cur);
        }
      }
    }
    flush();
  };

  // +1 year per consecutive row (same day & month), 3+ rows (e.g. ၃၀.၉.၂၀၂၅, ၃၀.၉.2026, ၃၀.၉.2027)
  flagAutoFillRuns(
    (prev, cur) => cur.day === prev.day && cur.month === prev.month && cur.year === prev.year + 1,
    3,
    'ခုနှစ် (+၁ နှစ်စီ)',
    '+1 year'
  );
  // +1 day per consecutive row, 4+ rows (e.g. ၁.၁၀.၂၀၂၅, ၂.၁၀.၂၀၂၅, ၃.၁၀.၂၀၂၅, ၄.၁၀.၂၀၂၅)
  flagAutoFillRuns(
    (prev, cur) => cur.ts - prev.ts === 86400000,
    4,
    'ရက်စွဲ (+၁ ရက်စီ)',
    '+1 day'
  );

  const hasValidSmartCard = (row) => {
    const val = cleanText(row?.taang_land_id_no);
    if (!val) return false;
    const lower = val.toLowerCase();
    if (val === '-' || val === '—' || lower === 'n/a' || lower === 'na' || val === 'မရှိ') {
      return false;
    }
    return validateTaangLandId(val) === null;
  };

  let smartCardPeopleCount = 0;
  for (const item of allRowsList) {
    if (hasValidSmartCard(item.data)) smartCardPeopleCount++;
  }

  // Rule 1B: Exactly 1 ဦးစီး per household + Household-level Age & Family Logic Warnings
  for (const [hnKey, members] of householdGroups.entries()) {
    const heads = members.filter((m) => m.rawRel === 'ဦးစီး');
    if (heads.length > 1) {
      const rowList = heads.map((h) => h.rowNumber).join(', ');
      for (const h of heads) {
        addRowError(
          h.rowNumber,
          h.data,
          'တော်စပ်ပုံ',
          h.data.household_relationship,
          `အိမ်ထောင်စု "${hnKey}" တွင် အိမ်ထောင်ဦးစီး (ဦးစီး) ${arabicToMyanmarDigits(heads.length)} ဦး ဖြစ်နေပါသည် (Row ${rowList}) — အိမ်ထောင်စုတစ်ခုလျှင် ဦးစီး (၁) ဦးသာ ရှိရပါမည် (Household "${hnKey}" has ${heads.length} heads; only 1 "ဦးစီး" is allowed per household)`
        );
      }
    } else if (heads.length === 0) {
      const firstMember = members[0];
      addRowError(
        firstMember.rowNumber,
        firstMember.data,
        'တော်စပ်ပုံ',
        firstMember.data.household_relationship,
        `အိမ်ထောင်စု "${hnKey}" တွင် အိမ်ထောင်ဦးစီး (ဦးစီး) မပါရှိပါ — အိမ်ထောင်စုတစ်ခုလျှင် ဦးစီး (၁) ဦး မဖြစ်မနေ ရှိရပါမည် (Household "${hnKey}" has 0 heads; exactly 1 "ဦးစီး" is required)`
      );
    }

    // Household-level Parent Name Consistency + Age & Family Logic Checks
    const spouses = members.filter((m) => m.rawRel === 'ဇနီး' || m.rawRel === 'ခင်ပွန်း');
    const children = members.filter((m) => m.rawRel === 'သား' || m.rawRel === 'သမီး');
    const grandchildren = members.filter((m) => m.rawRel === 'မြေး');
    const parents = members.filter((m) => m.rawRel === 'ဖခင်' || m.rawRel === 'မိခင်');
    const grandparents = members.filter((m) => m.rawRel === 'အဘိုး' || m.rawRel === 'အဘွား');

    // 1. Intra-Household Parent Name Spelling Consistency Check
    const headAndSpouses = [...heads, ...spouses];
    const maleParent = headAndSpouses.find((m) => {
      const g = cleanText(m.data.gender);
      return g === 'က' || g === 'ကျား';
    }) || null;
    const femaleParent = headAndSpouses.find((m) => cleanText(m.data.gender) === 'မ') || null;
    const maleParentName = maleParent ? cleanText(maleParent.data.name) : '';
    const femaleParentName = femaleParent ? cleanText(femaleParent.data.name) : '';

    const isLikelyNameTypo = (a, b) => {
      if (!a || !b || a === b) return false;
      const skelA = toMyanmarSkeleton(a);
      const skelB = toMyanmarSkeleton(b);
      if (skelA && skelA === skelB) return true;
      return Math.min(a.length, b.length) >= 3 && getLevenshteinDistance(a, b) <= 2;
    };

    for (const child of children) {
      const childFather = cleanText(child.data.fathers_name);
      if (
        childFather &&
        childFather !== '-' &&
        maleParent &&
        maleParentName &&
        childFather !== maleParentName &&
        isLikelyNameTypo(childFather, maleParentName)
      ) {
        addRowError(
          child.rowNumber,
          child.data,
          'မိဘအမည် ကိုက်ညီမှု',
          child.data.fathers_name,
          `အဖေရဲ့အမည် "${childFather}" သည် အိမ်ထောင်စု ${maleParent.rawRel} (Row ${maleParent.rowNumber}) အမည် "${maleParentName}" နှင့် စာလုံးပေါင်း ကွဲလွဲနေပုံပေါ်ပါသည် — မှန်ကန်စွာ ပြန်လည်စစ်ဆေးပါ (Father's name "${childFather}" looks like a spelling typo of ${maleParent.rawRel} "${maleParentName}" at Row ${maleParent.rowNumber})`
        );
      }

      const childMother = cleanText(child.data.mothers_name);
      if (
        childMother &&
        childMother !== '-' &&
        femaleParent &&
        femaleParentName &&
        childMother !== femaleParentName &&
        isLikelyNameTypo(childMother, femaleParentName)
      ) {
        addRowError(
          child.rowNumber,
          child.data,
          'မိဘအမည် ကိုက်ညီမှု',
          child.data.mothers_name,
          `အမေရဲ့အမည် "${childMother}" သည် အိမ်ထောင်စု ${femaleParent.rawRel} (Row ${femaleParent.rowNumber}) အမည် "${femaleParentName}" နှင့် စာလုံးပေါင်း ကွဲလွဲနေပုံပေါ်ပါသည် — မှန်ကန်စွာ ပြန်လည်စစ်ဆေးပါ (Mother's name "${childMother}" looks like a spelling typo of ${femaleParent.rawRel} "${femaleParentName}" at Row ${femaleParent.rowNumber})`
        );
      }
    }

    // 2a: Child vs. Head / matching Spouse Age Logic
    for (const child of children) {
      if (child.ageYears === null) continue;
      const childAgeMm = arabicToMyanmarDigits(child.ageYears);
      const childFather = cleanText(child.data.fathers_name);
      const childMother = cleanText(child.data.mothers_name);

      const matchedSpouses = spouses.filter((s) => {
        if (s.ageYears === null) return false;
        const sName = cleanText(s.data.name);
        if (!sName || sName === '-') return false;
        return (
          (childMother && childMother !== '-' && childMother === sName) ||
          (childFather && childFather !== '-' && childFather === sName)
        );
      });

      const anchors = [
        ...heads.filter((h) => h.ageYears !== null),
        ...matchedSpouses,
      ];

      for (const anchor of anchors) {
        const diff = anchor.ageYears - child.ageYears;
        if (child.ageYears >= anchor.ageYears || diff < 12) {
          const anchorAgeMm = arabicToMyanmarDigits(anchor.ageYears);
          const msg =
            child.ageYears >= anchor.ageYears
              ? `${child.rawRel} (Row ${child.rowNumber}) အသက် (${childAgeMm} နှစ်) သည် ${anchor.rawRel} (Row ${anchor.rowNumber}) အသက် (${anchorAgeMm} နှစ်) ထက် ကြီးနေသည် သို့မဟုတ် တူညီနေပါသည် — မွေးသက္ကရာဇ် သို့မဟုတ် တော်စပ်ပုံကို ပြန်လည်စစ်ဆေးပါ (Child age ${child.ageYears} at Row ${child.rowNumber} >= ${anchor.rawRel} age ${anchor.ageYears} at Row ${anchor.rowNumber})`
              : `${child.rawRel} (Row ${child.rowNumber}) အသက် (${childAgeMm} နှစ်) သည် ${anchor.rawRel} (Row ${anchor.rowNumber}) အသက် (${anchorAgeMm} နှစ်) နှင့် အသက်ကွာခြားချက် ၁၂ နှစ်အောက် (${arabicToMyanmarDigits(diff)} နှစ်) ဖြစ်နေပါသည် — မွေးသက္ကရာဇ် သို့မဟုတ် တော်စပ်ပုံကို ပြန်လည်စစ်ဆေးပါ (Age gap between child age ${child.ageYears} at Row ${child.rowNumber} and ${anchor.rawRel} age ${anchor.ageYears} at Row ${anchor.rowNumber} is under 12 years)`;
          addRowError(
            child.rowNumber,
            child.data,
            'အသက် နှင့် တော်စပ်ပုံ',
            `${child.rawRel} (${childAgeMm} နှစ်)`,
            msg
          );
        }
      }
    }

    // 2a-ii: Grandchild vs. Head Age Logic
    for (const head of heads) {
      if (head.ageYears === null) continue;
      const headAgeMm = arabicToMyanmarDigits(head.ageYears);
      for (const gc of grandchildren) {
        if (gc.ageYears === null) continue;
        const diff = head.ageYears - gc.ageYears;
        if (gc.ageYears >= head.ageYears || diff < 24) {
          const gcAgeMm = arabicToMyanmarDigits(gc.ageYears);
          const msg =
            gc.ageYears >= head.ageYears
              ? `${gc.rawRel} (Row ${gc.rowNumber}) အသက် (${gcAgeMm} နှစ်) သည် ဦးစီး (Row ${head.rowNumber}) အသက် (${headAgeMm} နှစ်) ထက် ကြီးနေသည် သို့မဟုတ် တူညီနေပါသည် — မွေးသက္ကရာဇ် သို့မဟုတ် တော်စပ်ပုံကို ပြန်လည်စစ်ဆေးပါ (Grandchild age ${gc.ageYears} at Row ${gc.rowNumber} >= Head age ${head.ageYears} at Row ${head.rowNumber})`
              : `${gc.rawRel} (Row ${gc.rowNumber}) အသက် (${gcAgeMm} နှစ်) သည် ဦးစီး (Row ${head.rowNumber}) အသက် (${headAgeMm} နှစ်) နှင့် အသက်ကွာခြားချက် ၂၄ နှစ်အောက် (${arabicToMyanmarDigits(diff)} နှစ်) ဖြစ်နေပါသည် — မွေးသက္ကရာဇ် သို့မဟုတ် တော်စပ်ပုံကို ပြန်လည်စစ်ဆေးပါ (Age gap between grandchild age ${gc.ageYears} at Row ${gc.rowNumber} and Head age ${head.ageYears} at Row ${head.rowNumber} is under 24 years)`;
          addRowError(
            gc.rowNumber,
            gc.data,
            'အသက် နှင့် တော်စပ်ပုံ',
            `${gc.rawRel} (${gcAgeMm} နှစ်)`,
            msg
          );
        }
      }
    }

    // 2b: Parent / Grandparent vs. Head Age Logic
    for (const head of heads) {
      if (head.ageYears === null) continue;
      const headAgeMm = arabicToMyanmarDigits(head.ageYears);
      for (const parent of parents) {
        if (parent.ageYears === null) continue;
        const diff = parent.ageYears - head.ageYears;
        if (parent.ageYears <= head.ageYears || diff < 12) {
          const parentAgeMm = arabicToMyanmarDigits(parent.ageYears);
          const msg =
            parent.ageYears <= head.ageYears
              ? `${parent.rawRel} အသက် (${parentAgeMm} နှစ်) သည် ဦးစီး (Row ${head.rowNumber}) အသက် (${headAgeMm} နှစ်) ထက် ငယ်နေသည် သို့မဟုတ် တူညီနေပါသည် — မွေးသက္ကရာဇ် သို့မဟုတ် တော်စပ်ပုံကို ပြန်လည်စစ်ဆေးပါ (Parent age ${parent.ageYears} <= Head age ${head.ageYears} at Row ${head.rowNumber})`
              : `${parent.rawRel} အသက် (${parentAgeMm} နှစ်) သည် ဦးစီး (Row ${head.rowNumber}) အသက် (${headAgeMm} နှစ်) ထက် ၁၂ နှစ်အောက် (${arabicToMyanmarDigits(diff)} နှစ်) သာ ကြီးနေပါသည် — မွေးသက္ကရာဇ် သို့မဟုတ် တော်စပ်ပုံကို ပြန်လည်စစ်ဆေးပါ (Parent age ${parent.ageYears} is less than 12 years older than Head age ${head.ageYears} at Row ${head.rowNumber})`;
          addRowError(
            parent.rowNumber,
            parent.data,
            'အသက် နှင့် တော်စပ်ပုံ',
            `${parent.rawRel} (${parentAgeMm} နှစ်)`,
            msg
          );
        }
      }
      for (const gp of grandparents) {
        if (gp.ageYears === null) continue;
        const diff = gp.ageYears - head.ageYears;
        if (gp.ageYears <= head.ageYears || diff < 24) {
          const gpAgeMm = arabicToMyanmarDigits(gp.ageYears);
          const msg =
            gp.ageYears <= head.ageYears
              ? `${gp.rawRel} အသက် (${gpAgeMm} နှစ်) သည် ဦးစီး (Row ${head.rowNumber}) အသက် (${headAgeMm} နှစ်) ထက် ငယ်နေသည် သို့မဟုတ် တူညီနေပါသည် — မွေးသက္ကရာဇ် သို့မဟုတ် တော်စပ်ပုံကို ပြန်လည်စစ်ဆေးပါ (Grandparent age ${gp.ageYears} <= Head age ${head.ageYears} at Row ${head.rowNumber})`
              : `${gp.rawRel} အသက် (${gpAgeMm} နှစ်) သည် ဦးစီး (Row ${head.rowNumber}) အသက် (${headAgeMm} နှစ်) ထက် ၂၄ နှစ်အောက် (${arabicToMyanmarDigits(diff)} နှစ်) သာ ကြီးနေပါသည် — မွေးသက္ကရာဇ် သို့မဟုတ် တော်စပ်ပုံကို ပြန်လည်စစ်ဆေးပါ (Grandparent age ${gp.ageYears} is less than 24 years older than Head age ${head.ageYears} at Row ${head.rowNumber})`;
          addRowError(
            gp.rowNumber,
            gp.data,
            'အသက် နှင့် တော်စပ်ပုံ',
            `${gp.rawRel} (${gpAgeMm} နှစ်)`,
            msg
          );
        }
      }
    }
  }

  // Rule 1D: Sequence Gap Warning
  const prefixNumbersMap = new Map();
  for (const [hnKey, firstRow] of seenBlocks.entries()) {
    const m = hnKey.match(/^(.+?)\s*[-–—]\s*([0-9၀-၉]+)$/);
    if (!m) continue;
    const prefix = m[1].trim();
    const num = parseInt(myanmarToArabicDigits(m[2]), 10);
    if (Number.isNaN(num)) continue;
    if (!prefixNumbersMap.has(prefix)) prefixNumbersMap.set(prefix, []);
    prefixNumbersMap.get(prefix).push({ num, firstRow });
  }

  const missingSequenceNumbers = [];
  for (const [prefix, entries] of prefixNumbersMap.entries()) {
    if (entries.length < 2) continue;
    let minNum = Infinity;
    let maxNum = -Infinity;
    const present = new Set();
    let anchorRow = entries[0].firstRow;
    for (const e of entries) {
      if (e.num < minNum) minNum = e.num;
      if (e.num > maxNum) maxNum = e.num;
      if (e.firstRow < anchorRow) anchorRow = e.firstRow;
      present.add(e.num);
    }
    if (maxNum - minNum > 0 && maxNum - minNum <= 5000) {
      const missingInPrefix = [];
      for (let n = minNum; n <= maxNum; n++) {
        if (!present.has(n)) {
          const formatted = `${prefix}-${arabicToMyanmarDigits(n)}`;
          missingInPrefix.push(formatted);
          missingSequenceNumbers.push(formatted);
        }
      }
      if (missingInPrefix.length > 0) {
        addRowError(
          0,
          { name: '', household_no: `${prefix}-...` },
          'အိမ်ထောင်စုနံပါတ် အစဉ်',
          `${prefix}-...`,
          `အိမ်ထောင်စုနံပါတ် အစဉ်လိုက်တွင် ကျော်သွားသော နံပါတ်များ တွေ့ရှိပါသည်: ${missingInPrefix.join('၊ ')} (Sequence gap detected in "${prefix}-..." household numbers)`
        );
      }
    }
  }

  // Rule 2A: Dedicated Duplicate Ta'ang Land ID No. Finder (Hard Error)
  const duplicateTaangLandIds = [];
  for (const [canonicalId, dupRows] of tlidMap.entries()) {
    if (dupRows.length <= 1) continue;
    duplicateTaangLandIds.push({
      id: canonicalId,
      count: dupRows.length,
      occurrences: dupRows.map((item) => ({
        rowNumber: item.rowNumber,
        householdNo: item.data.household_no || '(ဗလာ)',
        name: item.data.name || '(မဖြည့်ထား)',
        dob: item.data.date_of_birth || '',
        rawValue: item.data.taang_land_id_no || '',
      })),
    });
    const allRowNums = dupRows.map((r) => r.rowNumber);
    for (const item of dupRows) {
      const otherItems = dupRows.filter((r) => r.rowNumber !== item.rowNumber);
      const others = otherItems.map((r) => r.rowNumber).join(', ');
      const otherNames = otherItems
        .map((r) => {
          const n = r.data.name || '(မဖြည့်ထား)';
          const hn = r.data.household_no ? ` / ${r.data.household_no}` : '';
          return `${n}${hn}`;
        })
        .join('၊ ');
      addRowError(
        item.rowNumber,
        item.data,
        "တအာင်းပြည်မြေအမှတ် ထပ်နေမှု (Duplicate Ta'ang Land ID)",
        item.data.taang_land_id_no,
        `Ta'ang Land ID "${canonicalId}" သည် Row ${others} (${otherNames}) နှင့် ထပ်နေပါသည် — တစ်ဦးလျှင် ID နံပါတ်တစ်ခုသာ ရှိရပါမည် (Duplicate Ta'ang Land ID found on rows: ${allRowNums.join(', ')})`
      );
    }
  }
  duplicateTaangLandIds.sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  const duplicateTaangLandIdCount = duplicateTaangLandIds.length;
  const duplicateTaangLandIdRowsCount = duplicateTaangLandIds.reduce((sum, g) => sum + g.count, 0);

  // Rule 2B: Flag duplicate Previous ID No.
  for (const [normId, dupRows] of prevIdMap.entries()) {
    if (dupRows.length <= 1) continue;
    const allRowNums = dupRows.map((r) => r.rowNumber);
    for (const item of dupRows) {
      const others = allRowNums.filter((n) => n !== item.rowNumber).join(', ');
      addRowError(
        item.rowNumber,
        item.data,
        'ယခင်အမှတ်စဉ်',
        item.data.previous_id_no,
        `ယခင်အမှတ်စဉ် "${normId}" သည် Row ${others} နှင့် ထပ်နေပါသည် (Duplicate Previous ID across rows: ${allRowNums.join(', ')})`
      );
    }
  }

  // Rule 2C: Flag duplicate Person (Name + DOB + Father's Name, with Mother's Name fallback)
  const flaggedPersonPairs = new Set();
  const makePairKey = (r1, r2) => `${Math.min(r1, r2)}-${Math.max(r1, r2)}`;
  const isBlankFather = (rowItem) => {
    const f = cleanText(rowItem?.data?.fathers_name);
    return !f || f === '-';
  };

  for (const [, dupRows] of personMap.entries()) {
    if (dupRows.length <= 1) continue;
    const allRowNums = dupRows.map((r) => r.rowNumber);
    for (let i = 0; i < dupRows.length; i++) {
      for (let j = i + 1; j < dupRows.length; j++) {
        flaggedPersonPairs.add(makePairKey(dupRows[i].rowNumber, dupRows[j].rowNumber));
      }
    }
    for (const item of dupRows) {
      const others = allRowNums.filter((n) => n !== item.rowNumber).join(', ');
      addRowError(
        item.rowNumber,
        item.data,
        'လူပုဂ္ဂိုလ် ထပ်နေမှု',
        `${item.data.name} (${item.data.date_of_birth})`,
        `အမည် "${item.data.name}"၊ မွေးသက္ကရာဇ် "${item.data.date_of_birth}" နှင့် အဖေရဲ့အမည် "${item.data.fathers_name}" တူညီသူ Row ${others} တွင် ထပ်မံတွေ့ရှိပါသည် (Duplicate person across rows: ${allRowNums.join(', ')})`
      );
    }
  }

  for (const [, dupRows] of personMotherFallbackMap.entries()) {
    if (dupRows.length <= 1) continue;
    if (!dupRows.some((r) => isBlankFather(r))) continue;
    for (const item of dupRows) {
      const unflaggedOthers = dupRows.filter(
        (other) =>
          other.rowNumber !== item.rowNumber &&
          !flaggedPersonPairs.has(makePairKey(item.rowNumber, other.rowNumber)) &&
          (isBlankFather(item) || isBlankFather(other))
      );
      if (unflaggedOthers.length === 0) continue;
      const otherNums = unflaggedOthers.map((r) => r.rowNumber);
      const involvedNums = [item.rowNumber, ...otherNums].sort((a, b) => a - b);
      addRowError(
        item.rowNumber,
        item.data,
        'လူပုဂ္ဂိုလ် ထပ်နေမှု',
        `${item.data.name} (${item.data.date_of_birth})`,
        `အမည် "${item.data.name}"၊ မွေးသက္ကရာဇ် "${item.data.date_of_birth}" နှင့် အမေရဲ့အမည် "${item.data.mothers_name}" တူညီသူ Row ${otherNums.join(', ')} တွင် ထပ်မံတွေ့ရှိပါသည် — အဖေရဲ့အမည် ဗလာဖြစ်နေသဖြင့် အမေရဲ့အမည်ဖြင့် စစ်ဆေးတွေ့ရှိခြင်းဖြစ်ပါသည် (Duplicate person via Mother's Name fallback across rows: ${involvedNums.join(', ')})`
      );
    }
  }

  // Rule 3D: Layer 3 Intra-File Occupation Fuzzy Typo Check + Layer 1/2 Row Errors (Hard Errors)
  const intraFileOccWarnings = detectIntraFileOccupationTypos(allRowsList);
  const intraFileOccFlaggedRows = new Set();
  for (const w of intraFileOccWarnings) {
    intraFileOccFlaggedRows.add(w.rowNumber);
    addRowError(w.rowNumber, w.data, w.field, w.value, w.issue);
  }
  for (const [rNum, w] of pendingRowOccErrors.entries()) {
    if (!intraFileOccFlaggedRows.has(rNum)) {
      addRowError(w.rowNumber, w.data, w.field, w.value, w.issue);
    }
  }

  // Rule 3A: Single District & Single Township per File (Hard Error)
  const formatRowRefs = (items, limit = 10) => {
    const nums = items.map((i) => i.rowNumber);
    return nums.length <= limit
      ? nums.join(', ')
      : `${nums.slice(0, limit).join(', ')}, +${nums.length - limit} more`;
  };

  if (districtRowsMap.size > 1) {
    const sortedDistricts = Array.from(districtRowsMap.entries()).sort((a, b) => b[1].length - a[1].length);
    const summaryStr = sortedDistricts
      .map(([val, list]) => `"${val}" (${list.length} rows: Row ${formatRowRefs(list)})`)
      .join('၊ ');
    const primaryDistrict = sortedDistricts[0][0];
    for (const [distVal, list] of sortedDistricts) {
      if (distVal === primaryDistrict) continue;
      for (const item of list) {
        addRowError(
          item.rowNumber,
          item.data,
          'ခရိုင်',
          item.data.district,
          `ဖိုင်တစ်ဖိုင်တည်းတွင် ခရိုင်တစ်ခုထက်ပို၍ ပါဝင်နေပါသည် (${summaryStr}) — ခရိုင်တစ်ခုတည်းသာ ဖြစ်ရပါမည် (Multiple districts in one file: ${summaryStr})`
        );
      }
    }
  }

  if (townshipRowsMap.size > 1) {
    const sortedTownships = Array.from(townshipRowsMap.entries()).sort((a, b) => b[1].length - a[1].length);
    const summaryStr = sortedTownships
      .map(([val, list]) => `"${val}" (${list.length} rows: Row ${formatRowRefs(list)})`)
      .join('၊ ');
    const primaryTownship = sortedTownships[0][0];
    for (const [twnVal, list] of sortedTownships) {
      if (twnVal === primaryTownship) continue;
      for (const item of list) {
        addRowError(
          item.rowNumber,
          item.data,
          'မြို့နယ်',
          item.data.township,
          `ဖိုင်တစ်ဖိုင်တည်းတွင် မြို့နယ်တစ်ခုထက်ပို၍ ပါဝင်နေပါသည် (${summaryStr}) — မြို့နယ်တစ်ခုတည်းသာ ဖြစ်ရပါမည် (Multiple townships in one file: ${summaryStr})`
        );
      }
    }
  }

  // Rule 3B: Segment-Level Myanmar Fuzzy Typo Detector
  const sortSegmentEntries = (segMap) =>
    Array.from(segMap.entries()).sort(
      (a, b) => b[1].households.size - a[1].households.size || b[1].rows.length - a[1].rows.length
    );

  const checkSingleEntitySegments = (segMap, fieldLabel, entityLabelMm, entityLabelEn) => {
    if (segMap.size <= 1) return;
    const sorted = sortSegmentEntries(segMap);
    const [dominant, domEntry] = sorted[0];
    const baseDom = stripLocationSuffix(dominant);
    const domHH = domEntry.households.size;
    const domRows = domEntry.rows.length;
    const fullBreakdown = sorted
      .map(([val, e]) => `"${val}" (${e.households.size} အထစ / ${e.rows.length} ကြောင်း)`)
      .join('၊ ');

    for (let i = 1; i < sorted.length; i++) {
      const [minor, minorEntry] = sorted[i];
      const baseMinor = stripLocationSuffix(minor);
      const minorHH = minorEntry.households.size;
      const minorRows = minorEntry.rows.length;

      const isCloseTypo =
        !isDistinctLegitimatePair(baseMinor, baseDom) &&
        (toMyanmarSkeleton(baseMinor) === toMyanmarSkeleton(baseDom) ||
          (Math.min(baseMinor.length, baseDom.length) >= 3 &&
            getLevenshteinDistance(baseMinor, baseDom) <= 2));

      if (isCloseTypo) {
        const msg = `ရပ်ကွက်/အုပ်စုအမည် "${minor}" (${minorHH} အထစ / ${minorRows} ကြောင်း) သည် ဤဖိုင်တွင် အများဆုံးသုံးထားသော "${dominant}" (${domHH} အထစ / ${domRows} ကြောင်း) နှင့် စာလုံးပေါင်း ကွဲလွဲနေပါသည် — အုပ်စု/ရပ်ကွက် သီးခြားမကွဲသွားစေရန် "${dominant}" ဟု ပြင်ဆင်ပါ (Possible spelling typo of "${dominant}")`;
        for (const rowItem of minorEntry.rows) {
          addRowError(rowItem.rowNumber, rowItem.data, fieldLabel, minor, msg);
        }
      } else {
        const anchor = minorEntry.rows[0];
        addRowError(
          anchor.rowNumber,
          anchor.data,
          fieldLabel,
          minor,
          `ဖိုင်အတွင်း ${entityLabelMm} တစ်ခုထက်ပို၍ တွေ့ရှိပါသည်: ${fullBreakdown} (Multiple distinct ${entityLabelEn} values detected)`
        );
      }
    }
  };

  const checkMultiEntityFuzzyTypos = (segMap, fieldLabel, entityLabelMm, entityLabelEn) => {
    if (segMap.size <= 1) return;
    const sorted = sortSegmentEntries(segMap);
    const flaggedMinors = new Set();

    for (let i = 0; i < sorted.length; i++) {
      const [dominant, domEntry] = sorted[i];
      const baseDom = stripLocationSuffix(dominant);
      const domHH = domEntry.households.size;
      const domRows = domEntry.rows.length;

      for (let j = i + 1; j < sorted.length; j++) {
        const [minor, minorEntry] = sorted[j];
        if (flaggedMinors.has(minor)) continue;
        const baseMinor = stripLocationSuffix(minor);
        if (isDistinctLegitimatePair(baseMinor, baseDom)) continue;

        const isSkeletonMatch = toMyanmarSkeleton(baseMinor) === toMyanmarSkeleton(baseDom);
        const isCloseEdit =
          Math.min(baseMinor.length, baseDom.length) >= 3 &&
          getLevenshteinDistance(baseMinor, baseDom) <= 2 &&
          minorEntry.households.size < domEntry.households.size;

        if (isSkeletonMatch || isCloseEdit) {
          flaggedMinors.add(minor);
          const minorHH = minorEntry.households.size;
          const minorRows = minorEntry.rows.length;
          const msg = `${entityLabelMm} "${minor}" (${minorHH} အထစ / ${minorRows} ကြောင်း) သည် ဤဖိုင်တွင် အများဆုံးသုံးထားသော "${dominant}" (${domHH} အထစ / ${domRows} ကြောင်း) နှင့် စာလုံးပေါင်း ကွဲလွဲနေပါသည် — သီးခြားမကွဲသွားစေရန် "${dominant}" ဟု ပြင်ဆင်ပါ (Possible spelling typo of ${entityLabelEn} "${dominant}")`;
          for (const rowItem of minorEntry.rows) {
            addRowError(rowItem.rowNumber, rowItem.data, fieldLabel, minor, msg);
          }
        }
      }
    }
  };

  checkSingleEntitySegments(wardSegments, 'ရပ်ကွက်/ရွာ/အုပ်စု', 'ရပ်ကွက်', 'wards');
  checkSingleEntitySegments(groupSegments, 'ရပ်ကွက်/ရွာ/အုပ်စု', 'အုပ်စု', 'village groups');
  checkMultiEntityFuzzyTypos(villageSegments, 'ရပ်ကွက်/ရွာ/အုပ်စု', 'ကျေးရွာအမည်', 'village');
  checkMultiEntityFuzzyTypos(hnPrefixes, 'အိမ်ထောင်စုနံပါတ်', 'အိမ်ထောင်စုနံပါတ် ရှေ့ဆက်', 'Household No. prefix');

  const segmentMapToSummary = (segMap) =>
    sortSegmentEntries(segMap).map(([value, entry]) => ({
      value,
      count: entry.rows.length,
      households: entry.households.size,
    }));

  const errors = [];
  const validRows = [];
  if (errorByRow.has(0)) {
    errors.push(errorByRow.get(0));
  }
  for (const item of allRowsList) {
    if (errorByRow.has(item.rowNumber)) {
      errors.push(errorByRow.get(item.rowNumber));
    } else if (validRowByRow.has(item.rowNumber)) {
      validRows.push(validRowByRow.get(item.rowNumber));
    }
  }

  const sheetNames = meta.sheetNames || [];
  const hasMultipleSheets = sheetNames.length > 1;
  const rawMerges = Array.isArray(meta.merges) ? meta.merges : [];
  const mergedCellRanges = rawMerges.map((m) =>
    typeof m === 'string' ? m : XLSX.utils.encode_range(m)
  );
  const hasMergedCells = mergedCellRanges.length > 0;

  const occupationWarningCount = errors.reduce(
    (acc, err) =>
      acc +
      (err.spellingIssues || []).filter((s) => s.field === 'အလုပ်အကိုင် စာလုံးပေါင်း').length,
    0
  );

  const fileSummary = {
    uniqueHouseholds: householdGroups.size,
    headCount,
    smartCardPeopleCount,
    duplicateTaangLandIds,
    duplicateTaangLandIdCount,
    duplicateTaangLandIdRowsCount,
    totalPeople: processedCount,
    maleCount,
    femaleCount,
    blankFathersNameCount,
    blankMothersNameCount,
    missingBothParentsCount,
    blankOccupationCount,
    occupationWarningCount,
    uniqueDistricts: mapToSortedCounts(new Map(Array.from(districtRowsMap.entries()).map(([k, v]) => [k, v.length]))),
    uniqueTownships: mapToSortedCounts(new Map(Array.from(townshipRowsMap.entries()).map(([k, v]) => [k, v.length]))),
    uniqueLocations: mapToSortedCounts(locationCountMap),
    uniqueGroups: segmentMapToSummary(groupSegments),
    uniqueWards: segmentMapToSummary(wardSegments),
    uniqueVillages: segmentMapToSummary(villageSegments),
    uniqueReligions: mapToSortedCounts(religionCountMap),
    uniqueNationalities: mapToSortedCounts(nationalityCountMap),
    uniqueOccupations: mapToSortedCounts(occupationCountMap),
    missingSequenceNumbers,
    mergedCellRanges,
  };

  return {
    totalRows: processedCount,
    errors,
    warnings,
    validRows,
    duplicateTaangLandIds,
    isValid:
      errors.length === 0 &&
      !hasMultipleSheets &&
      !hasMergedCells &&
      missingStandardHeaders.length === 0 &&
      duplicateHeaders.length === 0,
    hasMultipleSheets,
    hasMergedCells,
    mergedCellRanges,
    fileSummary,
    headerAnalysis: {
      matchedCount: matchedKeys.size,
      totalStandardCount: STANDARD_CSV_HEADERS.length,
      missingStandardHeaders,
      duplicateHeaders,
      unknownHeaders,
    },
    sheetNames,
  };
};

// ============ EXPORT HELPERS ============

const sanitizeFilePart = (text) => {
  if (!text) return '';
  return String(text)
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
};

const pickUniqueFieldSummary = (rows, key) => {
  const unique = [];
  for (const row of rows) {
    const val = sanitizeFilePart(row[key]);
    if (val && !unique.includes(val)) {
      unique.push(val);
    }
  }
  if (unique.length === 0) return '';
  if (unique.length <= 2) return unique.join(', ');
  return `${unique.slice(0, 2).join(', ')} (+${unique.length - 2})`;
};

export const buildVerifiedFileName = (checkResults, originalFileName, dateObj = new Date()) => {
  const rows = checkResults?.validRows || [];
  const wardPart = pickUniqueFieldSummary(rows, 'ward_village_group');
  const townshipPart = pickUniqueFieldSummary(rows, 'township');
  const districtPart = pickUniqueFieldSummary(rows, 'district');

  const yyyy = dateObj.getFullYear();
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const datePart = `${yyyy}-${mm}-${dd}`;

  const baseParts = [wardPart, townshipPart, districtPart, datePart, 'Verified'].filter(Boolean);
  return `${baseParts.join(' - ')}.xlsx`;
};

const CENTER_ALIGNED_KEYS = new Set([
  'date_of_birth',
  'gender',
  'previous_id_no',
  'taang_land_id_no',
  'house_no',
  'submission_date',
]);

const estimateDisplayLength = (val) => {
  if (val === null || val === undefined) return 0;
  const str = String(val);
  let len = 0;
  for (const ch of str) {
    // Myanmar glyphs occupy slightly more horizontal space than narrow Latin characters
    len += /[\u1000-\u109F]/.test(ch) ? 1.25 : 1;
  }
  return Math.ceil(len);
};

const sanitizeExportCell = (val) => {
  if (val === null || val === undefined) return '';
  const raw = val instanceof Date ? formatDateCellToMyanmar(val) : String(val);
  const cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned === '' || cleaned === '-') return cleaned;
  if (/^[=+@\t\r\-]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
};

export const createVerifiedWorkbook = (rawData, checkResults) => {
  if (!rawData || rawData.length < 2) return null;

  const rawHeaders = rawData[0].map((h) => sanitizeExportCell(h));
  let colCount = rawHeaders.length;
  for (let i = rawHeaders.length - 1; i >= 0; i--) {
    if (rawHeaders[i] !== '') {
      colCount = i + 1;
      break;
    }
  }

  const headers = rawHeaders.slice(0, colCount);
  const colKeys = headers.map((h) => resolveHeaderKey(h));
  const canonicalHeaders = headers.map((h, i) =>
    colKeys[i] && KEY_TO_CANONICAL_HEADER[colKeys[i]]
      ? KEY_TO_CANONICAL_HEADER[colKeys[i]]
      : h
  );

  const dataRows = rawData
    .slice(1)
    .map((row) =>
      Array.from({ length: colCount }, (_, c) => {
        let cellVal = row[c];
        if (cellVal !== null && cellVal !== undefined && !(cellVal instanceof Date)) {
          if (colKeys[c] === 'occupation') {
            cellVal = normalizeOccupation(String(cellVal));
          } else if (colKeys[c] === 'ward_village_group') {
            cellVal = normalizeCommaList(String(cellVal));
          }
        }
        return sanitizeExportCell(cellVal);
      })
    )
    .filter((row) => row.some((cell) => cell !== ''));

  const aoa = [canonicalHeaders, ...dataRows];
  const ws = StyledXLSX.utils.aoa_to_sheet(aoa);
  ws['!views'] = [{ state: 'frozen', ySplit: 1 }];

  const hnColIdx = colKeys.indexOf('household_no');

  const colWidths = canonicalHeaders.map((h, cIdx) => {
    let maxLen = estimateDisplayLength(h);
    for (const row of dataRows) {
      maxLen = Math.max(maxLen, estimateDisplayLength(row[cIdx]));
    }
    const width = Math.min(Math.max(maxLen + 4, 12), 38);
    return { wch: width };
  });
  ws['!cols'] = colWidths;

  const borderThin = {
    top: { style: 'thin', color: { rgb: 'CBD5E1' } },
    bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } },
  };
  const headerBorder = {
    top: { style: 'thin', color: { rgb: 'CBD5E1' } },
    bottom: { style: 'medium', color: { rgb: '1E40AF' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } },
  };

  const rowHeights = [{ hpt: 32 }];
  let currentHn = '';
  let useAltBand = false;

  for (let r = 0; r < aoa.length; r++) {
    if (r > 0 && hnColIdx !== -1) {
      const cellHn = aoa[r][hnColIdx];
      if (cellHn && cellHn !== currentHn) {
        if (currentHn !== '') useAltBand = !useAltBand;
        currentHn = cellHn;
      }
    } else if (r > 0) {
      useAltBand = r % 2 === 0;
    }

    let maxLines = 1;
    for (let c = 0; c < colCount; c++) {
      const addr = StyledXLSX.utils.encode_cell({ r, c });
      const cellVal = aoa[r][c] || '';
      if (!ws[addr]) {
        ws[addr] = { t: 's', v: cellVal };
      } else {
        ws[addr].t = 's';
        ws[addr].v = cellVal;
      }
      ws[addr].z = '@';

      if (r === 0) {
        ws[addr].s = {
          font: { name: 'Pyidaungsu', sz: 11, bold: true, color: { rgb: '111827' } },
          fill: { patternType: 'solid', fgColor: { rgb: 'DBEAFE' } },
          alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
          border: headerBorder,
        };
      } else {
        const key = colKeys[c];
        const horiz = CENTER_ALIGNED_KEYS.has(key) ? 'center' : 'left';
        const colW = colWidths[c].wch;
        const estLen = estimateDisplayLength(cellVal);
        if (estLen > colW - 2) {
          maxLines = Math.max(maxLines, Math.ceil(estLen / Math.max(colW - 2, 8)));
        }

        ws[addr].s = {
          font: { name: 'Pyidaungsu', sz: 11, color: { rgb: '111827' } },
          fill: {
            patternType: 'solid',
            fgColor: { rgb: useAltBand ? 'F8FAFC' : 'FFFFFF' },
          },
          alignment: { horizontal: horiz, vertical: 'center', wrapText: true },
          border: borderThin,
        };
      }
    }

    if (r > 0) {
      rowHeights.push({ hpt: Math.max(24, Math.min(maxLines * 18 + 6, 72)) });
    }
  }

  ws['!rows'] = rowHeights;

  const wb = StyledXLSX.utils.book_new();
  const sheetTitle =
    (checkResults?.sheetNames?.[0] &&
      String(checkResults.sheetNames[0]).replace(/[\\/*?:[\]]/g, '').slice(0, 31)) ||
    'Verified Data';
  StyledXLSX.utils.book_append_sheet(wb, ws, sheetTitle);
  return wb;
};

export const downloadVerifiedFile = (rawData, checkResults, originalFileName) => {
  if (
    !rawData ||
    !checkResults?.isValid ||
    checkResults.errors.length > 0 ||
    checkResults.hasMergedCells ||
    checkResults.hasMultipleSheets ||
    (checkResults.headerAnalysis?.missingStandardHeaders?.length || 0) > 0
  ) {
    return;
  }

  const wb = createVerifiedWorkbook(rawData, checkResults);
  if (!wb) return;
  const downloadName = buildVerifiedFileName(checkResults, originalFileName);
  StyledXLSX.writeFile(wb, downloadName);
};

export const exportCorrectedCSV = (validRows, fileName) => {
  if (!validRows || validRows.length === 0) return;

  const csvRows = validRows.map(row =>
    [
      row.household_no,
      row.name,
      row.date_of_birth,
      row.gender,
      row.fathers_name,
      row.mothers_name,
      row.household_relationship,
      row.occupation,
      row.previous_id_no,
      row.taang_land_id_no,
      row.nationality,
      row.resident_status,
      row.religious,
      row.house_no,
      row.ward_village_group,
      row.township,
      row.district,
      row.submission_date,
    ].map(sanitizeExportCell)
  );

  const csv = Papa.unparse({
    fields: STANDARD_CSV_HEADERS.map(sanitizeExportCell),
    data: csvRows,
  });

  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  const baseName = (fileName || 'household_data').replace(/\.[^/.]+$/, '');
  link.download = `corrected_${baseName}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
};

export const exportErrorReport = (checkResults, fileName) => {
  const hasMultipleSheets = Boolean(checkResults?.sheetNames && checkResults.sheetNames.length > 1);
  const hasMergedCells = Boolean(checkResults?.hasMergedCells && checkResults.mergedCellRanges?.length > 0);
  const missingHeaders = checkResults?.headerAnalysis?.missingStandardHeaders || [];
  if (
    !checkResults ||
    (checkResults.errors.length === 0 &&
      checkResults.warnings.length === 0 &&
      !hasMultipleSheets &&
      !hasMergedCells &&
      missingHeaders.length === 0)
  ) {
    return;
  }

  const sanitizeRow = (row) => row.map((v) => (typeof v === 'number' ? v : sanitizeExportCell(v)));
  const wb = XLSX.utils.book_new();

  const summaryData = [
    ['HDC - အိမ်ထောင်စုဒေတာစစ်ဆေးခြင်း - အမှားအယွင်းအစီရင်ခံစာ'],
    ['ထုတ်ပြန်သည့်ရက်:', new Date().toLocaleString()],
    ['မူရင်းဖိုင်:', fileName],
    [''],
    ['အနှစ်ချုပ်'],
    ['စုစုပေါင်းလိုင်းများ:', checkResults.totalRows],
    ['အမှားများ:', checkResults.errors.length],
    ['သတိပေးချက်များ:', checkResults.warnings.length],
    ['မှန်ကန်သောလိုင်းများ:', checkResults.validRows.length],
    ...(checkResults.fileSummary
      ? [
        ['အထစ အရေအတွက် (Unique Households):', checkResults.fileSummary.uniqueHouseholds],
        ['ဦးစီး အရေအတွက် (Head Count):', checkResults.fileSummary.headCount],
        ["Ta'ang Land ID ထပ်နေမှု (Duplicate IDs):", `${checkResults.fileSummary.duplicateTaangLandIdCount ?? 0} ခု (${checkResults.fileSummary.duplicateTaangLandIdRowsCount ?? 0} ကြောင်း)`],
        ['ကျား / မ (Male / Female):', `${checkResults.fileSummary.maleCount} / ${checkResults.fileSummary.femaleCount}`],
        ['အဖေ/အမေ နှစ်ဦးလုံးဗလာ (Missing Both Parents):', checkResults.fileSummary.missingBothParentsCount ?? 0],
        ['အလုပ်အကိုင်ဗလာ (Blank Occupation):', checkResults.fileSummary.blankOccupationCount ?? 0],
        ...(checkResults.fileSummary.missingSequenceNumbers?.length > 0
          ? [['ကျော်သွားသော အထစ နံပါတ်များ:', checkResults.fileSummary.missingSequenceNumbers.join(', ')]]
          : []),
      ]
      : []),
    ...(hasMultipleSheets
      ? [[
        'Sheet အရေအတွက် အမှား:',
        `Sheet ${checkResults.sheetNames.length} ခု ပါဝင်နေပါသည် (${checkResults.sheetNames.join(', ')}) — Sheet (၁) ခုတည်းသာ ရှိရပါမည်`,
      ]]
      : []),
    ...(hasMergedCells
      ? [[
        'Merge Cells အမှား:',
        `ပေါင်းစပ်ထားသော Cell များ (${checkResults.mergedCellRanges.join(', ')}) တွေ့ရှိပါသည် — Merge Cells မပြုလုပ်ရပါ`,
      ]]
      : []),
    ...(missingHeaders.length > 0
      ? [[
        'မပြည့်စုံသော Header များ:',
        missingHeaders.join(', '),
      ]]
      : []),
  ].map(sanitizeRow);
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
  wsSummary['!cols'] = [{ wch: 30 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'အနှစ်ချုပ်');

  if (checkResults.errors.length > 0) {
    const errorData = [
      ['အမှားများ (မဖြစ်မနေပြင်ရမည်)'],
      ['လိုင်းနံပါတ်', 'အမည်', 'မဖြည့်ထားသောအချက်များ', 'မြန်မာစာပြဿနာများ'],
      ...checkResults.errors.map(err => [
        err.rowNumber === 0 || err.rowNumber === '0' || err.rowNumber === 'File' || !err.rowNumber
          ? 'File'
          : err.rowNumber,
        err.rowNumber === 0 || err.rowNumber === '0' || err.rowNumber === 'File' || !err.rowNumber
          ? 'ဖိုင်တစ်ခုလုံး (File-level)'
          : err.data?.name || '(မဖြည့်ထား)',
        err.missingFields?.join(', ') || '',
        err.spellingIssues?.map(s => `${s.field}: "${s.value}" (${s.issue})`).join('; ') || ''
      ])
    ].map(sanitizeRow);
    const wsErrors = XLSX.utils.aoa_to_sheet(errorData);
    wsErrors['!cols'] = [{ wch: 12 }, { wch: 30 }, { wch: 25 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(wb, wsErrors, 'အမှားများ');
  }

  if (checkResults.warnings.length > 0) {
    const warningData = [
      ['သတိပေးချက်များ (ပြန်လည်စစ်ဆေးရန်)'],
      ['လိုင်းနံပါတ်', 'အမည်', 'မြန်မာစာပြဿနာများ'],
      ...checkResults.warnings.map(warn => [
        warn.rowNumber === 0 || warn.rowNumber === '0' || warn.rowNumber === 'File' || !warn.rowNumber
          ? 'File'
          : warn.rowNumber,
        warn.rowNumber === 0 || warn.rowNumber === '0' || warn.rowNumber === 'File' || !warn.rowNumber
          ? 'ဖိုင်တစ်ခုလုံး (File-level)'
          : warn.data?.name || '(မဖြည့်ထား)',
        warn.spellingIssues.map(s => `${s.field}: "${s.value}" (${s.issue})`).join('; ')
      ])
    ].map(sanitizeRow);
    const wsWarnings = XLSX.utils.aoa_to_sheet(warningData);
    wsWarnings['!cols'] = [{ wch: 12 }, { wch: 30 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(wb, wsWarnings, 'သတိပေးချက်များ');
  }

  const dupTlids =
    checkResults.duplicateTaangLandIds ||
    checkResults.fileSummary?.duplicateTaangLandIds ||
    [];
  if (dupTlids.length > 0) {
    const dupRowsData = [
      ["Ta'ang Land ID No.", 'ထပ်နေသည့်အကြိမ် (Count)', 'Excel လိုင်းနံပါတ်', 'အိမ်ထောင်စုနံပါတ်', 'အမည်', 'မွေးသက္ကရာဇ်', 'မူရင်းတန်ဖိုး (Raw Value)'],
    ];
    for (const group of dupTlids) {
      for (const occ of group.occurrences) {
        dupRowsData.push([
          group.id,
          group.count,
          occ.rowNumber,
          occ.householdNo,
          occ.name,
          occ.dob,
          occ.rawValue,
        ]);
      }
    }
    const wsDupTlid = XLSX.utils.aoa_to_sheet(dupRowsData.map(sanitizeRow));
    wsDupTlid['!cols'] = [
      { wch: 28 },
      { wch: 16 },
      { wch: 16 },
      { wch: 24 },
      { wch: 26 },
      { wch: 16 },
      { wch: 28 },
    ];
    XLSX.utils.book_append_sheet(wb, wsDupTlid, 'Duplicate Taang Land ID');
  }

  const baseName = (fileName || 'household_data').replace(/\.[^/.]+$/, '');
  XLSX.writeFile(wb, `error_report_${baseName}.xlsx`);
};

export const downloadSampleTemplate = () => {
  const wb = XLSX.utils.book_new();
  const sampleRow = [
    'ကောင်းတပ်-၁',
    'မောင်အောင်',
    '၁၅.၀၆.၁၉၈၅',
    'ကျား',
    'ဦးဘ',
    'ဒေါ်မြ',
    'ဦးစီး',
    'လက်ဖက်',
    '၁၃/နမတ(နိုင်)၀၅၀၉၈၃',
    'No - 01001412000123456',
    'တအာင်း',
    'တအာင်း',
    'ဗုဒ္ဓ',
    '၁၂',
    'ကောင်းတပ် ရွာ, ကောင်းတပ် အုပ်စု',
    'နမ္မတူ မြို့နယ်',
    'မန်တုံ ခရိုင်',
    '၁၀.၁၀.၂၀၂၆',
  ];

  const ws = XLSX.utils.aoa_to_sheet([STANDARD_CSV_HEADERS, sampleRow]);
  ws['!cols'] = STANDARD_CSV_HEADERS.map(h => ({ wch: Math.max(h.length + 4, 18) }));
  XLSX.utils.book_append_sheet(wb, ws, 'Household_Data');
  XLSX.writeFile(wb, 'HDC_TPS_Standard_Template.xlsx');
};

// ============ NOTIFICATION SOUNDS ============

export const playNotificationSound = (isSuccess) => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => { });
    }

    if (isSuccess) {
      // Ascending major arpeggio chime (C5 -> E5 -> G5 -> C6)
      const notes = [523.25, 659.25, 783.99, 1046.50];
      const startTimes = [0, 0.08, 0.16, 0.24];
      const durations = [0.25, 0.25, 0.25, 0.38];

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + startTimes[i]);
        gainNode.gain.setValueAtTime(0, ctx.currentTime + startTimes[i]);
        gainNode.gain.linearRampToValueAtTime(0.32, ctx.currentTime + startTimes[i] + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startTimes[i] + durations[i]);
        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        osc.start(ctx.currentTime + startTimes[i]);
        osc.stop(ctx.currentTime + startTimes[i] + durations[i]);
      });

      setTimeout(() => ctx.close().catch(() => { }), 900);
    } else {
      // Distinct descending failed-verification alert melody (E4 -> D4 -> C4 -> C4 -> A3 -> G3)
      const notes = [329.63, 293.66, 261.63, 261.63, 220.00, 196.00];
      const startTimes = [0, 0.16, 0.32, 0.54, 0.72, 0.90];
      const durations = [0.15, 0.15, 0.20, 0.16, 0.16, 0.45];

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + startTimes[i]);
        gainNode.gain.setValueAtTime(0, ctx.currentTime + startTimes[i]);
        gainNode.gain.linearRampToValueAtTime(0.45, ctx.currentTime + startTimes[i] + 0.015);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startTimes[i] + durations[i]);
        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        osc.start(ctx.currentTime + startTimes[i]);
        osc.stop(ctx.currentTime + startTimes[i] + durations[i]);
      });

      setTimeout(() => ctx.close().catch(() => { }), 1600);
    }
  } catch (err) {
    console.warn('Audio playback failed:', err);
  }
};

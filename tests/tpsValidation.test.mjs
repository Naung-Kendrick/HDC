import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DICTS,
  OFFICIAL_LOCATIONS,
  STANDARD_CSV_HEADERS,
  autoCorrectWardVillageGroup,
  checkDistrictGazetteer,
  checkGenderNamePrefixWarning,
  checkLocationSegmentGazetteer,
  checkTownshipGazetteer,
  formatDateCellToMyanmar,
  normalizeHeaderText,
  normalizeHouseholdNo,
  normalizePreviousIdForExport,
  processData,
  resolveHeaderKey,
  toMyanmarSkeleton,
  validateDateOfBirth,
  validateGender,
  validateGenderRelationshipConsistency,
  validateHouseholdNo,
  validateMyanmarText,
  validatePreviousId,
  validateTaangLandId,
  validateTaangLandIdDobMatch,
  validateWardVillageGroup,
} from '../src/utils/tpsValidation.js';

const makeValidRow = (overrides = {}) => {
  const base = {
    household_no: 'ကောင်းတပ်-၁',
    name: 'ဦးအောင်မင်း',
    date_of_birth: '၁၅.၀၆.၁၉၇၇',
    gender: 'ကျား',
    fathers_name: 'ဦးဘ',
    mothers_name: 'ဒေါ်မြ',
    household_relationship: 'ဦးစီး',
    occupation: 'တောင်သူ',
    previous_id_no: '၁၃/နမတ(နိုင်)၀၅၀၉၈၃',
    taang_land_id_no: 'No - 010031561977010920',
    nationality: 'တအာင်း',
    resident_status: 'တအာင်း',
    religious: 'ဗုဒ္ဓ',
    house_no: '၁၂',
    ward_village_group: 'ကောင်းတပ် ရွာ, ကောင်းတပ် အုပ်စု',
    township: 'နမ္မတူ မြို့နယ်',
    district: 'မန်တုံ ခရိုင်',
    submission_date: '၁၀.၁၀.၂၀၂၅',
    ...overrides,
  };
  return [
    base.household_no,
    base.name,
    base.date_of_birth,
    base.gender,
    base.fathers_name,
    base.mothers_name,
    base.household_relationship,
    base.occupation,
    base.previous_id_no,
    base.taang_land_id_no,
    base.nationality,
    base.resident_status,
    base.religious,
    base.house_no,
    base.ward_village_group,
    base.township,
    base.district,
    base.submission_date,
  ];
};

test('Header normalization handles curly apostrophes, NBSP, and aliases', () => {
  assert.equal(resolveHeaderKey('Father\u2019s Name'), 'fathers_name');
  assert.equal(resolveHeaderKey('Ta\u2019ang Land ID No.'), 'taang_land_id_no');
  assert.equal(resolveHeaderKey('House No.'), 'house_no');
  assert.equal(resolveHeaderKey('House\u00A0NO.'), 'house_no');
  assert.equal(normalizeHeaderText('  Mother\u2018s   Name '), "mother's name");
});

test('Core field validators enforce TPS standards strictly', () => {
  // Household No.
  assert.equal(validateHouseholdNo('ကောင်းတပ်-၁'), null);
  assert.equal(validateHouseholdNo('မိုင်းဘော်(၁)-၁'), null);
  assert.ok(validateHouseholdNo('ကောင်းတပ်-၀'));
  assert.ok(validateHouseholdNo('ဟိုခိုရပ်ကွက်-၂'));

  // Dates
  assert.equal(validateDateOfBirth('၁၅.၀၆.၁၉၈၅'), null);
  assert.ok(validateDateOfBirth('၂၉.၀၂.၂၀၂၃'));
  assert.ok(validateDateOfBirth('15.06.1985'));
  assert.equal(formatDateCellToMyanmar(new Date('2025-06-14T17:30:00.000Z')), '၁၅.၀၆.၂၀၂၅');

  // Gender & Compound Relationships (including extended indirect in-law relationships)
  assert.equal(DICTS.nationalities.length, 197);
  assert.equal(new Set(DICTS.nationalities).size, 197);
  assert.equal(validateMyanmarText('လွယ်လ', 'nationality'), null);
  assert.equal(validateMyanmarText('လွယ်လ', 'resident_status'), null);
  assert.equal(DICTS.relationships.length, 285);
  assert.equal(new Set(DICTS.relationships).size, 285);
  assert.equal(validateGender('က'), null);
  assert.equal(validateGender('ကျား'), null);
  assert.equal(validateGender('မ'), null);
  assert.ok(validateGender('M'));
  assert.ok(validateGenderRelationshipConsistency('ကျား', 'မြေးချွေးမ'));
  assert.ok(validateGenderRelationshipConsistency('မ', 'ချွေးမ၏ ဖခင်'));
  assert.ok(validateGenderRelationshipConsistency('ကျား', 'ပ-အိမ်ထောင် ဇနီး'));
  assert.equal(validateGenderRelationshipConsistency('ကျား', 'ချွေးမ၏ ဖခင်'), null);
  assert.equal(validateGenderRelationshipConsistency('မ', 'ယောက်ဖ၏ ဇနီး'), null);

  const extendedMaleRels = [
    'ယောင်းမမောင်', 'ယောင်းမအစ်ကို', 'ယောင်းမဖခင်', 'ယောင်းမတူ',
    'မရီးမောင်', 'မရီးအစ်ကို', 'မရီးဖခင်', 'မရီးတူ',
    'ခယ်မခင်ပွန်း', 'မယားညီအစ်ကို', 'ခယ်မသား',
    'ခဲအိုညီ', 'ခဲအိုအစ်ကို', 'ခဲအိုဖခင်',
    'ယောက်ဖညီ', 'ယောက်ဖအစ်ကို', 'ယောက်ဖဖခင်',
    'မတ်သား',
  ];
  const extendedFemaleRels = [
    'ယောင်းမအစ်မ', 'ယောင်းမညီမ', 'ယောင်းမမိခင်', 'ယောင်းမတူမ',
    'မရီးအစ်မ', 'မရီးညီမ', 'မရီးမိခင်', 'မရီးတူမ',
    'ခယ်မသမီး',
    'ခဲအိုအစ်မ', 'ခဲအိုညီမ', 'ခဲအိုမိခင်',
    'ယောက်ဖဇနီး', 'ယောက်ဖအစ်မ', 'ယောက်ဖညီမ', 'ယောက်ဖမိခင်',
    'မတ်ဇနီး', 'လင်ညီအစ်မ', 'မတ်သမီး',
  ];
  for (const rel of extendedMaleRels) {
    assert.equal(validateMyanmarText(rel, 'household_relationship'), null, `Expected "${rel}" to be allowed`);
    assert.equal(validateGenderRelationshipConsistency('ကျား', rel), null, `Expected male valid for "${rel}"`);
    assert.ok(validateGenderRelationshipConsistency('မ', rel), `Expected female rejected for "${rel}"`);
  }
  for (const rel of extendedFemaleRels) {
    assert.equal(validateMyanmarText(rel, 'household_relationship'), null, `Expected "${rel}" to be allowed`);
    assert.equal(validateGenderRelationshipConsistency('မ', rel), null, `Expected female valid for "${rel}"`);
    assert.ok(validateGenderRelationshipConsistency('ကျား', rel), `Expected male rejected for "${rel}"`);
  }

  // Male name prefix exceptions
  assert.equal(checkGenderNamePrefixWarning('မျိုးမင်း', 'ကျား'), null);
  assert.equal(checkGenderNamePrefixWarning('မွန်အောင်', 'ကျား'), null);
  assert.equal(checkGenderNamePrefixWarning('မေတ္တာအောင်', 'ကျား'), null);
  assert.ok(checkGenderNamePrefixWarning('မအေး', 'ကျား'));

  // Ward / Village / Group strict suffix + numbered wards (e.g. ရပ်ကွက်(၃))
  assert.equal(validateWardVillageGroup('ကောင်းတပ် ရွာ, ကောင်းတပ် အုပ်စု'), null);
  assert.equal(validateWardVillageGroup('ရပ်ကွက်(၃)'), null);
  assert.equal(validateWardVillageGroup('ရပ်ကွက် (၁)'), null);
  assert.equal(validateWardVillageGroup('ရပ်ကွက်(၁-က)'), null);
  assert.equal(validateWardVillageGroup('ရပ်ကွက် ၃'), null);
  assert.ok(validateWardVillageGroup('ရပ်ကွက်(၀)'));
  assert.ok(validateWardVillageGroup('ရပ်ကွက်()'));
  assert.ok(validateWardVillageGroup('ရွာ'));
  assert.ok(validateWardVillageGroup('ကောင်းခါးရွာသစ်'));
  assert.equal(autoCorrectWardVillageGroup('ရက်ကွက် (၃)'), 'ရပ်ကွက်(၃)');
  assert.equal(
    autoCorrectWardVillageGroup('ကောင်းခါးကျေးရွာ၊ဆိုက်ခေါင်ကျေးရွာအုပ်စု'),
    'ကောင်းခါး ရွာ, ဆိုက်ခေါင် အုပ်စု'
  );

  // Previous ID & export normalizer (including strict 7 official NRC types)
  assert.equal(validatePreviousId('၁၃/နမတ(နိုင်)၀၅၀၉၈၃'), null);
  assert.equal(validatePreviousId('၁၃/နမတ(ဧည့်)၀၅၀၉၈၃'), null);
  assert.equal(validatePreviousId('၁၃/နမတ(ပြု)၀၅၀၉၈၃'), null);
  assert.equal(validatePreviousId('၁၃/နမတ(ယာယီ)၀၅၀၉၈၃'), null);
  assert.ok(validatePreviousId('၁၃/နမတ(နိင်)၀၅၀၉၈၃')); // missing ု in နိုင်
  assert.ok(validatePreviousId('၁၃/နမတ(မောင်)၀၅၀၉၈၃')); // invalid NRC type
  assert.equal(validatePreviousId('NTU-127191'), null);
  assert.equal(validatePreviousId('E/KME-292998'), null);
  assert.equal(normalizePreviousIdForExport('ntu - 127191'), 'NTU-127191');
  assert.equal(normalizePreviousIdForExport('၁၃ / နမတ (နိုင်) ၀၅၀၉၈၃'), '၁၃/နမတ(နိုင်)၀၅၀၉၈၃');
  assert.equal(normalizeHouseholdNo('ကောင်းခါး - ၁'), 'ကောင်းခါး-၁');

  // Ta'ang Land ID + DOB cross-check
  assert.equal(validateTaangLandId('No - 010031561977010920'), null);
  assert.ok(validateTaangLandId('No - 01003'));
  assert.equal(
    validateTaangLandIdDobMatch('No - 010031561977010920', new Date(1977, 5, 15), '၁၅.၆.၁၉၇၇'),
    null
  );
  assert.equal(
    validateTaangLandIdDobMatch('No - 01003661993010922', new Date(1993, 5, 6), '၆.၆.၁၉၉၃'),
    null
  );
  assert.ok(
    validateTaangLandIdDobMatch('No - 010031561977010920', new Date(1978, 5, 15), '၁၅.၆.၁၉၇၈')
  );
});

test('processData passes clean household and enforces zero warnings', () => {
  const raw = [
    STANDARD_CSV_HEADERS,
    makeValidRow(),
    makeValidRow({
      household_no: '',
      name: 'ဒေါ်အေးမွန်',
      date_of_birth: '၂၀.၀၈.၁၉၈၀',
      gender: 'မ',
      fathers_name: 'ဦးစိန်',
      mothers_name: '',
      household_relationship: 'ဇနီး',
      occupation: 'တောင်သူ',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'မောင်ထွန်း',
      date_of_birth: '၀၅.၀၃.၂၀၀၅',
      gender: 'ကျား',
      fathers_name: 'ဦးအောင်မင်း',
      mothers_name: 'ဒေါ်အေးမွန်',
      household_relationship: 'သား',
      occupation: 'ကျောင်းသား',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];

  const res = processData(raw, { sheetNames: ['Sheet1'], hiddenSheets: [], merges: [] });
  assert.equal(res.isValid, true);
  assert.equal(res.errors.length, 0);
  assert.equal(res.warnings.length, 0);
  assert.equal(res.validRows.length, 3);
  assert.equal(res.fileSummary.uniqueHouseholds, 1);
  assert.equal(res.fileSummary.headCount, 1);
});

test('processData enforces 11 required headers, duplicate headers, hidden sheets, and merged cells', () => {
  // Missing religious & nationality headers
  const reducedHeaders = STANDARD_CSV_HEADERS.filter((h) => h !== 'Religious' && h !== 'Nationality');
  const reducedRow = makeValidRow().filter(
    (_, idx) => STANDARD_CSV_HEADERS[idx] !== 'Religious' && STANDARD_CSV_HEADERS[idx] !== 'Nationality'
  );
  const missingRes = processData([reducedHeaders, reducedRow]);
  assert.equal(missingRes.isValid, false);
  assert.ok(missingRes.headerAnalysis.missingStandardHeaders.includes('religious'));
  assert.ok(missingRes.headerAnalysis.missingStandardHeaders.includes('nationality'));

  // Duplicate mapped headers
  const dupHeaders = [...STANDARD_CSV_HEADERS, 'House No.'];
  const dupRow = [...makeValidRow(), '၁၂'];
  const dupRes = processData([dupHeaders, dupRow]);
  assert.equal(dupRes.isValid, false);
  assert.equal(dupRes.headerAnalysis.duplicateHeaders.length, 1);

  // Hidden sheet rejection
  const hiddenRes = processData([STANDARD_CSV_HEADERS, makeValidRow()], {
    sheetNames: ['Sheet1'],
    hiddenSheets: ['HiddenBackup'],
    merges: [],
  });
  assert.equal(hiddenRes.isValid, false);
  assert.equal(hiddenRes.hasHiddenSheets, true);
  assert.deepEqual(hiddenRes.hiddenSheets, ['HiddenBackup']);

  // Merged cells rejection
  const mergeRes = processData([STANDARD_CSV_HEADERS, makeValidRow()], {
    sheetNames: ['Sheet1'],
    hiddenSheets: [],
    merges: ['A2:A4'],
  });
  assert.equal(mergeRes.isValid, false);
  assert.equal(mergeRes.hasMergedCells, true);
  assert.deepEqual(mergeRes.mergedCellRanges, ['A2:A4']);
});

test('processData catches Excel formula errors in data rows and header row', () => {
  const raw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({ name: '#REF!', occupation: '#N/A' }),
  ];
  const res = processData(raw, { sheetNames: ['Sheet1'] });
  assert.equal(res.isValid, false);
  assert.equal(res.formulaErrorCount, 2);
  const rowErr = res.errors.find((e) => e.rowNumber === 2);
  assert.ok(rowErr);
  const formulaIssues = rowErr.spellingIssues.filter(
    (s) => s.field === 'Excel ဖော်မြူလာ အမှား (Formula Error)'
  );
  assert.equal(formulaIssues.length, 2);
});

test('processData enforces household head rules, parent name spelling check, child age gap, and duplicate IDs', () => {
  const raw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁',
      name: 'ဦးခင်ဗဟာဒူး',
      date_of_birth: '၁၅.၀၆.၁၉၈၀',
      taang_land_id_no: 'No - 010031561980010920',
    }),
    // Typo in father's name (ဦးခင်းဗဟာဒူး vs ဦးခင်ဗဟာဒူး) + age gap < 12 (born 1975 > head 1980)
    makeValidRow({
      household_no: '',
      name: 'မောင်ကျော်',
      date_of_birth: '၁၀.၀၅.၁၉၇၅',
      gender: 'ကျား',
      fathers_name: 'ဦးခင်းဗဟာဒူး',
      mothers_name: 'ဒေါ်မြ',
      household_relationship: 'သား',
      occupation: 'တောင်သူ',
      previous_id_no: '',
      taang_land_id_no: 'No - 010031561980010920', // duplicate Ta'ang Land ID!
    }),
    // New head missing Household No. + both parents blank
    makeValidRow({
      household_no: '',
      name: 'ဦးစိုး',
      date_of_birth: '၀၁.၀၁.၁၉၇၀',
      fathers_name: '',
      mothers_name: '',
      household_relationship: 'ဦးစီး',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];

  const res = processData(raw, { sheetNames: ['Sheet1'] });
  assert.equal(res.isValid, false);
  assert.equal(res.duplicateTaangLandIds.length, 1);

  const row3 = res.errors.find((e) => e.rowNumber === 3);
  assert.ok(row3.spellingIssues.some((s) => s.field === 'မိဘအမည် ကိုက်ညီမှု'));
  assert.ok(row3.spellingIssues.some((s) => s.field === 'အသက် နှင့် တော်စပ်ပုံ'));
  assert.ok(
    row3.spellingIssues.some((s) => s.field === "တအာင်းပြည်မြေအမှတ် ထပ်နေမှု (Duplicate Ta'ang Land ID)")
  );

  const row4 = res.errors.find((e) => e.rowNumber === 4);
  assert.ok(row4.spellingIssues.some((s) => s.field === 'အိမ်ထောင်စုနံပါတ်'));
  assert.ok(row4.spellingIssues.some((s) => s.field === 'အဖေ / အမေအမည်'));
});

test('Extreme age (> 130 years) and elderly student (> 80) fail as Hard Error while elders 111–130 (including 1904-born age 121–122) pass with review notice', () => {
  const raw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁',
      date_of_birth: '၁၅.၀၆.၁၈၉၂', // > 130 years old -> extreme age Hard Error
      submission_date: '၀၁.၀၆.၂၀၂၆',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၂',
      name: 'ဦးဘစိန်',
      date_of_birth: '၁၅.၀၆.၁၉၁၃', // 112 years old -> passes with non-blocking elderlyReviewList notice
      submission_date: '၀၁.၀၆.၂၀၂၆',
      occupation: 'မှီခို',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၃',
      name: 'ဒေါ်မြ',
      gender: 'မ',
      date_of_birth: '၃၀.၁၁.၁၉၀၄', // 121 years old (born 30.11.1904 on 3.6.2026) -> passes cleanly!
      submission_date: '၀၃.၀၆.၂၀၂၆',
      occupation: 'လက်ဖက်',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၄',
      name: 'မောင်လေး',
      date_of_birth: '၁၅.၀၆.၁၉၁၂', // 113 years old listed as ကျောင်းသား (typo for 2012) -> Hard Error
      submission_date: '၀၁.၀၆.၂၀၂၆',
      occupation: 'ကျောင်းသား',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];
  const res = processData(raw, { sheetNames: ['Sheet1'] });
  assert.equal(res.isValid, false);
  assert.equal(res.warnings.length, 0);
  const row2 = res.errors.find((e) => e.rowNumber === 2);
  assert.ok(row2);
  assert.ok(row2.spellingIssues.some((s) => s.field === 'အသက် နှင့် မွေးသက္ကရာဇ်'));
  assert.equal(res.errors.find((e) => e.rowNumber === 3), undefined);
  assert.equal(res.errors.find((e) => e.rowNumber === 4), undefined);
  const row5 = res.errors.find((e) => e.rowNumber === 5);
  assert.ok(row5);
  assert.ok(row5.spellingIssues.some((s) => s.field === 'အသက် နှင့် အလုပ်အကိုင်'));
  assert.ok(res.fileSummary.elderlyReviewList.some((x) => x.rowNumber === 3 && x.age === 112));
  assert.ok(res.fileSummary.elderlyReviewList.some((x) => x.rowNumber === 4 && x.age === 121));

  // Real-world household from paper register: Son as ဦးစီး (born 1972) + elderly biological father တာအိုက်ဖ (born 30.11.1904, age 121) passes 100% cleanly
  const sonHeadRaw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကယားကြီး-၁',
      name: 'တာမောင်ညွန့်',
      date_of_birth: '၂၈.၈.၁၉၇၂', // 53 yrs son as Head
      gender: 'က',
      fathers_name: 'တာအိုက်ဖ',
      mothers_name: 'ယာအေးဂိန်း',
      household_relationship: 'ဦးစီး',
      occupation: 'လက်ဖက်',
      previous_id_no: '၁၃/နဆန(နိုင်)၀၈၄၈၇၉',
      ward_village_group: 'ကယားကြီး ရွာ, ကယားကြီး အုပ်စု',
      submission_date: '၃.၆.၂၀၂၆',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'တာအိုက်ဖ',
      date_of_birth: '၃၀.၁၁.၁၉၀၄', // 121 yrs elderly biological father from official paper form
      gender: 'က',
      fathers_name: 'တာညွန့်မောင်',
      mothers_name: '',
      household_relationship: 'ဖခင်',
      occupation: 'လက်ဖက်',
      previous_id_no: '၁၃/နဆန(နိုင်)၀၁၉၁၀၉',
      ward_village_group: 'ကယားကြီး ရွာ, ကယားကြီး အုပ်စု',
      submission_date: '၃.၆.၂၀၂၆',
      taang_land_id_no: '',
    }),
  ];
  const sonHeadRes = processData(sonHeadRaw, { sheetNames: ['Sheet1'] });
  assert.equal(sonHeadRes.isValid, true, JSON.stringify(sonHeadRes.errors));
  assert.equal(sonHeadRes.warnings.length, 0);
  assert.equal(sonHeadRes.fileSummary.elderlyReviewList.length, 1);
  assert.equal(sonHeadRes.fileSummary.elderlyReviewList[0].rowNumber, 3);
  assert.equal(sonHeadRes.fileSummary.elderlyReviewList[0].age, 121);
});

test('Official Taang Gazetteer catches whole-file location typos with zero false positives on unlisted villages', () => {
  // Verify no duplicate exact entries and every canonical gazetteer entry passes cleanly without self-collision
  const suffixByCat = { ward: 'ရပ်ကွက်', group: 'အုပ်စု', village: 'ရွာ' };
  for (const [cat, list] of Object.entries(OFFICIAL_LOCATIONS)) {
    const unique = new Set(list);
    assert.equal(unique.size, list.length, `Duplicate entry in OFFICIAL_LOCATIONS.${cat}`);
    for (const base of list) {
      assert.equal(
        checkLocationSegmentGazetteer(`${base} ${suffixByCat[cat]}`, cat),
        null,
        `Canonical entry failed gazetteer check in ${cat}: "${base}"`
      );
    }
  }

  // Whole-file consistent typos (100% of rows misspelled)
  assert.ok(checkDistrictGazetteer('မန်တုန် ခရိုင်'));
  assert.ok(checkTownshipGazetteer('နမ္မတု မြို့နယ်'));
  assert.ok(checkLocationSegmentGazetteer('ဟိုမန် အုပ်စု', 'group'));
  assert.ok(checkLocationSegmentGazetteer('ကောင်းခါ ရွာ', 'village'));
  assert.ok(checkLocationSegmentGazetteer('မန်ကောင့် အုပ်စု', 'group'));

  // Exact official names (including distinct tone-pair groups မန်ကောင် & မန်ကောင်း) & unlisted remote villages pass cleanly
  assert.equal(checkDistrictGazetteer('မန်တုံ ခရိုင်'), null);
  assert.equal(checkTownshipGazetteer('နမ္မတူ မြို့နယ်'), null);
  assert.equal(checkLocationSegmentGazetteer('ဟိုမန်း အုပ်စု', 'group'), null);
  assert.equal(checkLocationSegmentGazetteer('မန်ကောင် အုပ်စု', 'group'), null);
  assert.equal(checkLocationSegmentGazetteer('မန်ကောင်း အုပ်စု', 'group'), null);
  assert.equal(checkLocationSegmentGazetteer('မန်ကောင် ရွာ', 'village'), null);
  assert.equal(checkLocationSegmentGazetteer('မန်ကောင်း ရွာ', 'village'), null);
  assert.equal(checkLocationSegmentGazetteer('ပန်ခမ်း ရွာ', 'village'), null);
  assert.equal(checkLocationSegmentGazetteer('မိုင်းဘော်(၁) ရပ်ကွက်', 'ward'), null);
  assert.equal(checkLocationSegmentGazetteer('မိုင်းဘော်(၂) ရပ်ကွက်', 'ward'), null);

  // End-to-end processData whole-file consistent typo rejection
  const raw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      ward_village_group: 'ကောင်းခါ ရွာ, ဟိုမန် အုပ်စု',
      township: 'နမ္မတု မြို့နယ်',
      district: 'မန်တုန် ခရိုင်',
    }),
  ];
  const res = processData(raw, { sheetNames: ['Sheet1'] });
  assert.equal(res.isValid, false);
  const row2 = res.errors.find((e) => e.rowNumber === 2);
  assert.ok(row2.spellingIssues.some((s) => s.field === 'ခရိုင်' && s.issue.includes('မန်တုံ ခရိုင်')));
  assert.ok(row2.spellingIssues.some((s) => s.field === 'မြို့နယ်' && s.issue.includes('နမ္မတူ မြို့နယ်')));
  assert.ok(row2.spellingIssues.some((s) => s.field === 'ရပ်ကွက်/ရွာ/အုပ်စု' && s.issue.includes('ဟိုမန်း အုပ်စု')));
  assert.ok(row2.spellingIssues.some((s) => s.field === 'ရပ်ကွက်/ရွာ/အုပ်စု' && s.issue.includes('ကောင်းခါး ရွာ')));
});

test('processData produces grouped duplicatePreviousIds and duplicatePersons (including Mother fallback)', () => {
  const raw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁',
      name: 'ဦးအောင်မင်း',
      date_of_birth: '၁၅.၀၆.၁၉၇၇',
      fathers_name: 'ဦးဘ',
      mothers_name: 'ဒေါ်မြ',
      previous_id_no: '၁၃/နမတ(နိုင်)၀၅၀၉၈၃',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၂',
      name: 'ဦးအောင်မင်း',
      date_of_birth: '၁၅.၀၆.၁၉၇၇',
      fathers_name: 'ဦးဘ',
      mothers_name: 'ဒေါ်မြ',
      previous_id_no: '၁၃/နမတ(နိုင်)၀၅၀၉၈၃',
      taang_land_id_no: '',
    }),
    // Mother's Name fallback duplicate (father blank on Row 5)
    makeValidRow({
      household_no: 'ကောင်းတပ်-၃',
      name: 'ဒေါ်စုစု',
      date_of_birth: '၁၀.၀၅.၁၉၈၅',
      gender: 'မ',
      fathers_name: 'ဦးထွန်း',
      mothers_name: 'ဒေါ်လှ',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၄',
      name: 'ဒေါ်စုစု',
      date_of_birth: '၁၀.၀၅.၁၉၈၅',
      gender: 'မ',
      fathers_name: '',
      mothers_name: 'ဒေါ်လှ',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];

  const res = processData(raw, { sheetNames: ['Sheet1'] });
  assert.equal(res.isValid, false);
  assert.equal(res.duplicatePreviousIds.length, 1);
  assert.equal(res.duplicatePreviousIds[0].count, 2);
  assert.equal(res.fileSummary.duplicatePreviousIdCount, 1);
  assert.equal(res.fileSummary.duplicatePreviousIdRowsCount, 2);

  assert.equal(res.duplicatePersons.length, 2);
  assert.equal(res.fileSummary.duplicatePersonCount, 2);
  assert.equal(res.fileSummary.duplicatePersonRowsCount, 4);
  assert.ok(res.duplicatePersons.some((g) => g.matchType === 'father' && g.name === 'ဦးအောင်မင်း'));
  assert.ok(res.duplicatePersons.some((g) => g.matchType === 'mother' && g.name === 'ဒေါ်စုစု'));
});

test('Remarried households, step-parents, rural age gaps, and adult students pass cleanly while impossible age inversions fail', () => {
  // Real-world remarried household: Father (50) + 2nd Wife (30) + Daughter (22) + Grandchild (20) + Stepmother listed as မိခင် (58) + Adult student (34)
  const validRemarried = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁',
      name: 'ဦးအောင်မင်း',
      date_of_birth: '၁၅.၀၆.၁၉၇၅', // 50 yrs
      gender: 'ကျား',
      household_relationship: 'ဦးစီး',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'ဒေါ်စုစု',
      date_of_birth: '၁၅.၀၆.၁၉၉၅', // 30 yrs (second wife, only 8 yrs older than daughter)
      gender: 'မ',
      fathers_name: 'ဦးစိန်',
      mothers_name: 'ဒေါ်အေး',
      household_relationship: 'ဇနီး',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'နန်းစံမိုး',
      date_of_birth: '၁၅.၀၆.၂၀၀၃', // 22 yrs (daughter from 1st marriage, even if mother's name filled with 2nd wife)
      gender: 'မ',
      fathers_name: 'ဦးအောင်မင်း',
      mothers_name: 'ဒေါ်စုစု',
      household_relationship: 'သမီး',
      occupation: 'တောင်သူ',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'မောင်လေး',
      date_of_birth: '၁၅.၀၆.၂၀၀၅', // 20 yrs grandchild (gap = 30, or test 20-yr gap -> 1995 -> 30 vs 50)
      gender: 'ကျား',
      fathers_name: 'ဦးထွန်း',
      mothers_name: 'ဒေါ်လှ',
      household_relationship: 'မြေး',
      occupation: 'ကျောင်းသား',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'ဒေါ်ခင်',
      date_of_birth: '၁၅.၀၆.၁၉၆၇', // 58 yrs (only 8 yrs older than head, e.g. stepmother listed as မိခင်)
      gender: 'မ',
      fathers_name: 'ဦးမောင်',
      mothers_name: 'ဒေါ်သန်း',
      household_relationship: 'မိခင်',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'မောင်ဝင်း',
      date_of_birth: '၁၅.၀၆.၁၉၉၁', // 34 yrs adult student
      gender: 'ကျား',
      fathers_name: 'ဦးအောင်မင်း',
      mothers_name: 'ဒေါ်မြ',
      household_relationship: 'သား',
      occupation: 'ကျောင်းသား',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];

  const passRes = processData(validRemarried, { sheetNames: ['Sheet1'] });
  assert.equal(passRes.isValid, true, JSON.stringify(passRes.errors));

  // Impossible inversions MUST still fail: grandchild >= head, parent <= head, toddler < 4 as student
  const impossible = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁',
      name: 'ဦးအောင်မင်း',
      date_of_birth: '၁၅.၀၆.၁၉၈၀', // 45 yrs
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'မောင်ကြီး',
      date_of_birth: '၁၅.၀၆.၁၉၇၈', // 47 yrs grandchild > 45 head
      gender: 'ကျား',
      fathers_name: 'ဦးထွန်း',
      mothers_name: 'ဒေါ်လှ',
      household_relationship: 'မြေး',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'ဦးသိန်း',
      date_of_birth: '၁၅.၀၆.၁၉၈၅', // 40 yrs father < 45 head
      gender: 'ကျား',
      fathers_name: 'ဦးစံ',
      mothers_name: 'ဒေါ်တင်',
      household_relationship: 'ဖခင်',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'မောင်ငယ်',
      date_of_birth: '၁၅.၀၆.၂၀၂၃', // 2 yrs toddler listed as ကျောင်းသား
      gender: 'ကျား',
      fathers_name: 'ဦးအောင်မင်း',
      mothers_name: 'ဒေါ်မြ',
      household_relationship: 'သား',
      occupation: 'ကျောင်းသား',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];
  const failRes = processData(impossible, { sheetNames: ['Sheet1'] });
  assert.equal(failRes.isValid, false);
  assert.ok(failRes.errors.find((e) => e.rowNumber === 3)?.spellingIssues.some((s) => s.field === 'အသက် နှင့် တော်စပ်ပုံ'));
  assert.ok(failRes.errors.find((e) => e.rowNumber === 4)?.spellingIssues.some((s) => s.field === 'အသက် နှင့် တော်စပ်ပုံ'));
  assert.ok(failRes.errors.find((e) => e.rowNumber === 5)?.spellingIssues.some((s) => s.field === 'အသက် နှင့် အလုပ်အကိုင်'));
});

test('Rural child occupation rule allows age 6+ farming/trade while blocking toddlers (<6) and impossible roles (<12)', () => {
  // 8-year-old helping family with တောင်သူ must PASS
  const validChildFarming = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁',
      name: 'ဦးအောင်မင်း',
      date_of_birth: '၁၅.၀၆.၁၉၈၀',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'စိုင်းအောင်မိန်း',
      date_of_birth: '၁၅.၀၆.၂၀၁၇', // 8 yrs in 2025
      gender: 'ကျား',
      fathers_name: 'ဦးအောင်မင်း',
      mothers_name: 'ဒေါ်မြ',
      household_relationship: 'သား',
      occupation: 'တောင်သူ',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];
  const passRes = processData(validChildFarming, { sheetNames: ['Sheet1'] });
  assert.equal(passRes.isValid, true, JSON.stringify(passRes.errors));

  // Toddler (3 yrs) marked တောင်သူ and 8-year-old marked ပင်စင်စား MUST fail
  const invalidChildOcc = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁',
      name: 'ဦးအောင်မင်း',
      date_of_birth: '၁၅.၀၆.၁၉၈၀',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'မောင်လေး',
      date_of_birth: '၁၅.၀၆.၂၀၂၂', // 3 yrs toddler
      gender: 'ကျား',
      fathers_name: 'ဦးအောင်မင်း',
      mothers_name: 'ဒေါ်မြ',
      household_relationship: 'သား',
      occupation: 'တောင်သူ',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'မောင်ထွန်း',
      date_of_birth: '၁၅.၀၆.၂၀၁၇', // 8 yrs impossible retiree
      gender: 'ကျား',
      fathers_name: 'ဦးအောင်မင်း',
      mothers_name: 'ဒေါ်မြ',
      household_relationship: 'သား',
      occupation: 'ပင်စင်စား',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];
  const failRes = processData(invalidChildOcc, { sheetNames: ['Sheet1'] });
  assert.equal(failRes.isValid, false);
  assert.ok(failRes.errors.find((e) => e.rowNumber === 3)?.spellingIssues.some((s) => s.field === 'အသက် နှင့် အလုပ်အကိုင်'));
  assert.ok(failRes.errors.find((e) => e.rowNumber === 4)?.spellingIssues.some((s) => s.field === 'အသက် နှင့် အလုပ်အကိုင်'));
});

test('Numbered ward file (e.g. ရပ်ကွက်(၃), မိုင်းဘော် မြို့နယ်, မိုင်းဘော်(၃)-၁) passes end-to-end', () => {
  const raw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'မိုင်းဘော်(၃)-၁',
      name: 'ဦးနေလင်း',
      ward_village_group: 'ရပ်ကွက်(၃)',
      township: 'မိုင်းဘော် မြို့နယ်',
      district: 'မန်တုံ ခရိုင်',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'ဒေါ်ရင်ချန်',
      date_of_birth: '၂၀.၀၈.၁၉၈၀',
      gender: 'မ',
      fathers_name: 'ဦးစိန်',
      mothers_name: 'ဒေါ်အေး',
      household_relationship: 'ဇနီး',
      ward_village_group: 'ရပ်ကွက်(၃)',
      township: 'မိုင်းဘော် မြို့နယ်',
      district: 'မန်တုံ ခရိုင်',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];
  const res = processData(raw, { sheetNames: ['Sheet1'] });
  assert.equal(res.isValid, true, JSON.stringify(res.errors));
});

test('Zero-width characters never trigger ghost errors and duplicate English Previous IDs display cleanly without mixed digits', () => {
  // Trailing \u200B / \uFEFF / \u00A0 across all critical fields must pass cleanly
  const zwRaw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁\u200B',
      name: '\uFEFFဦးအောင်မင်း\u200B',
      previous_id_no: '၁၃/နမတ(နိုင်)၀၅၀၉၈၃\u200B',
      taang_land_id_no: '\u200BNo - 010031561977010920\u200B',
      ward_village_group: 'ကောင်းတပ် ရွာ, ကောင်းတပ် အုပ်စု\u200B',
      township: 'နမ္မတူ\u00A0မြို့နယ်\u200B',
      district: 'မန်တုံ ခရိုင်\u200B',
    }),
  ];
  const zwRes = processData(zwRaw, { sheetNames: ['Sheet1'] });
  assert.equal(zwRes.isValid, true, JSON.stringify(zwRes.errors));

  // Duplicate English Previous ID must display as NTU-127191 (NOT NTU-၁၂၇၁၉၁)
  const dupEngPrevRaw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁',
      name: 'ဦးအောင်မင်း',
      previous_id_no: 'NTU-127191',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၂',
      name: 'ဦးဘစိန်',
      previous_id_no: 'NTU-127191',
      taang_land_id_no: '',
    }),
  ];
  const dupRes = processData(dupEngPrevRaw, { sheetNames: ['Sheet1'] });
  assert.equal(dupRes.isValid, false);
  assert.equal(dupRes.duplicatePreviousIds.length, 1);
  assert.equal(dupRes.duplicatePreviousIds[0].id, 'NTU-127191');
  const prevErr = dupRes.errors[0].spellingIssues.find((s) => s.field === 'ယခင်အမှတ်စဉ်');
  assert.ok(prevErr.issue.includes('NTU-127191'));
  assert.equal(prevErr.issue.includes('NTU-၁၂၇၁၉၁'), false);
});

test('Strict 1 File = 1 Exact Ward/Village/Group, 1 Exact Township, 1 Exact District rejects any single-row or multi-village mismatch', () => {
  // 1) 1 mismatched row out of 100 for Ward/Village/Group, Township, and District
  const rows100 = [STANDARD_CSV_HEADERS];
  for (let i = 1; i <= 100; i++) {
    const isOutlier = i === 100;
    rows100.push(
      makeValidRow({
        household_no: `ကောင်းတပ်-${arabicDigitStr(i)}`,
        name: `ဦးအောင်${arabicDigitStr(i)}`,
        ward_village_group: isOutlier
          ? 'ကောင်းသာ ရွာ, ကောင်းတပ် အုပ်စု'
          : 'ကောင်းတပ် ရွာ, ကောင်းတပ် အုပ်စု',
        township: isOutlier ? 'မန်တုံ မြို့နယ်' : 'နမ္မတူ မြို့နယ်',
        district: isOutlier ? 'နမ့်ဆန် ခရိုင်' : 'မန်တုံ ခရိုင်',
        previous_id_no: '',
        taang_land_id_no: '',
      })
    );
  }
  const res100 = processData(rows100, { sheetNames: ['Sheet1'] });
  assert.equal(res100.isValid, false);
  assert.equal(res100.errors.length, 1);
  const outlierErr = res100.errors[0];
  assert.equal(outlierErr.rowNumber, 101);
  assert.ok(
    outlierErr.spellingIssues.some(
      (s) =>
        s.field === 'ရပ်ကွက်/ရွာ/အုပ်စု' &&
        s.issue.includes('99 rows') &&
        s.issue.includes('1 rows')
    )
  );
  assert.ok(
    outlierErr.spellingIssues.some(
      (s) => s.field === 'မြို့နယ်' && s.issue.includes('99 rows') && s.issue.includes('1 rows')
    )
  );
  assert.ok(
    outlierErr.spellingIssues.some(
      (s) => s.field === 'ခရိုင်' && s.issue.includes('99 rows') && s.issue.includes('1 rows')
    )
  );

  // 2) Two distinct villages under the same group (plus ဟောင်း/သစ် locality pair & numbered wards) MUST fail and flag EVERY non-primary row
  const multiVillageRaw = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'ကောင်းတပ်-၁',
      name: 'ဦးတစ်',
      ward_village_group: 'ပန်ခမ်းဟောင်း ရွာ, ကောင်းတပ် အုပ်စု',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၂',
      name: 'ဦးနှစ်',
      ward_village_group: 'ပန်ခမ်းဟောင်း ရွာ , ကောင်းတပ် အုပ်စု', // harmless comma spacing -> matches primary
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၃',
      name: 'ဦးသုံး',
      ward_village_group: 'ပန်ခမ်းဟောင်း ရွာ, ကောင်းတပ် အုပ်စု',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၄',
      name: 'ဦးလေး',
      ward_village_group: 'ပန်ခမ်းသစ် ရွာ, ကောင်းတပ် အုပ်စု', // locality modifier pair -> still rejected!
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'ကောင်းတပ်-၅',
      name: 'ဦးငါး',
      ward_village_group: 'ကောင်းသာ ရွာ, ကောင်းတပ် အုပ်စု', // 2nd distinct village under same group -> rejected!
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];
  const multiVillageRes = processData(multiVillageRaw, { sheetNames: ['Sheet1'] });
  assert.equal(multiVillageRes.isValid, false);
  const flaggedRows = multiVillageRes.errors.map((e) => e.rowNumber);
  assert.deepEqual(flaggedRows, [5, 6]);
  for (const rNum of [5, 6]) {
    const errObj = multiVillageRes.errors.find((e) => e.rowNumber === rNum);
    assert.ok(
      errObj.spellingIssues.some(
        (s) =>
          s.field === 'ရပ်ကွက်/ရွာ/အုပ်စု' &&
          s.issue.includes('Multiple Ward/Village/Group values in one file')
      )
    );
  }

  // 3) Numbered wards mixed in one file (ရပ်ကွက်(၁) vs ရပ်ကွက်(၂)) MUST fail and flag every mismatched row
  const numberedWardsMixed = [
    STANDARD_CSV_HEADERS,
    makeValidRow({
      household_no: 'မိုင်းဘော်(၁)-၁',
      name: 'ဦးတစ်',
      ward_village_group: 'ရပ်ကွက်(၁)',
      township: 'မိုင်းဘော် မြို့နယ်',
      district: 'မန်တုံ ခရိုင်',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'ဒေါ်နှစ်',
      gender: 'မ',
      household_relationship: 'ဇနီး',
      ward_village_group: 'ရပ်ကွက်(၁)',
      township: 'မိုင်းဘော် မြို့နယ်',
      district: 'မန်တုံ ခရိုင်',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: 'မိုင်းဘော်(၂)-၁',
      name: 'ဦးသုံး',
      ward_village_group: 'ရပ်ကွက်(၂)',
      township: 'မိုင်းဘော် မြို့နယ်',
      district: 'မန်တုံ ခရိုင်',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
    makeValidRow({
      household_no: '',
      name: 'ဒေါ်လေး',
      gender: 'မ',
      household_relationship: 'ဇနီး',
      ward_village_group: 'ရပ်ကွက်(၂)',
      township: 'မိုင်းဘော် မြို့နယ်',
      district: 'မန်တုံ ခရိုင်',
      previous_id_no: '',
      taang_land_id_no: '',
    }),
  ];
  const mixedWardsRes = processData(numberedWardsMixed, { sheetNames: ['Sheet1'] });
  assert.equal(mixedWardsRes.isValid, false);
  assert.deepEqual(
    mixedWardsRes.errors
      .filter((e) => e.spellingIssues.some((s) => s.field === 'ရပ်ကွက်/ရွာ/အုပ်စု'))
      .map((e) => e.rowNumber),
    [4, 5]
  );
});

function arabicDigitStr(n) {
  return String(n).replace(/[0-9]/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[Number(d)]);
}

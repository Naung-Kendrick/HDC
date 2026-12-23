import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {
  STANDARD_CSV_HEADERS,
  createErrorReportWorkbook,
  createSampleTemplateWorkbook,
  createVerifiedWorkbook,
  parseExcelArrayBuffer,
  processData,
  sanitizeExportCell,
} from '../src/utils/tpsValidation.js';

test('parseExcelArrayBuffer extracts dates, richText, merges, hidden sheets, and formula errors', async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('MainSheet');
  ws.addRow(STANDARD_CSV_HEADERS);
  ws.addRow([
    'ကောင်းတပ်-၁',
    { richText: [{ text: 'ဦးအောင်' }, { text: 'မင်း' }] },
    new Date('1985-06-14T17:30:00.000Z'), // UTC+06:30 midnight -> should round to 15.06.1985
    'ကျား',
    'ဦးဘ',
    'ဒေါ်မြ',
    'ဦးစီး',
    { formula: '1/0', result: { error: '#DIV/0!' } },
    '၁၃/နမတ(နိုင်)၀၅၀၉၈၃',
    '',
    'တအာင်း',
    'တအာင်း',
    'ဗုဒ္ဓ',
    '၁၂',
    'ကောင်းတပ် ရွာ, ကောင်းတပ် အုပ်စု',
    'နမ္မတူ မြို့နယ်',
    'မန်တုံ ခရိုင်',
    '၁၀.၁၀.၂၀၂၅',
  ]);
  ws.mergeCells('A3:A4');

  const hiddenWs = wb.addWorksheet('SecretSheet', { state: 'hidden' });
  hiddenWs.addRow(['Hidden']);

  const buf = await wb.xlsx.writeBuffer();
  const parsed = await parseExcelArrayBuffer(buf);

  assert.deepEqual(parsed.sheetNames, ['MainSheet', 'SecretSheet']);
  assert.deepEqual(parsed.hiddenSheets, ['SecretSheet']);
  assert.ok(parsed.merges.includes('A3:A4'));
  assert.equal(parsed.jsonData[1][1], 'ဦးအောင်မင်း');
  assert.equal(parsed.jsonData[1][2], '၁၅.၀၆.၁၉၈၅');
  assert.equal(parsed.jsonData[1][7], '#DIV/0!');
  assert.equal(parsed.formulaErrors.length, 1);
  assert.equal(parsed.formulaErrors[0].error, '#DIV/0!');

  const res = processData(parsed.jsonData, {
    sheetNames: parsed.sheetNames,
    hiddenSheets: parsed.hiddenSheets,
    merges: parsed.merges,
    formulaErrors: parsed.formulaErrors,
  });
  assert.equal(res.isValid, false);
  assert.equal(res.hasHiddenSheets, true);
  assert.equal(res.hasMergedCells, true);
  assert.equal(res.formulaErrorCount, 1);
});

test('createVerifiedWorkbook normalizes all fields, fills carry-forward blanks, canonicalizes headers, and freezes Row 1', async () => {
  const customHeaders = STANDARD_CSV_HEADERS.map((h) => {
    if (h === 'House NO.') return 'House No.';
    if (h === 'Previous ID No.') return 'Previous Id';
    return h;
  });

  const rawData = [
    customHeaders,
    [
      'ကောင်းခါး - ၁',
      'ဦးအောင်မင်း',
      '၁၅.၆.၁၉၇၇',
      'ကျား',
      'ဦးဘ',
      'ဒေါ်မြ',
      'ဦးစီး',
      'စျေးရောင်း',
      'ntu - 127191',
      'No - 010031561977010920',
      'တအာင်း',
      'တအာင်း',
      'ဗုဒ္ဓ',
      '၁၂',
      'ကောင်းခါး ရွာ,ဆိုက်ခေါင် အုပ်စု',
      'နမ္မတူ မြို့နယ်',
      'မန်တုံ ခရိုင်',
      '၅.၉.၂၀၂၅',
    ],
    [
      '', // non-head blank household_no -> should carry forward normalized 'ကောင်းခါး-၁'
      'ဒေါ်အေးမွန်',
      '၆.၈.၁၉၈၀',
      'မ',
      'ဦးစိန်',
      '',
      'ဇနီး',
      'တောင်သူ',
      '၁၃ / နမတ (နိုင်) ၀၅၀၉၈၃',
      '',
      'တအာင်း',
      'တအာင်း',
      'ဗုဒ္ဓ',
      '၁၂',
      '', // carry forward ward_village_group
      '', // carry forward township
      '', // carry forward district
      '',
    ],
  ];

  const wb = createVerifiedWorkbook(rawData, { sheetNames: ['Verified'] });
  assert.ok(wb instanceof ExcelJS.Workbook);

  // Round-trip through real .xlsx buffer to prove ExcelJS serialization & freeze pane
  const buf = await wb.xlsx.writeBuffer();
  const reloaded = new ExcelJS.Workbook();
  await reloaded.xlsx.load(buf);

  const ws = reloaded.worksheets[0];
  assert.equal(ws.views[0]?.state, 'frozen');
  assert.equal(ws.views[0]?.ySplit, 1);

  // Canonical headers restored
  const outHeaders = [];
  for (let c = 1; c <= STANDARD_CSV_HEADERS.length; c++) {
    outHeaders.push(ws.getRow(1).getCell(c).value);
  }
  assert.equal(outHeaders[8], 'Previous ID No.');
  assert.equal(outHeaders[13], 'House NO.');
  assert.equal(ws.getRow(1).getCell(1).font?.name, 'Pyidaungsu');

  // Row 2 normalized values
  const r2 = ws.getRow(2);
  assert.equal(r2.getCell(1).value, 'ကောင်းခါး-၁');
  assert.equal(r2.getCell(3).value, '၁၅.၀၆.၁၉၇၇');
  assert.equal(r2.getCell(8).value, 'ဈေးရောင်း');
  assert.equal(r2.getCell(9).value, 'NTU-127191');
  assert.equal(r2.getCell(15).value, 'ကောင်းခါး ရွာ, ဆိုက်ခေါင် အုပ်စု');
  assert.equal(r2.getCell(18).value, '၀၅.၀၉.၂၀၂၅');

  // Row 3 carry-forward + normalization
  const r3 = ws.getRow(3);
  assert.equal(r3.getCell(1).value, 'ကောင်းခါး-၁');
  assert.equal(r3.getCell(3).value, '၀၆.၀၈.၁၉၈၀');
  assert.equal(r3.getCell(9).value, '၁၃/နမတ(နိုင်)၀၅၀၉၈၃');
  assert.equal(r3.getCell(15).value, 'ကောင်းခါး ရွာ, ဆိုက်ခေါင် အုပ်စု');
  assert.equal(r3.getCell(16).value, 'နမ္မတူ မြို့နယ်');
  assert.equal(r3.getCell(17).value, 'မန်တုံ ခရိုင်');
});

test('sanitizeExportCell neutralizes formula injection while preserving lone hyphen', () => {
  assert.equal(sanitizeExportCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeExportCell('+1+2'), "'+1+2");
  assert.equal(sanitizeExportCell('@cmd'), "'@cmd");
  assert.equal(sanitizeExportCell('-100'), "'-100");
  assert.equal(sanitizeExportCell('-'), '-');
  assert.equal(sanitizeExportCell(' \u200Bမြေး\uFEFF '), 'မြေး');
});

test('createErrorReportWorkbook and createSampleTemplateWorkbook produce valid .xlsx buffers', async () => {
  const errCheck = processData(
    [
      STANDARD_CSV_HEADERS,
      [
        'ကောင်းတပ်-၁',
        '#REF!',
        '၁၅.၀၆.၁၉၈၅',
        'ကျား',
        'ဦးဘ',
        'ဒေါ်မြ',
        'ဦးစီး',
        'တောင်သူ',
        '',
        '',
        'တအာင်း',
        'တအာင်း',
        'ဗုဒ္ဓ',
        '၁၂',
        'ကောင်းတပ် ရွာ, ကောင်းတပ် အုပ်စု',
        'နမ္မတူ မြို့နယ်',
        'မန်တုံ ခရိုင်',
        '၁၀.၁၀.၂၀၂၅',
      ],
      [
        'ကောင်းတပ်-၂',
        'ဦးအောင်မင်း',
        '၁၅.၀၆.၁၉၈၅',
        'ကျား',
        'ဦးဘ',
        'ဒေါ်မြ',
        'ဦးစီး',
        'တောင်သူ',
        '၁၃/နမတ(နိုင်)၀၅၀၉၈၃',
        '',
        'တအာင်း',
        'တအာင်း',
        'ဗုဒ္ဓ',
        '၁၂',
        'ကောင်းတပ် ရွာ, ကောင်းတပ် အုပ်စု',
        'နမ္မတူ မြို့နယ်',
        'မန်တုံ ခရိုင်',
        '၁၀.၁၀.၂၀၂၅',
      ],
      [
        'ကောင်းတပ်-၃',
        'ဦးအောင်မင်း',
        '၁၅.၀၆.၁၉၈၅',
        'ကျား',
        'ဦးဘ',
        'ဒေါ်မြ',
        'ဦးစီး',
        'တောင်သူ',
        '၁၃/နမတ(နိုင်)၀၅၀၉၈၃',
        '',
        'တအာင်း',
        'တအာင်း',
        'ဗုဒ္ဓ',
        '၁၂',
        'ကောင်းတပ် ရွာ, ကောင်းတပ် အုပ်စု',
        'နမ္မတူ မြို့နယ်',
        'မန်တုံ ခရိုင်',
        '၁၀.၁၀.၂၀၂၅',
      ],
    ],
    { sheetNames: ['Sheet1'], hiddenSheets: ['Hidden1'], merges: ['A2:B2'] }
  );

  const errWb = createErrorReportWorkbook(errCheck, 'broken.xlsx');
  assert.ok(errWb);
  const errBuf = await errWb.xlsx.writeBuffer();
  const reloadedErr = new ExcelJS.Workbook();
  await reloadedErr.xlsx.load(errBuf);
  assert.ok(reloadedErr.worksheets.some((w) => w.name === 'အနှစ်ချုပ်'));
  assert.ok(reloadedErr.worksheets.some((w) => w.name === 'အမှားများ'));
  assert.ok(reloadedErr.worksheets.some((w) => w.name === 'Duplicate Previous ID'));
  assert.ok(reloadedErr.worksheets.some((w) => w.name === 'Duplicate Person'));

  const tplWb = createSampleTemplateWorkbook();
  const tplBuf = await tplWb.xlsx.writeBuffer();
  const reloadedTpl = new ExcelJS.Workbook();
  await reloadedTpl.xlsx.load(tplBuf);
  assert.equal(reloadedTpl.worksheets[0].name, 'Household_Data');
  assert.equal(reloadedTpl.worksheets[0].views[0]?.state, 'frozen');
});

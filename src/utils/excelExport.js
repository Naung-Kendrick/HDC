import ExcelJSPkg from 'exceljs';
import Papa from 'papaparse';
import { STANDARD_CSV_HEADERS } from '../data/tpsDictionaries.js';

const ExcelJS = ExcelJSPkg?.Workbook ? ExcelJSPkg : ExcelJSPkg?.default || ExcelJSPkg;
import {
  cleanText,
  KEY_TO_CANONICAL_HEADER,
  normalizeCommaList,
  resolveHeaderKey,
} from './myanmarTextUtils.js';
import {
  formatDateCellToMyanmar,
  isExcelFormulaError,
  normalizeDateOfBirth,
  normalizeHouseholdNo,
  normalizeOccupation,
  normalizePreviousIdForExport,
  normalizeTaangLandId,
} from './fieldValidators.js';

// ============ EXCEL IMPORT (ExcelJS) ============

const flattenRichText = (richText) =>
  Array.isArray(richText) ? richText.map((part) => part?.text ?? '').join('') : '';

const extractCellValue = (rawVal, rowNumber, colIndex, cellAddress, formulaErrors) => {
  if (rawVal === null || rawVal === undefined) return '';

  if (rawVal instanceof Date) {
    return formatDateCellToMyanmar(rawVal);
  }

  if (typeof rawVal === 'object') {
    // Direct formula/cell error object: { error: '#REF!' }
    if ('error' in rawVal && rawVal.error) {
      const errToken = String(rawVal.error).trim();
      formulaErrors.push({ rowNumber, colIndex, cellAddress, error: errToken });
      return errToken;
    }

    // Formula cell: { formula, result } or { sharedFormula, result }
    if ('formula' in rawVal || 'sharedFormula' in rawVal) {
      const res = rawVal.result;
      if (res === null || res === undefined) return '';
      if (res instanceof Date) return formatDateCellToMyanmar(res);
      if (typeof res === 'object') {
        if ('error' in res && res.error) {
          const errToken = String(res.error).trim();
          formulaErrors.push({ rowNumber, colIndex, cellAddress, error: errToken });
          return errToken;
        }
        if (Array.isArray(res.richText)) {
          return flattenRichText(res.richText);
        }
      }
      if (typeof res === 'string' && isExcelFormulaError(res)) {
        const errToken = cleanText(res);
        formulaErrors.push({ rowNumber, colIndex, cellAddress, error: errToken });
        return errToken;
      }
      return res;
    }

    // Rich text cell: { richText: [{ text }, ...] }
    if (Array.isArray(rawVal.richText)) {
      return flattenRichText(rawVal.richText);
    }

    // Hyperlink cell: { text, hyperlink }
    if ('hyperlink' in rawVal && 'text' in rawVal) {
      if (rawVal.text && typeof rawVal.text === 'object' && Array.isArray(rawVal.text.richText)) {
        return flattenRichText(rawVal.text.richText);
      }
      return rawVal.text !== null && rawVal.text !== undefined ? String(rawVal.text) : '';
    }
  }

  if (typeof rawVal === 'string' && isExcelFormulaError(rawVal)) {
    const errToken = cleanText(rawVal);
    formulaErrors.push({ rowNumber, colIndex, cellAddress, error: errToken });
    return errToken;
  }

  return rawVal;
};

export const parseExcelArrayBuffer = async (arrayBuffer) => {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(arrayBuffer);
  } catch (err) {
    throw new Error(
      `Excel ဖိုင် (.xlsx) ကို ဖတ်ရှု၍ မရပါ — ဖိုင်ပျက်စီးနေခြင်း သို့မဟုတ် Password ခံထားခြင်း ဖြစ်နိုင်ပါသည် (${err?.message || 'Unable to parse .xlsx file'})`
    );
  }

  const sheetNames = workbook.worksheets.map((ws) => ws.name);
  const hiddenSheets = workbook.worksheets
    .filter((ws) => ws.state === 'hidden' || ws.state === 'veryHidden')
    .map((ws) => ws.name);

  if (workbook.worksheets.length === 0) {
    return { jsonData: [], sheetNames: [], hiddenSheets: [], merges: [], formulaErrors: [] };
  }

  const firstSheet = workbook.worksheets[0];
  const merges = Array.isArray(firstSheet.model?.merges) ? [...firstSheet.model.merges] : [];
  const formulaErrors = [];

  const rowCount = firstSheet.rowCount || 0;
  let colCount = firstSheet.columnCount || 0;
  if (rowCount >= 1) {
    const headerRow = firstSheet.getRow(1);
    colCount = Math.max(colCount, headerRow.cellCount || 0, headerRow.actualCellCount || 0);
  }

  const jsonData = [];
  for (let r = 1; r <= rowCount; r++) {
    const row = firstSheet.getRow(r);
    const effectiveCols = Math.max(colCount, row.cellCount || 0);
    const outRow = [];
    for (let c = 1; c <= effectiveCols; c++) {
      const cell = row.getCell(c);
      const val = extractCellValue(cell.value, r, c - 1, cell.address, formulaErrors);
      outRow.push(val);
    }
    jsonData.push(outRow);
  }

  return { jsonData, sheetNames, hiddenSheets, merges, formulaErrors };
};

export const excelToJson = async (file) => {
  if (!file) {
    throw new Error('ဖိုင် မတွေ့ရှိပါ (No file provided)');
  }
  let arrayBuffer;
  if (typeof file.arrayBuffer === 'function') {
    arrayBuffer = await file.arrayBuffer();
  } else if (file instanceof ArrayBuffer || ArrayBuffer.isView(file)) {
    arrayBuffer = file;
  } else {
    arrayBuffer = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () =>
        reject(new Error('Failed to read file. Please verify the file is not corrupted.'));
      reader.readAsArrayBuffer(file);
    });
  }
  return parseExcelArrayBuffer(arrayBuffer);
};

// ============ EXPORT HELPERS ============

const triggerExcelDownload = async (workbook, filename) => {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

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

export const sanitizeExportCell = (val) => {
  if (val === null || val === undefined) return '';
  const raw = val instanceof Date ? formatDateCellToMyanmar(val) : String(val);
  const cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned === '' || cleaned === '-') return cleaned;
  if (/^[=+@\t\r\-]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
};

const BORDER_THIN = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

const BORDER_HEADER = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'medium', color: { argb: 'FF1E40AF' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

const normalizeVerifiedCellValue = (key, rawVal) => {
  if (rawVal === null || rawVal === undefined) return '';
  if (rawVal instanceof Date) {
    return formatDateCellToMyanmar(rawVal);
  }
  const str = cleanText(rawVal);
  if (str === '') return '';

  switch (key) {
    case 'household_no':
      return normalizeHouseholdNo(str);
    case 'date_of_birth':
    case 'submission_date':
      return str === '-' ? '-' : normalizeDateOfBirth(str);
    case 'previous_id_no':
      return normalizePreviousIdForExport(str);
    case 'taang_land_id_no': {
      const lower = str.toLowerCase();
      if (str === '-' || str === '—' || lower === 'n/a' || lower === 'na' || str === 'မရှိ') {
        return str;
      }
      return normalizeTaangLandId(str);
    }
    case 'occupation':
      return normalizeOccupation(str);
    case 'ward_village_group':
      return normalizeCommaList(str).replace(
        /ရပ်ကွက်\s*\(\s*([၀-၉]+(?:\s*[-/]\s*[\u1000-\u1021၀-၉]+)?)\s*\)/g,
        (_, inner) => `ရပ်ကွက်(${inner.replace(/\s+/g, '')})`
      );
    default:
      return str;
  }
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

  const hnColIdx = colKeys.indexOf('household_no');
  const relColIdx = colKeys.indexOf('household_relationship');
  const wardColIdx = colKeys.indexOf('ward_village_group');
  const townshipColIdx = colKeys.indexOf('township');
  const districtColIdx = colKeys.indexOf('district');

  // Carry-forward + Full Normalization across all populated rows
  let carryHn = '';
  let carryWard = '';
  let carryTownship = '';
  let carryDistrict = '';

  const dataRows = [];
  for (const row of rawData.slice(1)) {
    const normalizedCells = Array.from({ length: colCount }, (_, c) =>
      normalizeVerifiedCellValue(colKeys[c], row?.[c])
    );
    const hasAnyValue = normalizedCells.some((v) => v !== '');
    if (!hasAnyValue) continue;

    const rawRel = relColIdx !== -1 ? cleanText(normalizedCells[relColIdx]) : '';

    if (hnColIdx !== -1) {
      if (normalizedCells[hnColIdx] !== '') {
        carryHn = normalizedCells[hnColIdx];
      } else if (rawRel !== 'ဦးစီး' && carryHn !== '') {
        normalizedCells[hnColIdx] = carryHn;
      }
    }
    if (wardColIdx !== -1) {
      if (normalizedCells[wardColIdx] !== '') {
        carryWard = normalizedCells[wardColIdx];
      } else if (carryWard !== '') {
        normalizedCells[wardColIdx] = carryWard;
      }
    }
    if (townshipColIdx !== -1) {
      if (normalizedCells[townshipColIdx] !== '') {
        carryTownship = normalizedCells[townshipColIdx];
      } else if (carryTownship !== '') {
        normalizedCells[townshipColIdx] = carryTownship;
      }
    }
    if (districtColIdx !== -1) {
      if (normalizedCells[districtColIdx] !== '') {
        carryDistrict = normalizedCells[districtColIdx];
      } else if (carryDistrict !== '') {
        normalizedCells[districtColIdx] = carryDistrict;
      }
    }

    dataRows.push(normalizedCells.map((val) => sanitizeExportCell(val)));
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'HDC - Taang Household Database Checker';
  wb.created = new Date();

  const sheetTitle =
    (checkResults?.sheetNames?.[0] &&
      String(checkResults.sheetNames[0]).replace(/[\\/*?:[\]]/g, '').trim().slice(0, 31)) ||
    'Verified Data';

  const ws = wb.addWorksheet(sheetTitle, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const colWidths = canonicalHeaders.map((h, cIdx) => {
    let maxLen = estimateDisplayLength(h);
    for (const row of dataRows) {
      maxLen = Math.max(maxLen, estimateDisplayLength(row[cIdx]));
    }
    return Math.min(Math.max(maxLen + 4, 12), 38);
  });

  ws.columns = canonicalHeaders.map((header, idx) => ({
    header,
    key: `col_${idx}`,
    width: colWidths[idx],
  }));

  // Style Header Row (Row 1)
  const headerRow = ws.getRow(1);
  headerRow.height = 32;
  for (let c = 1; c <= colCount; c++) {
    const cell = headerRow.getCell(c);
    cell.value = canonicalHeaders[c - 1];
    cell.numFmt = '@';
    cell.font = { name: 'Pyidaungsu', size: 11, bold: true, color: { argb: 'FF111827' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    cell.alignment = { horizontal: 'center', vertical: 'center', wrapText: true };
    cell.border = BORDER_HEADER;
  }

  // Write & Style Data Rows
  let currentBandHn = '';
  let useAltBand = false;

  dataRows.forEach((rowArr, idx) => {
    const excelRow = ws.addRow(rowArr);

    if (hnColIdx !== -1) {
      const cellHn = rowArr[hnColIdx];
      if (cellHn && cellHn !== currentBandHn) {
        if (currentBandHn !== '') useAltBand = !useAltBand;
        currentBandHn = cellHn;
      }
    } else {
      useAltBand = idx % 2 === 1;
    }

    const fillArgb = useAltBand ? 'FFF8FAFC' : 'FFFFFFFF';
    let maxLines = 1;

    for (let c = 0; c < colCount; c++) {
      const cell = excelRow.getCell(c + 1);
      const cellVal = rowArr[c] || '';
      const key = colKeys[c];
      const horiz = CENTER_ALIGNED_KEYS.has(key) ? 'center' : 'left';
      const colW = colWidths[c];
      const estLen = estimateDisplayLength(cellVal);
      if (estLen > colW - 2) {
        maxLines = Math.max(maxLines, Math.ceil(estLen / Math.max(colW - 2, 8)));
      }

      cell.value = cellVal;
      cell.numFmt = '@';
      cell.font = { name: 'Pyidaungsu', size: 11, color: { argb: 'FF111827' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };
      cell.alignment = { horizontal: horiz, vertical: 'center', wrapText: true };
      cell.border = BORDER_THIN;
    }

    excelRow.height = Math.max(24, Math.min(maxLines * 18 + 6, 72));
  });

  return wb;
};

export const downloadVerifiedFile = async (rawData, checkResults, originalFileName) => {
  if (
    !rawData ||
    !checkResults?.isValid ||
    checkResults.errors.length > 0 ||
    checkResults.hasMergedCells ||
    checkResults.hasMultipleSheets ||
    checkResults.hasHiddenSheets ||
    (checkResults.headerAnalysis?.missingStandardHeaders?.length || 0) > 0 ||
    (checkResults.headerAnalysis?.duplicateHeaders?.length || 0) > 0
  ) {
    return;
  }

  const wb = createVerifiedWorkbook(rawData, checkResults);
  if (!wb) return;
  const downloadName = buildVerifiedFileName(checkResults, originalFileName);
  await triggerExcelDownload(wb, downloadName);
};

export const exportCorrectedCSV = (validRows, fileName) => {
  if (!validRows || validRows.length === 0) return;

  const csvRows = validRows.map((row) =>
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

const addStyledReportSheet = (wb, name, rows, colWidths, headerRowIdx = 1) => {
  const ws = wb.addWorksheet(name, {
    views: headerRowIdx ? [{ state: 'frozen', ySplit: headerRowIdx }] : [],
  });
  ws.columns = colWidths.map((w) => ({ width: w }));

  rows.forEach((rowArr, idx) => {
    const r = ws.addRow(rowArr);
    const isHeader = headerRowIdx && idx + 1 === headerRowIdx;
    const isTitle = idx === 0 && headerRowIdx > 1;

    r.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = {
        name: 'Pyidaungsu',
        size: isTitle ? 12 : 11,
        bold: isHeader || isTitle,
        color: { argb: isHeader ? 'FF111827' : 'FF111827' },
      };
      cell.alignment = { vertical: 'center', wrapText: true };
      if (isHeader) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
        cell.border = BORDER_HEADER;
      } else if (!isTitle) {
        cell.border = BORDER_THIN;
      }
    });
    if (isHeader) r.height = 28;
    else if (isTitle) r.height = 26;
  });

  return ws;
};

export const createErrorReportWorkbook = (checkResults, fileName) => {
  const hasMultipleSheets = Boolean(checkResults?.sheetNames && checkResults.sheetNames.length > 1);
  const hasHiddenSheets = Boolean(
    checkResults?.hasHiddenSheets || (checkResults?.hiddenSheets && checkResults.hiddenSheets.length > 0)
  );
  const hasMergedCells = Boolean(
    checkResults?.hasMergedCells && checkResults.mergedCellRanges?.length > 0
  );
  const missingHeaders = checkResults?.headerAnalysis?.missingStandardHeaders || [];
  const duplicateHeaders = checkResults?.headerAnalysis?.duplicateHeaders || [];

  if (
    !checkResults ||
    (checkResults.errors.length === 0 &&
      !hasMultipleSheets &&
      !hasHiddenSheets &&
      !hasMergedCells &&
      missingHeaders.length === 0 &&
      duplicateHeaders.length === 0)
  ) {
    return null;
  }

  const sanitizeRow = (row) => row.map((v) => (typeof v === 'number' ? v : sanitizeExportCell(v)));
  const wb = new ExcelJS.Workbook();
  wb.creator = 'HDC - Taang Household Database Checker';
  wb.created = new Date();

  const summaryData = [
    ['HDC - အိမ်ထောင်စုဒေတာစစ်ဆေးခြင်း - အမှားအယွင်းအစီရင်ခံစာ', ''],
    ['ထုတ်ပြန်သည့်ရက်:', new Date().toLocaleString()],
    ['မူရင်းဖိုင်:', fileName || ''],
    ['', ''],
    ['အနှစ်ချုပ်', ''],
    ['စုစုပေါင်းလိုင်းများ:', checkResults.totalRows],
    ['အမှားများ:', checkResults.errors.length],
    ['မှန်ကန်သောလိုင်းများ:', checkResults.validRows.length],
    ...(checkResults.fileSummary
      ? [
          ['အထစ အရေအတွက် (Unique Households):', checkResults.fileSummary.uniqueHouseholds],
          ['ဦးစီး အရေအတွက် (Head Count):', checkResults.fileSummary.headCount],
          [
            "Ta'ang Land ID ထပ်နေမှု (Duplicate IDs):",
            `${checkResults.fileSummary.duplicateTaangLandIdCount ?? 0} ခု (${checkResults.fileSummary.duplicateTaangLandIdRowsCount ?? 0} ကြောင်း)`,
          ],
          [
            'ယခင်အမှတ်စဉ် ထပ်နေမှု (Duplicate Previous IDs):',
            `${checkResults.fileSummary.duplicatePreviousIdCount ?? 0} ခု (${checkResults.fileSummary.duplicatePreviousIdRowsCount ?? 0} ကြောင်း)`,
          ],
          [
            'လူပုဂ္ဂိုလ် ထပ်နေမှု (Duplicate Persons):',
            `${checkResults.fileSummary.duplicatePersonCount ?? 0} ခု (${checkResults.fileSummary.duplicatePersonRowsCount ?? 0} ကြောင်း)`,
          ],
          [
            'ကျား / မ (Male / Female):',
            `${checkResults.fileSummary.maleCount} / ${checkResults.fileSummary.femaleCount}`,
          ],
          [
            'အဖေ/အမေ နှစ်ဦးလုံးဗလာ (Missing Both Parents):',
            checkResults.fileSummary.missingBothParentsCount ?? 0,
          ],
          ['အလုပ်အကိုင်ဗလာ (Blank Occupation):', checkResults.fileSummary.blankOccupationCount ?? 0],
          ...(checkResults.fileSummary.formulaErrorCount > 0
            ? [['Excel ဖော်မြူလာ အမှား (Formula Errors):', checkResults.fileSummary.formulaErrorCount]]
            : []),
          ...(checkResults.fileSummary.missingSequenceNumbers?.length > 0
            ? [
                [
                  'ကျော်သွားသော အထစ နံပါတ်များ:',
                  checkResults.fileSummary.missingSequenceNumbers.join(', '),
                ],
              ]
            : []),
        ]
      : []),
    ...(hasMultipleSheets
      ? [
          [
            'Sheet အရေအတွက် အမှား:',
            `Sheet ${checkResults.sheetNames.length} ခု ပါဝင်နေပါသည် (${checkResults.sheetNames.join(', ')}) — Sheet (၁) ခုတည်းသာ ရှိရပါမည်`,
          ],
        ]
      : []),
    ...(hasHiddenSheets
      ? [
          [
            'Hidden Sheet အမှား:',
            `ဖျောက်ထားသော Sheet များ (${(checkResults.hiddenSheets || []).join(', ')}) ပါဝင်နေပါသည် — Hidden Sheet များကို ဖျက်ပြီး ပြန်တင်ပါ`,
          ],
        ]
      : []),
    ...(hasMergedCells
      ? [
          [
            'Merge Cells အမှား:',
            `ပေါင်းစပ်ထားသော Cell များ (${checkResults.mergedCellRanges.join(', ')}) တွေ့ရှိပါသည် — Merge Cells မပြုလုပ်ရပါ`,
          ],
        ]
      : []),
    ...(missingHeaders.length > 0
      ? [['မပြည့်စုံသော Header များ:', missingHeaders.join(', ')]]
      : []),
    ...(duplicateHeaders.length > 0
      ? [
          [
            'ထပ်နေသော Header များ:',
            duplicateHeaders.map((d) => `${d.key}: ${d.headers.join(' / ')}`).join('; '),
          ],
        ]
      : []),
  ].map(sanitizeRow);

  addStyledReportSheet(wb, 'အနှစ်ချုပ်', summaryData, [38, 56], 0);

  if (checkResults.errors.length > 0) {
    const errorData = [
      ['အမှားများ (မဖြစ်မနေပြင်ရမည်)', '', '', ''],
      ['လိုင်းနံပါတ်', 'အမည်', 'မဖြည့်ထားသောအချက်များ', 'စစ်ဆေးတွေ့ရှိသော ပြဿနာများ'],
      ...checkResults.errors.map((err) => [
        err.rowNumber === 0 || err.rowNumber === '0' || err.rowNumber === 'File' || !err.rowNumber
          ? 'File'
          : err.rowNumber,
        err.rowNumber === 0 || err.rowNumber === '0' || err.rowNumber === 'File' || !err.rowNumber
          ? 'ဖိုင်တစ်ခုလုံး (File-level)'
          : err.data?.name || '(မဖြည့်ထား)',
        err.missingFields?.join(', ') || '',
        err.spellingIssues?.map((s) => `${s.field}: "${s.value}" (${s.issue})`).join('; ') || '',
      ]),
    ].map(sanitizeRow);
    addStyledReportSheet(wb, 'အမှားများ', errorData, [14, 28, 28, 65], 2);
  }

  const dupTlids =
    checkResults.duplicateTaangLandIds ||
    checkResults.fileSummary?.duplicateTaangLandIds ||
    [];
  if (dupTlids.length > 0) {
    const dupRowsData = [
      [
        "Ta'ang Land ID No.",
        'ထပ်နေသည့်အကြိမ် (Count)',
        'Excel လိုင်းနံပါတ်',
        'အိမ်ထောင်စုနံပါတ်',
        'အမည်',
        'မွေးသက္ကရာဇ်',
        'မူရင်းတန်ဖိုး (Raw Value)',
      ],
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
    addStyledReportSheet(
      wb,
      'Duplicate Taang Land ID',
      dupRowsData.map(sanitizeRow),
      [28, 18, 16, 24, 26, 16, 28],
      1
    );
  }

  const dupPrevIds =
    checkResults.duplicatePreviousIds ||
    checkResults.fileSummary?.duplicatePreviousIds ||
    [];
  if (dupPrevIds.length > 0) {
    const dupPrevData = [
      [
        'Previous ID No.',
        'ထပ်နေသည့်အကြိမ် (Count)',
        'Excel လိုင်းနံပါတ်',
        'အိမ်ထောင်စုနံပါတ်',
        'အမည်',
        'မွေးသက္ကရာဇ်',
        'မူရင်းတန်ဖိုး (Raw Value)',
      ],
    ];
    for (const group of dupPrevIds) {
      for (const occ of group.occurrences) {
        dupPrevData.push([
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
    addStyledReportSheet(
      wb,
      'Duplicate Previous ID',
      dupPrevData.map(sanitizeRow),
      [28, 18, 16, 24, 26, 16, 28],
      1
    );
  }

  const dupPersons =
    checkResults.duplicatePersons ||
    checkResults.fileSummary?.duplicatePersons ||
    [];
  if (dupPersons.length > 0) {
    const dupPersonData = [
      [
        'အမည် (Name)',
        'မွေးသက္ကရာဇ် (DOB)',
        'တူညီသည့် မိဘအမည် (Matched Parent)',
        'စစ်ဆေးမှုအမျိုးအစား',
        'ထပ်နေသည့်အကြိမ် (Count)',
        'Excel လိုင်းနံပါတ်',
        'အိမ်ထောင်စုနံပါတ်',
        'အဖေရဲ့အမည်',
        'အမေရဲ့အမည်',
        'တော်စပ်ပုံ',
      ],
    ];
    for (const group of dupPersons) {
      for (const occ of group.occurrences) {
        dupPersonData.push([
          group.name,
          group.dob,
          group.parentName,
          group.matchType === 'mother' ? "Mother's Name Fallback" : "Father's Name Match",
          group.count,
          occ.rowNumber,
          occ.householdNo,
          occ.fathersName,
          occ.mothersName,
          occ.relationship,
        ]);
      }
    }
    addStyledReportSheet(
      wb,
      'Duplicate Person',
      dupPersonData.map(sanitizeRow),
      [24, 16, 24, 22, 16, 16, 22, 22, 22, 18],
      1
    );
  }

  return wb;
};

export const exportErrorReport = async (checkResults, fileName) => {
  const wb = createErrorReportWorkbook(checkResults, fileName);
  if (!wb) return;
  const baseName = (fileName || 'household_data').replace(/\.[^/.]+$/, '');
  await triggerExcelDownload(wb, `error_report_${baseName}.xlsx`);
};

export const createSampleTemplateWorkbook = () => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'HDC - Taang Household Database Checker';
  wb.created = new Date();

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

  const ws = wb.addWorksheet('Household_Data', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  ws.columns = STANDARD_CSV_HEADERS.map((h) => ({
    header: h,
    width: Math.max(h.length + 6, 18),
  }));

  const headerRow = ws.getRow(1);
  headerRow.height = 30;
  headerRow.eachCell((cell) => {
    cell.numFmt = '@';
    cell.font = { name: 'Pyidaungsu', size: 11, bold: true, color: { argb: 'FF111827' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    cell.alignment = { horizontal: 'center', vertical: 'center', wrapText: true };
    cell.border = BORDER_HEADER;
  });

  const dataRow = ws.addRow(sampleRow);
  dataRow.height = 24;
  dataRow.eachCell((cell) => {
    cell.numFmt = '@';
    cell.font = { name: 'Pyidaungsu', size: 11, color: { argb: 'FF111827' } };
    cell.alignment = { vertical: 'center', wrapText: true };
    cell.border = BORDER_THIN;
  });

  return wb;
};

export const downloadSampleTemplate = async () => {
  const wb = createSampleTemplateWorkbook();
  await triggerExcelDownload(wb, 'HDC_TPS_Standard_Template.xlsx');
};

// ============ NOTIFICATION SOUNDS ============

export const playNotificationSound = (isSuccess) => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (isSuccess) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const startTimes = [0, 0.08, 0.16, 0.24];
      const durations = [0.25, 0.25, 0.25, 0.38];

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + startTimes[i]);
        gainNode.gain.setValueAtTime(0, ctx.currentTime + startTimes[i]);
        gainNode.gain.linearRampToValueAtTime(0.32, ctx.currentTime + startTimes[i] + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(
          0.0001,
          ctx.currentTime + startTimes[i] + durations[i]
        );
        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        osc.start(ctx.currentTime + startTimes[i]);
        osc.stop(ctx.currentTime + startTimes[i] + durations[i]);
      });

      setTimeout(() => ctx.close().catch(() => {}), 900);
    } else {
      const notes = [329.63, 293.66, 261.63, 261.63, 220.0, 196.0];
      const startTimes = [0, 0.16, 0.32, 0.54, 0.72, 0.9];
      const durations = [0.15, 0.15, 0.2, 0.16, 0.16, 0.45];

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + startTimes[i]);
        gainNode.gain.setValueAtTime(0, ctx.currentTime + startTimes[i]);
        gainNode.gain.linearRampToValueAtTime(0.45, ctx.currentTime + startTimes[i] + 0.015);
        gainNode.gain.exponentialRampToValueAtTime(
          0.0001,
          ctx.currentTime + startTimes[i] + durations[i]
        );
        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        osc.start(ctx.currentTime + startTimes[i]);
        osc.stop(ctx.currentTime + startTimes[i] + durations[i]);
      });

      setTimeout(() => ctx.close().catch(() => {}), 1600);
    }
  } catch (err) {
    console.warn('Audio playback failed:', err);
  }
};

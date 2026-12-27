import React, { useState, useMemo, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  FileWarning,
  Info,
  Download,
  Upload,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import FileIntegritySummary from './results/FileIntegritySummary';
import DuplicateTaangLandIdPanel from './results/DuplicateTaangLandIdPanel';
import DuplicatePreviousIdPanel from './results/DuplicatePreviousIdPanel';
import DuplicatePersonPanel from './results/DuplicatePersonPanel';
import ErrorsTable, { getVisibleIssues, isFileLevelRow } from './results/ErrorsTable';
import ValidPreviewTable from './results/ValidPreviewTable';

const PAGE_SIZE_OPTIONS = [25, 50, 100];

const ValidationResults = ({
  fileName,
  checkResults,
  loading = false,
  verifiedFileName = null,
  onDownloadVerified = null,
  onDownloadErrorReport,
  onReupload,
  onReset,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const hasErrors = checkResults.errors.length > 0;
  const hasMultipleSheets = Boolean(
    checkResults.sheetNames && checkResults.sheetNames.length > 1
  );
  const hasHiddenSheets = Boolean(
    checkResults.hasHiddenSheets ||
      (checkResults.hiddenSheets && checkResults.hiddenSheets.length > 0)
  );
  const hasMergedCells = Boolean(checkResults.hasMergedCells);
  const hasMissingColumns = Boolean(
    checkResults.headerAnalysis &&
      checkResults.headerAnalysis.missingStandardHeaders.length > 0
  );
  const hasDuplicateHeaders = Boolean(
    checkResults.headerAnalysis &&
      checkResults.headerAnalysis.duplicateHeaders?.length > 0
  );
  const hasHardBlockers =
    !checkResults.isValid ||
    hasErrors ||
    hasMultipleSheets ||
    hasHiddenSheets ||
    hasMergedCells ||
    hasMissingColumns ||
    hasDuplicateHeaders;
  const isAllClean = !hasHardBlockers;

  const [activeTab, setActiveTab] = useState(hasErrors ? 'errors' : 'valid');
  const [searchTerm, setSearchTerm] = useState('');
  const [fieldFilter, setFieldFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    setActiveTab(checkResults.errors.length > 0 ? 'errors' : 'valid');
    setSearchTerm('');
    setFieldFilter('ALL');
    setCurrentPage(1);
  }, [checkResults]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchTerm, fieldFilter, pageSize]);

  const duplicateTaangLandIds = useMemo(
    () =>
      checkResults.duplicateTaangLandIds ||
      checkResults.fileSummary?.duplicateTaangLandIds ||
      [],
    [checkResults]
  );

  const duplicatePreviousIds = useMemo(
    () =>
      checkResults.duplicatePreviousIds ||
      checkResults.fileSummary?.duplicatePreviousIds ||
      [],
    [checkResults]
  );

  const duplicatePersons = useMemo(
    () =>
      checkResults.duplicatePersons ||
      checkResults.fileSummary?.duplicatePersons ||
      [],
    [checkResults]
  );

  const passRate = useMemo(() => {
    if (!checkResults.totalRows) return 0;
    if (
      checkResults.validRows.length === checkResults.totalRows &&
      checkResults.errors.length === 0
    ) {
      return 100;
    }
    const pct = (checkResults.validRows.length / checkResults.totalRows) * 100;
    return pct >= 99.5 ? 99.9 : Math.round(pct);
  }, [checkResults]);

  const issueBreakdown = useMemo(() => {
    const counts = new Map();
    checkResults.errors.forEach((err) => {
      const seenInRow = new Set();
      (err.missingFields || []).forEach((f) => {
        const key = `${f} (မဖြည့်ရသေး)`;
        if (!seenInRow.has(key)) {
          seenInRow.add(key);
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      });
      getVisibleIssues(err).forEach((s) => {
        const key = s.field;
        if (!seenInRow.has(key)) {
          seenInRow.add(key);
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      });
    });
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  }, [checkResults.errors]);

  const filteredErrors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return checkResults.errors.filter((err) => {
      const visibleIssues = getVisibleIssues(err);
      if (fieldFilter !== 'ALL') {
        const matchesMissing = (err.missingFields || []).some(
          (f) => `${f} (မဖြည့်ရသေး)` === fieldFilter
        );
        const matchesSpelling = visibleIssues.some((s) => s.field === fieldFilter);
        if (!matchesMissing && !matchesSpelling) return false;
      }
      if (!q) return true;
      const rowToken = isFileLevelRow(err.rowNumber) ? 'file' : String(err.rowNumber);
      if (rowToken.includes(q)) return true;
      if ((err.data.name || '').toLowerCase().includes(q)) return true;
      if ((err.data.household_no || '').toLowerCase().includes(q)) return true;
      if ((err.missingFields || []).some((f) => f.toLowerCase().includes(q))) return true;
      return visibleIssues.some(
        (s) =>
          s.field.toLowerCase().includes(q) ||
          String(s.value || '').toLowerCase().includes(q) ||
          s.issue.toLowerCase().includes(q)
      );
    });
  }, [checkResults.errors, searchTerm, fieldFilter]);

  const filteredValidRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return checkResults.validRows;
    return checkResults.validRows.filter(
      (row) =>
        String(row.rowNumber || '').includes(q) ||
        (row.household_no || '').toLowerCase().includes(q) ||
        (row.name || '').toLowerCase().includes(q) ||
        (row.previous_id_no || '').toLowerCase().includes(q) ||
        (row.taang_land_id_no || '').toLowerCase().includes(q) ||
        (row.ward_village_group || '').toLowerCase().includes(q) ||
        (row.township || '').toLowerCase().includes(q) ||
        (row.district || '').toLowerCase().includes(q)
    );
  }, [checkResults.validRows, searchTerm]);

  const currentList = activeTab === 'errors' ? filteredErrors : filteredValidRows;
  const totalPages = Math.max(1, Math.ceil(currentList.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = currentList.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const headerAnalysis = checkResults.headerAnalysis;

  const handleSelectFieldFilter = (label) => {
    setFieldFilter(label);
    setActiveTab('errors');
  };

  return (
    <div className="space-y-4">
      {/* Active File & Primary Actions Bar */}
      <div className="bg-white border border-[#E5E7EB] p-3.5 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center flex-shrink-0">
            <FileSpreadsheet size={18} className="text-[#111827]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#111827] text-[14px] truncate max-w-[260px] sm:max-w-[420px]">
                {fileName}
              </span>
              <span className="text-[11px] font-mono font-semibold text-[#1E40AF] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 tabular-nums">
                {checkResults.totalRows} rows
              </span>
              {headerAnalysis && (
                <span className="text-[11px] font-mono text-[#4B5563] bg-[#F3F4F6] border border-[#E5E7EB] px-2 py-0.5 tabular-nums">
                  {headerAnalysis.matchedCount}/{headerAnalysis.totalStandardCount} columns
                </span>
              )}
            </div>
            {hasMultipleSheets && (
              <p className="text-[12px] text-[#DC2626] font-medium mt-1 flex items-center gap-1.5">
                <AlertCircle size={13} className="flex-shrink-0" />
                <span className="my-myanmar">
                  အမှား — Excel ဖိုင်တွင် Sheet {checkResults.sheetNames.length} ခု ({checkResults.sheetNames.map((s) => `"${s}"`).join('၊ ')}) ပါဝင်နေပါသည် — Sheet (၁) ခုတည်းသာ ရှိရပါမည်။
                </span>
              </p>
            )}
            {hasHiddenSheets && (
              <p className="text-[12px] text-[#DC2626] font-medium mt-1 flex items-center gap-1.5">
                <AlertCircle size={13} className="flex-shrink-0" />
                <span className="my-myanmar">
                  အမှား — Excel ဖိုင်တွင် ဖျောက်ထားသော Hidden Sheet များ ({(checkResults.hiddenSheets || []).map((s) => `"${s}"`).join('၊ ')}) ပါဝင်နေပါသည် — ဖျက်ပေးပါ။
                </span>
              </p>
            )}
            {hasMergedCells && checkResults.mergedCellRanges?.length > 0 && (
              <p className="text-[12px] text-[#DC2626] font-medium mt-1 flex items-center gap-1.5">
                <AlertCircle size={13} className="flex-shrink-0" />
                <span className="my-myanmar">
                  အမှား — Excel တွင် Merge Cells ({checkResults.mergedCellRanges.join('၊ ')}) တွေ့ရှိပါသည် — Merge Cells မပြုလုပ်ရပါ။
                </span>
              </p>
            )}
            {hasDuplicateHeaders && (
              <p className="text-[12px] text-[#DC2626] font-medium mt-1 flex items-center gap-1.5">
                <AlertCircle size={13} className="flex-shrink-0" />
                <span className="my-myanmar">
                  အမှား — Excel Header ကော်လံ ထပ်နေပါသည် ({headerAnalysis.duplicateHeaders.map((d) => d.headers.join(' / ')).join('၊ ')})။
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {isAllClean && onDownloadVerified && (
            <button
              type="button"
              onClick={onDownloadVerified}
              title="Download Verified Excel"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white border border-[#15803D] text-[13px] font-semibold transition-colors active:scale-[0.98] w-full sm:w-auto"
            >
              <Download size={15} />
              <span>စစ်ဆေးပြီးဖိုင် ဒေါင်းလုဒ်လုပ်ရန် (Download Verified)</span>
            </button>
          )}

          {hasHardBlockers && (
            <button
              type="button"
              onClick={onDownloadErrorReport}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#1E40AF] hover:bg-[#1E3A8A] text-white border border-[#1E40AF] text-[13px] font-semibold transition-colors active:scale-[0.98] w-full sm:w-auto"
            >
              <FileWarning size={15} />
              <span>အမှားအစီရင်ခံစာ (.xlsx) ဒေါင်းလုဒ်</span>
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={onReupload}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-[#F3F4F6] text-[#111827] border border-[#D1D5DB] text-[13px] font-medium transition-colors active:scale-[0.98] disabled:opacity-50"
          >
            <Upload size={14} className="text-[#1E40AF]" />
            <span>ဖိုင်အသစ်ပြန်စစ်ရန် (Re-upload)</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            title="Clear results and return to start"
            aria-label="Clear results and return to start"
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-white hover:bg-[#F3F4F6] text-[#4B5563] hover:text-[#111827] border border-[#D1D5DB] text-[13px] font-medium transition-colors"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {/* Hidden Sheets Hard Error Banner */}
      {hasHiddenSheets && (
        <div
          role="alert"
          className="border border-[#FECACA] bg-[#FEF2F2] p-3 sm:p-4 flex items-start gap-3"
        >
          <AlertCircle size={18} className="text-[#DC2626] flex-shrink-0 mt-0.5" />
          <div className="text-[13px] text-[#7F1D1D]">
            <p className="font-semibold my-myanmar">
              Excel ဖိုင်တွင် ဖျောက်ထားသော Hidden Sheet ({(checkResults.hiddenSheets || []).map((s) => `"${s}"`).join('၊ ')}) တွေ့ရှိပါသည် — Verified Export ပိတ်ထားပါသည်
            </p>
            <p className="text-[12px] text-[#991B1B] mt-1">
              Hidden worksheet(s) detected:{' '}
              <span className="font-mono font-medium">
                {(checkResults.hiddenSheets || []).join(', ')}
              </span>
              . Unhide and delete any extra sheets so only 1 visible sheet remains, then re-upload.
            </p>
          </div>
        </div>
      )}

      {/* Merged Cells Hard Error Banner */}
      {hasMergedCells && (
        <div
          role="alert"
          className="border border-[#FECACA] bg-[#FEF2F2] p-3 sm:p-4 flex items-start gap-3"
        >
          <AlertCircle size={18} className="text-[#DC2626] flex-shrink-0 mt-0.5" />
          <div className="text-[13px] text-[#7F1D1D]">
            <p className="font-semibold my-myanmar">
              Excel ဖိုင်တွင် Merge Cells ({checkResults.mergedCellRanges?.join('၊ ')}) တွေ့ရှိပါသည် — Verified Export ပိတ်ထားပါသည်
            </p>
            <p className="text-[12px] text-[#991B1B] mt-1">
              Merged cell ranges detected:{' '}
              <span className="font-mono font-medium">
                {checkResults.mergedCellRanges?.join(', ')}
              </span>
              . Please unmerge all cells in Excel and re-upload.
            </p>
          </div>
        </div>
      )}

      {/* Missing Standard Column Hard Error Banner */}
      {hasMissingColumns && (
        <div
          role="alert"
          className="border border-[#FECACA] bg-[#FEF2F2] p-3 sm:p-4 flex items-start gap-3"
        >
          <AlertCircle size={18} className="text-[#DC2626] flex-shrink-0 mt-0.5" />
          <div className="text-[13px] text-[#7F1D1D]">
            <p className="font-semibold my-myanmar">
              Excel ပထမတန်း (Header Row) တွင် လိုအပ်သော ကော်လံခေါင်းစဉ်အချို့ မကိုက်ညီပါ — Verified Export ပိတ်ထားပါသည်
            </p>
            <p className="text-[12px] text-[#991B1B] mt-1">
              Missing required headers:{' '}
              <span className="font-mono font-medium">
                {headerAnalysis.missingStandardHeaders.join(', ')}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Duplicate Header Hard Error Banner */}
      {hasDuplicateHeaders && (
        <div
          role="alert"
          className="border border-[#FECACA] bg-[#FEF2F2] p-3 sm:p-4 flex items-start gap-3"
        >
          <AlertCircle size={18} className="text-[#DC2626] flex-shrink-0 mt-0.5" />
          <div className="text-[13px] text-[#7F1D1D]">
            <p className="font-semibold my-myanmar">
              Excel ပထမတန်း (Header Row) တွင် တူညီသော ကော်လံခေါင်းစဉ်များ ထပ်နေပါသည် — Verified Export ပိတ်ထားပါသည်
            </p>
            <p className="text-[12px] text-[#991B1B] mt-1">
              Duplicate mapped headers detected:{' '}
              <span className="font-mono font-medium">
                {headerAnalysis.duplicateHeaders
                  .map((d) => `${d.key} (${d.headers.join(' / ')})`)
                  .join('; ')}
              </span>
              . Remove the duplicate column(s) in Excel and re-upload.
            </p>
          </div>
        </div>
      )}

      {/* Verdict Banner (Pass or Fail — Strict Zero-Warning Mode) */}
      {isAllClean ? (
        <motion.div
          role="status"
          aria-live="polite"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="relative overflow-hidden border border-[#16A34A] bg-[#F0FDF4]"
        >
          {!shouldReduceMotion && (
            <motion.div
              initial={{ x: '-100%', opacity: 0.7 }}
              animate={{ x: '120%', opacity: 0 }}
              transition={{ duration: 0.75, ease: 'easeInOut', delay: 0.1 }}
              className="pointer-events-none absolute top-0 left-0 w-1/3 h-full"
              style={{
                background:
                  'linear-gradient(90deg, transparent, rgba(74,222,128,0.22), transparent)',
              }}
            />
          )}
          <div className="flex">
            <div className="w-1.5 flex-shrink-0 bg-[#16A34A]" />
            <div className="p-4 flex items-start gap-3">
              <CheckCircle2 size={22} className="text-[#16A34A] flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-[15px] font-semibold text-[#14532D] my-myanmar">
                  စစ်ဆေးမှု အောင်မြင်ပါသည် — ဒေတာများအားလုံး မှန်ကန်ပါသည် (All Checks Passed)
                </h3>
                <p className="text-[13px] text-[#166534] mt-0.5 my-myanmar">
                  ဖိုင်အတွင်းရှိ ဒေတာများအားလုံး စံနှုန်းများနှင့် ကိုက်ညီပါသည်။ TPS Database ထဲသို့ ထည့်သွင်းရန် အသင့်ဖြစ်ပါပြီ။ (File passed verification and is ready for database upload.)
                </p>
                {verifiedFileName && (
                  <p className="text-[12px] text-[#14532D] mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">Verified File Name:</span>
                    <code className="px-2 py-0.5 bg-white border border-[#BBF7D0] font-mono text-[12px] text-[#14532D] break-all leading-relaxed">
                      {verifiedFileName}
                    </code>
                  </p>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      ) : (
        <div
          role="status"
          aria-live="polite"
          className="border border-[#FECACA] bg-[#FEF2F2] flex"
        >
          <div className="w-1.5 flex-shrink-0 bg-[#DC2626]" />
          <div className="p-4 flex items-start gap-3">
            <AlertCircle size={22} className="text-[#DC2626] flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-[15px] font-semibold text-[#7F1D1D] my-myanmar">
                {hasHiddenSheets
                  ? `စစ်ဆေးမှု မအောင်မြင်ပါ — Excel ဖိုင်တွင် Hidden Sheet (${(checkResults.hiddenSheets || []).map((s) => `"${s}"`).join('၊ ')}) ပါဝင်နေပါသည် (Validation Failed: Hidden Sheets Not Allowed)`
                  : hasMultipleSheets && hasErrors
                    ? `စစ်ဆေးမှု မအောင်မြင်ပါ — Excel ဖိုင်တွင် Sheet ${checkResults.sheetNames.length} ခု ပါဝင်နေပြီး ပြင်ဆင်ရန် အမှား ${checkResults.errors.length} ကြောင်း တွေ့ရှိပါသည် (Validation Failed)`
                    : hasMultipleSheets
                      ? `စစ်ဆေးမှု မအောင်မြင်ပါ — Excel ဖိုင်တွင် Sheet ${checkResults.sheetNames.length} ခု ပါဝင်နေပါသည် (Validation Failed: Multiple Sheets Not Allowed)`
                      : hasMergedCells
                        ? `စစ်ဆေးမှု မအောင်မြင်ပါ — Excel တွင် Merge Cells (${checkResults.mergedCellRanges.join('၊ ')}) တွေ့ရှိပါသည် (Validation Failed: Merged Cells Not Allowed)`
                        : hasMissingColumns && !hasErrors
                          ? `စစ်ဆေးမှု မအောင်မြင်ပါ — လိုအပ်သော ကော်လံခေါင်းစဉ်များ (${headerAnalysis.missingStandardHeaders.join(', ')}) မပြည့်စုံပါ (Validation Failed: Missing Required Headers)`
                          : hasDuplicateHeaders && !hasErrors
                            ? `စစ်ဆေးမှု မအောင်မြင်ပါ — ကော်လံခေါင်းစဉ်များ ထပ်နေပါသည် (Validation Failed: Duplicate Headers Not Allowed)`
                            : `စစ်ဆေးမှု မအောင်မြင်ပါ — ပြင်ဆင်ရန် အမှား ${checkResults.errors.length} ကြောင်း တွေ့ရှိပါသည် (Validation Failed)`}
              </h3>
              <p className="text-[13px] text-[#991B1B] mt-0.5 my-myanmar">
                {hasHiddenSheets
                  ? 'Excel ဖိုင်ထဲတွင် ဖျောက်ထားသော Sheet များ မပါဝင်ရပါ — Hidden Sheet များကို Unhide လုပ်ပြီး ဖျက်၍ Sheet (၁) ခုတည်းထားကာ "Re-upload" ဖြင့် ပြန်လည်စစ်ဆေးပါ။'
                  : hasMultipleSheets
                    ? `Excel ဖိုင်တွင် Sheet (၁) ခုတည်းသာ ပါဝင်ရပါမည် (လက်ရှိ Sheet များ: ${checkResults.sheetNames.map((s) => `"${s}"`).join('၊ ')})။ ပိုနေသော Sheet များကို ဖျက်၍ Sheet (၁) ခုတည်းထားပြီး "Re-upload" ဖြင့် ပြန်လည်စစ်ဆေးပါ။ (Excel file must contain only 1 sheet. Please delete extra sheets and re-upload.)`
                    : hasMergedCells
                      ? `Excel ဖိုင်တွင် Cell များ ပေါင်းစပ်ခြင်း (Merge Cells) မပြုလုပ်ရပါ (${checkResults.mergedCellRanges.join('၊ ')})။ Unmerge လုပ်ပြီး "Re-upload" ဖြင့် ပြန်လည်စစ်ဆေးပါ။ (Do not merge cells in Excel; unmerge and re-upload.)`
                      : 'အောက်ပါဇယားတွင် အမှားများကို စစ်ဆေးပါ သို့မဟုတ် Error Report (.xlsx) ဒေါင်းလုဒ်လုပ်၍ Excel တွင် ပြင်ဆင်ပြီး “Re-upload” ဖြင့် တစ်ချက်တည်း ပြန်စစ်ပါ။'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Non-Blocking Elderly Review Notice (Ages 111–130) */}
      {(checkResults.fileSummary?.elderlyReviewList?.length || 0) > 0 && (
        <div
          role="note"
          className="border border-[#FDE68A] bg-[#FFFBEB] flex"
        >
          <div className="w-1.5 flex-shrink-0 bg-[#D97706]" />
          <div className="p-3.5 flex items-start gap-3">
            <Info size={18} className="text-[#B45309] flex-shrink-0 mt-0.5" />
            <div className="text-[13px] text-[#78350F] min-w-0">
              <p className="font-semibold my-myanmar">
                အသက် ၁၁၁–၁၃၀ နှစ်ကြား အသက်ကြီးသူ ({checkResults.fileSummary.elderlyReviewList.length} ဦး) တွေ့ရှိပါသည် — အမှားအဖြစ် မသတ်မှတ်ပါ (Non-Blocking Review Notice)
              </p>
              <p className="text-[12px] text-[#92400E] mt-0.5 my-myanmar">
                ဤလိုင်းများကြောင့် စစ်ဆေးမှု မကျရှုံးပါ။ မွေးသက္ကရာဇ် မှားရိုက်မိခြင်း (ဥပမာ ၁၉၁၃ ↔ ၂၀၁၃) မဟုတ်ကြောင်း အောက်ပါလိုင်းများကို တစ်ချက်ပြန်စစ်ပေးပါ —
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {checkResults.fileSummary.elderlyReviewList.map((item) => (
                  <span
                    key={`${item.rowNumber}-${item.dob}`}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-white border border-[#FCD34D] text-[12px] text-[#78350F] my-myanmar"
                  >
                    <span className="font-mono font-semibold text-[#B45309]">
                      #{item.rowNumber}
                    </span>
                    <span>{item.name}</span>
                    <span className="text-[#92400E]">
                      ({item.dob} / {item.age} နှစ်)
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4-Card KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E5E7EB] p-3.5">
          <p className="text-[12px] text-[#4B5563] my-myanmar">စုစုပေါင်းလိုင်း (Total Rows)</p>
          <p className="text-[22px] font-semibold text-[#111827] font-mono tabular-nums mt-1">
            {checkResults.totalRows}
          </p>
        </div>
        <div className="bg-white border border-[#E5E7EB] p-3.5">
          <p className="text-[12px] text-[#4B5563] my-myanmar">မှန်ကန်သောလိုင်း (Valid)</p>
          <p className="text-[22px] font-semibold text-[#15803D] font-mono tabular-nums mt-1">
            {checkResults.validRows.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E7EB] p-3.5">
          <p className="text-[12px] text-[#4B5563] my-myanmar">အမှားပါသောလိုင်း (Errors)</p>
          <p
            className={`text-[22px] font-semibold font-mono tabular-nums mt-1 ${
              checkResults.errors.length > 0 ? 'text-[#B91C1C]' : 'text-[#111827]'
            }`}
          >
            {checkResults.errors.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E7EB] p-3.5">
          <p className="text-[12px] text-[#4B5563] my-myanmar">အောင်မြင်မှုနှုန်း (Pass Rate)</p>
          <p
            className={`text-[22px] font-semibold font-mono tabular-nums mt-1 ${
              passRate === 100 ? 'text-[#15803D]' : 'text-[#111827]'
            }`}
          >
            {passRate}%
          </p>
        </div>
      </div>

      {/* File Integrity Summary Card */}
      <FileIntegritySummary
        fileSummary={checkResults.fileSummary}
        duplicateTaangLandIds={duplicateTaangLandIds}
        onSelectFieldFilter={handleSelectFieldFilter}
      />

      {/* Dedicated Duplicate Finders (Ta'ang Land ID, Previous ID, Person) */}
      <DuplicateTaangLandIdPanel duplicateTaangLandIds={duplicateTaangLandIds} />
      <DuplicatePreviousIdPanel duplicatePreviousIds={duplicatePreviousIds} />
      <DuplicatePersonPanel duplicatePersons={duplicatePersons} />

      {/* Clickable Issue Breakdown Filter Chips */}
      {issueBreakdown.length > 0 && (
        <div className="bg-white border border-[#E5E7EB] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-[12px] font-semibold text-[#111827] uppercase tracking-wider">
              အမှားအများဆုံး အကွက်များ (Filter by Field)
            </span>
            {fieldFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setFieldFilter('ALL')}
                className="text-[12px] font-medium text-[#1E40AF] hover:underline"
              >
                Show all issues
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectFieldFilter('ALL')}
              className={`px-2.5 py-1 text-[12px] font-medium border transition-colors ${
                fieldFilter === 'ALL'
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-[#FAFAFA] text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
              }`}
            >
              All ({checkResults.errors.length})
            </button>
            {issueBreakdown.map((item) => {
              const selected = fieldFilter === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleSelectFieldFilter(selected ? 'ALL' : item.label)}
                  className={`px-2.5 py-1 text-[12px] font-medium border transition-colors inline-flex items-center gap-1.5 ${
                    selected
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] hover:bg-[#FEE2E2]'
                  }`}
                >
                  <span className="my-myanmar">{item.label}</span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Results Inspector Card */}
      <div className="bg-white border border-[#E5E7EB]">
        {/* Tabs + Search Bar */}
        <div className="border-b border-[#E5E7EB] bg-[#FAFAFA] px-3 sm:px-4 pt-2 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div role="tablist" aria-label="Validation Results Sections" className="flex flex-wrap -mb-px gap-1">
            {hasErrors && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'errors'}
                onClick={() => setActiveTab('errors')}
                className={`px-3 py-2.5 text-[13px] border-b-2 transition-colors inline-flex items-center gap-2 ${
                  activeTab === 'errors'
                    ? 'border-[#DC2626] text-[#991B1B] bg-white font-semibold'
                    : 'border-transparent text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] font-medium'
                }`}
              >
                <AlertCircle size={15} className="text-[#DC2626]" />
                <span className="my-myanmar">အမှားများ (Errors)</span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 bg-[#FEE2E2] text-[#991B1B] tabular-nums">
                  {checkResults.errors.length}
                </span>
              </button>
            )}

            {checkResults.validRows.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'valid'}
                onClick={() => setActiveTab('valid')}
                className={`px-3 py-2.5 text-[13px] border-b-2 transition-colors inline-flex items-center gap-2 ${
                  activeTab === 'valid'
                    ? 'border-[#16A34A] text-[#14532D] bg-white font-semibold'
                    : 'border-transparent text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] font-medium'
                }`}
              >
                <CheckCircle2 size={15} className="text-[#16A34A]" />
                <span className="my-myanmar">မှန်ကန်သောစာကြောင်းများ (Valid Preview)</span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 bg-[#DCFCE7] text-[#14532D] tabular-nums">
                  {checkResults.validRows.length}
                </span>
              </button>
            )}
          </div>

          <div className="pb-2 md:pb-1.5 flex items-center gap-2">
            <div className="relative w-full md:w-72">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && searchTerm) setSearchTerm('');
                }}
                placeholder="Search row #, name, or error..."
                aria-label="Filter validation rows"
                className="w-full pl-8 pr-8 py-1.5 text-[13px] bg-white border border-[#D1D5DB] text-[#111827] placeholder-[#6B7280] focus:border-[#1E40AF] focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#6B7280] hover:text-[#111827]"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Table / Cards Body */}
        {currentList.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-[14px] font-medium text-[#111827]">
              No matching records found
            </p>
            <p className="text-[12px] text-[#4B5563] mt-1">
              Try clearing your search or field filter.
            </p>
            {(searchTerm || fieldFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setFieldFilter('ALL');
                }}
                className="mt-3 px-3 py-1.5 text-[12px] font-medium border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] text-[#111827]"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {activeTab === 'errors' ? (
              <ErrorsTable rows={paginatedRows} />
            ) : (
              <ValidPreviewTable rows={paginatedRows} />
            )}

            {/* Pagination Bar */}
            {(totalPages > 1 || currentList.length > 25) && (
              <div className="border-t border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-[#4B5563]">
                <div className="flex items-center gap-3">
                  <span className="tabular-nums">
                    Showing {(safePage - 1) * pageSize + 1}–
                    {Math.min(safePage * pageSize, currentList.length)} of{' '}
                    {currentList.length} records
                  </span>
                  <label className="inline-flex items-center gap-1.5">
                    <span>Per page:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => setPageSize(Number(e.target.value))}
                      aria-label="Rows per page"
                      className="bg-white border border-[#D1D5DB] text-[#111827] px-1.5 py-0.5 text-[12px]"
                    >
                      {PAGE_SIZE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#D1D5DB] text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft size={14} />
                      <span>Prev</span>
                    </button>
                    <span className="px-2 font-mono tabular-nums text-[#111827]">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#D1D5DB] text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span>Next</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ValidationResults;

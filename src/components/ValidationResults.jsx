import React, { useState, useMemo, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  FileWarning,
  Download,
  Upload,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Info,
  RotateCcw,
  Users,
  Home,
  MapPin,
  CreditCard,
} from 'lucide-react';

const PAGE_SIZE_OPTIONS = [25, 50, 100];

const isFileLevelRow = (rowNumber) =>
  rowNumber === 0 || rowNumber === '0' || rowNumber === 'File' || rowNumber === null || rowNumber === undefined;

const getVisibleIssues = (err) => {
  const missing = new Set(err.missingFields || []);
  return (err.spellingIssues || []).filter((issue) => {
    if (!issue.value && missing.has(issue.field)) {
      return false;
    }
    return true;
  });
};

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
  const hasWarnings = checkResults.warnings.length > 0;
  const hasMultipleSheets = Boolean(
    checkResults.sheetNames && checkResults.sheetNames.length > 1
  );
  const hasMergedCells = Boolean(checkResults.hasMergedCells);
  const hasMissingColumns = Boolean(
    checkResults.headerAnalysis &&
      checkResults.headerAnalysis.missingStandardHeaders.length > 0
  );
  const hasHardBlockers =
    !checkResults.isValid ||
    hasErrors ||
    hasMultipleSheets ||
    hasMergedCells ||
    hasMissingColumns;
  const isAllClean = !hasHardBlockers && !hasWarnings;

  const [warningsAccepted, setWarningsAccepted] = useState(false);
  const canDownloadVerified = !hasHardBlockers && (!hasWarnings || warningsAccepted);

  const [activeTab, setActiveTab] = useState(
    hasErrors ? 'errors' : hasWarnings ? 'warnings' : 'valid'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [dupTlidSearch, setDupTlidSearch] = useState('');
  const [fieldFilter, setFieldFilter] = useState('ALL');
  const [warningFieldFilter, setWarningFieldFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    setActiveTab(
      checkResults.errors.length > 0
        ? 'errors'
        : checkResults.warnings.length > 0
          ? 'warnings'
          : 'valid'
    );
    setWarningsAccepted(false);
    setSearchTerm('');
    setDupTlidSearch('');
    setFieldFilter('ALL');
    setWarningFieldFilter('ALL');
    setCurrentPage(1);
  }, [checkResults]);

  const duplicateTaangLandIds = useMemo(
    () =>
      checkResults.duplicateTaangLandIds ||
      checkResults.fileSummary?.duplicateTaangLandIds ||
      [],
    [checkResults]
  );

  const filteredDuplicateTaangLandIds = useMemo(() => {
    const q = dupTlidSearch.trim().toLowerCase();
    if (!q) return duplicateTaangLandIds;
    return duplicateTaangLandIds.filter(
      (group) =>
        group.id.toLowerCase().includes(q) ||
        group.occurrences.some(
          (occ) =>
            String(occ.rowNumber).includes(q) ||
            (occ.name || '').toLowerCase().includes(q) ||
            (occ.householdNo || '').toLowerCase().includes(q) ||
            (occ.dob || '').toLowerCase().includes(q) ||
            (occ.rawValue || '').toLowerCase().includes(q)
        )
    );
  }, [duplicateTaangLandIds, dupTlidSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchTerm, fieldFilter, warningFieldFilter, pageSize]);

  const passRate = useMemo(() => {
    if (!checkResults.totalRows) return 0;
    return Math.round((checkResults.validRows.length / checkResults.totalRows) * 100);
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
      if (
        visibleIssues.some(
          (s) =>
            s.field.toLowerCase().includes(q) ||
            String(s.value || '').toLowerCase().includes(q) ||
            s.issue.toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      return false;
    });
  }, [checkResults.errors, searchTerm, fieldFilter]);

  const warningBreakdown = useMemo(() => {
    const counts = new Map();
    checkResults.warnings.forEach((warn) => {
      const seen = new Set();
      (warn.spellingIssues || []).forEach((s) => {
        if (!seen.has(s.field)) {
          seen.add(s.field);
          counts.set(s.field, (counts.get(s.field) || 0) + 1);
        }
      });
    });
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  }, [checkResults.warnings]);

  const filteredWarnings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return checkResults.warnings.filter((warn) => {
      if (
        warningFieldFilter !== 'ALL' &&
        !(warn.spellingIssues || []).some((s) => s.field === warningFieldFilter)
      ) {
        return false;
      }
      if (!q) return true;
      const rowBadge = isFileLevelRow(warn.rowNumber) ? 'file' : String(warn.rowNumber);
      if (rowBadge.includes(q)) return true;
      if ((warn.data?.name || '').toLowerCase().includes(q)) return true;
      if ((warn.data?.household_no || '').toLowerCase().includes(q)) return true;
      return (warn.spellingIssues || []).some(
        (s) =>
          s.field.toLowerCase().includes(q) ||
          String(s.value || '').toLowerCase().includes(q) ||
          s.issue.toLowerCase().includes(q)
      );
    });
  }, [checkResults.warnings, searchTerm, warningFieldFilter]);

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

  const currentList =
    activeTab === 'errors'
      ? filteredErrors
      : activeTab === 'warnings'
        ? filteredWarnings
        : filteredValidRows;

  const totalPages = Math.max(1, Math.ceil(currentList.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = currentList.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const headerAnalysis = checkResults.headerAnalysis;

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
            {hasMergedCells && checkResults.mergedCellRanges?.length > 0 && (
              <p className="text-[12px] text-[#DC2626] font-medium mt-1 flex items-center gap-1.5">
                <AlertCircle size={13} className="flex-shrink-0" />
                <span className="my-myanmar">
                  အမှား — Excel တွင် Merge Cells ({checkResults.mergedCellRanges.join('၊ ')}) တွေ့ရှိပါသည် — Merge Cells မပြုလုပ်ရပါ။
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {!hasHardBlockers && onDownloadVerified && (
            <button
              type="button"
              disabled={!canDownloadVerified}
              onClick={onDownloadVerified}
              title={
                !canDownloadVerified
                  ? 'Confirm all warnings in the banner below before downloading'
                  : 'Download Verified Excel'
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#15803D] hover:bg-[#166534] disabled:bg-[#9CA3AF] disabled:border-[#9CA3AF] disabled:cursor-not-allowed text-white border border-[#15803D] text-[13px] font-semibold transition-colors active:scale-[0.98] disabled:active:scale-100 w-full sm:w-auto"
            >
              <Download size={15} />
              <span>စစ်ဆေးပြီးဖိုင် ဒေါင်းလုဒ်လုပ်ရန် (Download Verified)</span>
            </button>
          )}

          {(hasErrors || hasWarnings || hasMultipleSheets || hasMergedCells || hasMissingColumns) && (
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

      {/* Verdict Banner */}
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
      ) : hasErrors || hasMultipleSheets || hasMergedCells || hasMissingColumns ? (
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
                {hasMultipleSheets && hasErrors
                  ? `စစ်ဆေးမှု မအောင်မြင်ပါ — Excel ဖိုင်တွင် Sheet ${checkResults.sheetNames.length} ခု ပါဝင်နေပြီး ပြင်ဆင်ရန် အမှား ${checkResults.errors.length} ကြောင်း တွေ့ရှိပါသည် (Validation Failed)`
                  : hasMultipleSheets
                    ? `စစ်ဆေးမှု မအောင်မြင်ပါ — Excel ဖိုင်တွင် Sheet ${checkResults.sheetNames.length} ခု ပါဝင်နေပါသည် (Validation Failed: Multiple Sheets Not Allowed)`
                    : hasMergedCells
                      ? `စစ်ဆေးမှု မအောင်မြင်ပါ — Excel တွင် Merge Cells (${checkResults.mergedCellRanges.join('၊ ')}) တွေ့ရှိပါသည် (Validation Failed: Merged Cells Not Allowed)`
                      : hasMissingColumns && !hasErrors
                        ? `စစ်ဆေးမှု မအောင်မြင်ပါ — လိုအပ်သော ကော်လံခေါင်းစဉ်များ (${headerAnalysis.missingStandardHeaders.join(', ')}) မပြည့်စုံပါ (Validation Failed: Missing Required Headers)`
                        : `စစ်ဆေးမှု မအောင်မြင်ပါ — ပြင်ဆင်ရန် အမှား ${checkResults.errors.length} ကြောင်း တွေ့ရှိပါသည် (Validation Failed)`}
              </h3>
              <p className="text-[13px] text-[#991B1B] mt-0.5 my-myanmar">
                {hasMultipleSheets
                  ? `Excel ဖိုင်တွင် Sheet (၁) ခုတည်းသာ ပါဝင်ရပါမည် (လက်ရှိ Sheet များ: ${checkResults.sheetNames.map((s) => `"${s}"`).join('၊ ')})။ ပိုနေသော Sheet များကို ဖျက်၍ Sheet (၁) ခုတည်းထားပြီး "Re-upload" ဖြင့် ပြန်လည်စစ်ဆေးပါ။ (Excel file must contain only 1 sheet. Please delete extra sheets and re-upload.)`
                  : hasMergedCells
                    ? `Excel ဖိုင်တွင် Cell များ ပေါင်းစပ်ခြင်း (Merge Cells) မပြုလုပ်ရပါ (${checkResults.mergedCellRanges.join('၊ ')})။ Unmerge လုပ်ပြီး "Re-upload" ဖြင့် ပြန်လည်စစ်ဆေးပါ။ (Do not merge cells in Excel; unmerge and re-upload.)`
                    : 'အောက်ပါဇယားတွင် အမှားများကို စစ်ဆေးပါ သို့မဟုတ် Error Report (.xlsx) ဒေါင်းလုဒ်လုပ်၍ Excel တွင် ပြင်ဆင်ပြီး “Re-upload” ဖြင့် တစ်ချက်တည်း ပြန်စစ်ပါ။'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="status"
          aria-live="polite"
          className="border border-[#FDE68A] bg-[#FFFBEB] flex"
        >
          <div className="w-1.5 flex-shrink-0 bg-[#D97706]" />
          <div className="p-4 flex items-start gap-3 w-full">
            <AlertTriangle size={22} className="text-[#D97706] flex-shrink-0 mt-0.5" />
            <div className="w-full min-w-0">
              <h3 className="text-[15px] font-semibold text-[#78350F] my-myanmar">
                သတိပေးချက်များ တွေ့ရှိပါသည် (Ready with Warnings)
              </h3>
              <p className="text-[13px] text-[#92400E] mt-0.5 my-myanmar">
                အမှား (Hard Errors) မရှိပါ — သတိပေးချက်များကို စစ်ဆေးပြီး မှန်ကန်ကြောင်း အောက်ပါအကွက်တွင် အတည်ပြုမှသာ Verified Excel ဒေါင်းလုဒ်လုပ်နိုင်ပါမည်။
              </p>
              <label className="mt-3 flex items-start gap-2.5 cursor-pointer select-none bg-white/80 border border-[#FDE68A] px-3 py-2">
                <input
                  type="checkbox"
                  checked={warningsAccepted}
                  onChange={(e) => setWarningsAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#15803D] flex-shrink-0 cursor-pointer"
                />
                <span className="text-[12.5px] font-medium text-[#78350F] my-myanmar">
                  သတိပေးချက်များအားလုံးကို စစ်ဆေးပြီး မှန်ကန်ကြောင်း အတည်ပြုပါသည် (I have reviewed all warnings and confirm this file is ready for export)
                </span>
              </label>
              {warningsAccepted && verifiedFileName && (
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
      {checkResults.fileSummary && (() => {
        const fs = checkResults.fileSummary;
        const hhMismatch = fs.uniqueHouseholds !== fs.headCount;
        const hasMissingSeq = fs.missingSequenceNumbers && fs.missingSequenceNumbers.length > 0;
        const multiDist = fs.uniqueDistricts && fs.uniqueDistricts.length > 1;
        const multiTwn = fs.uniqueTownships && fs.uniqueTownships.length > 1;
        const hasBlankOptional = (fs.blankOccupationCount || 0) > 0;
        const hasMissingBothParents = (fs.missingBothParentsCount || 0) > 0;
        const hasOccupationWarnings = (fs.occupationWarningCount || 0) > 0;
        return (
          <div className="bg-white border border-[#E5E7EB] p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-[12px] font-semibold text-[#111827] uppercase tracking-wider">
                ဖိုင်တစ်ခုလုံး စစ်ဆေးမှု အနှစ်ချုပ် (File Integrity Summary)
              </span>
              {hhMismatch ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                  <AlertCircle size={12} />
                  အထစ ({fs.uniqueHouseholds}) ≠ ဦးစီး ({fs.headCount})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]">
                  <CheckCircle2 size={12} />
                  အထစ နှင့် ဦးစီး ကိုက်ညီပါသည် ({fs.uniqueHouseholds})
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-[13px]">
              {/* Total People & Gender */}
              <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3 flex items-start gap-2.5">
                <Users size={16} className="text-[#1E40AF] flex-shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[12px] text-[#4B5563] my-myanmar">
                    စုစုပေါင်းလူဦးရေ (Total People)
                  </p>
                  <p className="text-[16px] font-semibold text-[#111827] font-mono tabular-nums mt-0.5">
                    {fs.totalPeople}
                  </p>
                  <p className="text-[12px] text-[#4B5563] my-myanmar mt-0.5">
                    ကျား: <span className="font-mono font-semibold text-[#111827]">{fs.maleCount}</span>
                    {' · '}
                    မ: <span className="font-mono font-semibold text-[#111827]">{fs.femaleCount}</span>
                  </p>
                </div>
              </div>

              {/* Unique Households vs Head Count */}
              <div
                className={`border p-3 flex items-start gap-2.5 ${
                  hhMismatch
                    ? 'bg-[#FEF2F2] border-[#FECACA]'
                    : 'bg-[#FAFAFA] border-[#E5E7EB]'
                }`}
              >
                <Home
                  size={16}
                  className={`flex-shrink-0 mt-0.5 ${
                    hhMismatch ? 'text-[#DC2626]' : 'text-[#15803D]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-[12px] text-[#4B5563] my-myanmar">
                    အထစ (Unique Households) / ဦးစီး
                  </p>
                  <p
                    className={`text-[16px] font-semibold font-mono tabular-nums mt-0.5 ${
                      hhMismatch ? 'text-[#B91C1C]' : 'text-[#111827]'
                    }`}
                  >
                    {fs.uniqueHouseholds} / {fs.headCount}
                  </p>
                  <p
                    className={`text-[11px] my-myanmar mt-0.5 ${
                      hhMismatch ? 'text-[#991B1B] font-medium' : 'text-[#166534]'
                    }`}
                  >
                    {hhMismatch
                      ? 'အိမ်ထောင်စုအရေအတွက်နှင့် ဦးစီးအရေအတွက် မကိုက်ညီပါ'
                      : 'အိမ်ထောင်စုတစ်ခုလျှင် ဦးစီး (၁) ဦး ကိုက်ညီပါသည်'}
                  </p>
                </div>
              </div>

              {/* Duplicate Ta'ang Land ID Status */}
              {(() => {
                const dupCount = fs.duplicateTaangLandIdCount ?? duplicateTaangLandIds.length;
                const dupRowsCount =
                  fs.duplicateTaangLandIdRowsCount ??
                  duplicateTaangLandIds.reduce((sum, g) => sum + g.count, 0);
                const hasDupTlid = dupCount > 0;
                return (
                  <div
                    className={`border p-3 flex items-start gap-2.5 ${
                      hasDupTlid
                        ? 'bg-[#FEF2F2] border-[#FECACA]'
                        : 'bg-[#F0FDF4] border-[#BBF7D0]'
                    }`}
                  >
                    <CreditCard
                      size={16}
                      className={`flex-shrink-0 mt-0.5 ${
                        hasDupTlid ? 'text-[#DC2626]' : 'text-[#15803D]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-[12px] text-[#4B5563] my-myanmar">
                        Ta&apos;ang Land ID ထပ်နေမှု (Duplicate Check)
                      </p>
                      <p
                        className={`text-[14px] font-semibold my-myanmar tabular-nums mt-0.5 leading-snug ${
                          hasDupTlid ? 'text-[#B91C1C]' : 'text-[#15803D]'
                        }`}
                      >
                        {hasDupTlid
                          ? `Ta'ang Land ID ထပ်နေမှု: ${dupCount} ခု (${dupRowsCount} ကြောင်း)`
                          : "Ta'ang Land ID ထပ်နေမှု မရှိပါ (0)"}
                      </p>
                      <p
                        className={`text-[11px] my-myanmar mt-0.5 ${
                          hasDupTlid ? 'text-[#991B1B] font-medium' : 'text-[#166534]'
                        }`}
                      >
                        {hasDupTlid
                          ? 'အောက်ပါ Duplicate Finder ဇယားတွင် စစ်ဆေးပြင်ဆင်ပါ'
                          : `Ta'ang Land ID ပါရှိသူ ${fs.smartCardPeopleCount ?? 0} ဦး (Optional)`}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Unique Locations */}
              <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3 flex items-start gap-2.5">
                <MapPin
                  size={16}
                  className={`flex-shrink-0 mt-0.5 ${
                    multiDist || multiTwn || (fs.uniqueLocations?.length || 0) > 1
                      ? 'text-[#D97706]'
                      : 'text-[#1E40AF]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-[#4B5563] my-myanmar">
                    တည်နေရာများ (Ward / Village / Group)
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {(fs.uniqueLocations || []).length > 0 ? (
                      fs.uniqueLocations.map((loc) => (
                        <span
                          key={loc.value}
                          className={`text-[11px] px-1.5 py-0.5 border my-myanmar ${
                            fs.uniqueLocations.length > 1
                              ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                              : 'bg-white border-[#E5E7EB] text-[#111827]'
                          }`}
                        >
                          {loc.value} <span className="font-mono">({loc.count})</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-[12px] text-[#6B7280]">—</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {(hasMissingSeq || multiDist || multiTwn || hasBlankOptional || hasMissingBothParents || hasOccupationWarnings) && (
              <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px]">
                {hasMissingBothParents && (
                  <button
                    type="button"
                    onClick={() => {
                      setFieldFilter('အဖေ / အမေအမည်');
                      setActiveTab('errors');
                    }}
                    className="px-2 py-0.5 text-[11px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] my-myanmar transition-colors"
                  >
                    အဖေ/အမေ နှစ်ဦးလုံးဗလာ: <span className="font-mono font-semibold">{fs.missingBothParentsCount}</span>
                  </button>
                )}
                {hasOccupationWarnings && (
                  <button
                    type="button"
                    onClick={() => {
                      setFieldFilter('အလုပ်အကိုင် စာလုံးပေါင်း');
                      setActiveTab('errors');
                    }}
                    className="px-2 py-0.5 text-[11px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] my-myanmar transition-colors"
                  >
                    အလုပ်အကိုင် စာလုံးပေါင်း: <span className="font-mono font-semibold">{fs.occupationWarningCount}</span>
                  </button>
                )}
                {hasBlankOptional && (
                  <button
                    type="button"
                    onClick={() => {
                      setFieldFilter('အလုပ်အကိုင် (ဗလာ)');
                      setActiveTab('errors');
                    }}
                    className="px-2 py-0.5 text-[11px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] my-myanmar transition-colors"
                  >
                    အလုပ်အကိုင်ဗလာ: <span className="font-mono font-semibold">{fs.blankOccupationCount}</span>
                  </button>
                )}
                {hasMissingSeq && (
                  <p className="text-[#B91C1C] my-myanmar">
                    <span className="font-semibold">ကျော်သွားသော အထစ နံပါတ်များ:</span>{' '}
                    {fs.missingSequenceNumbers.slice(0, 12).join('၊ ')}
                    {fs.missingSequenceNumbers.length > 12
                      ? ` (+${fs.missingSequenceNumbers.length - 12} more)`
                      : ''}
                  </p>
                )}
                {multiDist && (
                  <p className="text-[#B91C1C] my-myanmar">
                    <span className="font-semibold">ခရိုင်တစ်ခုထက်ပို:</span>{' '}
                    {fs.uniqueDistricts.map((d) => `${d.value} (${d.count})`).join('၊ ')}
                  </p>
                )}
                {multiTwn && (
                  <p className="text-[#B91C1C] my-myanmar">
                    <span className="font-semibold">မြို့နယ်တစ်ခုထက်ပို:</span>{' '}
                    {fs.uniqueTownships.map((t) => `${t.value} (${t.count})`).join('၊ ')}
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Dedicated Duplicate Ta'ang Land ID Finder Panel */}
      {duplicateTaangLandIds.length > 0 && (
        <div className="bg-white border border-[#FECACA]">
          <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <CreditCard size={18} className="text-[#DC2626] flex-shrink-0 mt-0.5 sm:mt-0" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[13.5px] font-semibold text-[#7F1D1D] my-myanmar">
                    Duplicate Ta&apos;ang Land ID Finder (တအာင်းပြည်မြေအမှတ် ထပ်နေသူများ)
                  </h3>
                  <span className="text-[11px] font-mono font-semibold bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] px-2 py-0.5 tabular-nums">
                    {duplicateTaangLandIds.length} IDs ·{' '}
                    {duplicateTaangLandIds.reduce((sum, g) => sum + g.count, 0)} rows
                  </span>
                </div>
                <p className="text-[12px] text-[#991B1B] my-myanmar mt-0.5">
                  တူညီသော Ta&apos;ang Land ID များကို အုပ်စုလိုက် ပြသထားပါသည် — Excel တွင် Row နံပါတ်အလိုက် ချက်ချင်း ပြင်ဆင်နိုင်ပါသည်။
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64 flex-shrink-0">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none"
              />
              <input
                type="text"
                value={dupTlidSearch}
                onChange={(e) => setDupTlidSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && dupTlidSearch) setDupTlidSearch('');
                }}
                placeholder="Search ID, name, household..."
                aria-label="Filter duplicate Ta'ang Land IDs"
                className="w-full pl-8 pr-7 py-1.5 text-[12.5px] bg-white border border-[#FECACA] text-[#111827] placeholder-[#6B7280] focus:border-[#DC2626] focus:outline-none"
              />
              {dupTlidSearch && (
                <button
                  type="button"
                  onClick={() => setDupTlidSearch('')}
                  aria-label="Clear duplicate ID search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#6B7280] hover:text-[#111827]"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {filteredDuplicateTaangLandIds.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-[#4B5563]">
              No matching duplicate Ta&apos;ang Land ID records found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                      Duplicated Ta&apos;ang Land ID No.
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold text-[#111827] w-24 whitespace-nowrap">
                      Excel Row #
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                      အိမ်ထောင်စုနံပါတ် (Household No.)
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                      အမည် (Name)
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                      မွေးသက္ကရာဇ် (DOB)
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                      မူရင်းတန်ဖိုး (Raw Value)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filteredDuplicateTaangLandIds.map((group) =>
                    group.occurrences.map((occ, occIdx) => (
                      <tr
                        key={`${group.id}-${occ.rowNumber}-${occIdx}`}
                        className={`hover:bg-[#FEF2F2]/40 align-middle ${
                          occIdx === 0 ? 'border-t-2 border-t-[#FECACA]' : ''
                        }`}
                      >
                        {occIdx === 0 && (
                          <td
                            rowSpan={group.occurrences.length}
                            className="px-3.5 py-2.5 align-top bg-[#FEF2F2]/50 border-r border-[#E5E7EB]"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <code className="font-mono text-[12px] font-semibold text-[#991B1B] break-all">
                                {group.id}
                              </code>
                              <span className="inline-block px-1.5 py-0.5 text-[11px] font-mono font-semibold bg-[#DC2626] text-white tabular-nums">
                                {group.count}x
                              </span>
                            </div>
                          </td>
                        )}
                        <td className="px-3.5 py-2 font-mono font-semibold text-[#B91C1C] tabular-nums">
                          #{occ.rowNumber}
                        </td>
                        <td className="px-3.5 py-2 my-myanmar text-[#111827]">
                          {occ.householdNo}
                        </td>
                        <td className="px-3.5 py-2 my-myanmar font-medium text-[#111827]">
                          {occ.name}
                        </td>
                        <td className="px-3.5 py-2 my-myanmar text-[#4B5563] tabular-nums">
                          {occ.dob || '—'}
                        </td>
                        <td className="px-3.5 py-2">
                          <code className="px-1.5 py-0.5 bg-[#F3F4F6] border border-[#E5E7EB] text-[#111827] font-mono text-[11.5px] break-all">
                            {occ.rawValue || '(empty)'}
                          </code>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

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
              onClick={() => {
                setFieldFilter('ALL');
                setActiveTab('errors');
              }}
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
                  onClick={() => {
                    setFieldFilter(selected ? 'ALL' : item.label);
                    setActiveTab('errors');
                  }}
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

            {hasWarnings && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'warnings'}
                onClick={() => setActiveTab('warnings')}
                className={`px-3 py-2.5 text-[13px] border-b-2 transition-colors inline-flex items-center gap-2 ${
                  activeTab === 'warnings'
                    ? 'border-[#D97706] text-[#92400E] bg-white font-semibold'
                    : 'border-transparent text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] font-medium'
                }`}
              >
                <AlertTriangle size={15} className="text-[#D97706]" />
                <span className="my-myanmar">သတိပေးချက်များ (Warnings)</span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 bg-[#FEF3C7] text-[#92400E] tabular-nums">
                  {checkResults.warnings.length}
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
            {(searchTerm || fieldFilter !== 'ALL' || warningFieldFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setFieldFilter('ALL');
                  setWarningFieldFilter('ALL');
                }}
                className="mt-3 px-3 py-1.5 text-[12px] font-medium border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] text-[#111827]"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* ERRORS VIEW */}
            {activeTab === 'errors' && (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB]">
                      <tr>
                        <th className="px-4 py-3 text-[12px] font-semibold text-[#111827] w-24">
                          Excel လိုင်း
                        </th>
                        <th className="px-4 py-3 text-[12px] font-semibold text-[#111827] w-48">
                          အမည် / အိမ်ထောင်စု
                        </th>
                        <th className="px-4 py-3 text-[12px] font-semibold text-[#111827] w-52">
                          မဖြည့်ထားသောအချက်များ
                        </th>
                        <th className="px-4 py-3 text-[12px] font-semibold text-[#111827]">
                          စစ်ဆေးတွေ့ရှိသော ပြဿနာများ (Issues &amp; Fix Guidance)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                      {paginatedRows.map((err) => {
                        const visibleIssues = getVisibleIssues(err);
                        const isFileErr = isFileLevelRow(err.rowNumber);
                        return (
                          <tr key={err.rowNumber} className="hover:bg-[#FEF2F2]/40 align-top">
                            <td className="px-4 py-3 font-mono font-semibold text-[#111827] tabular-nums">
                              {isFileErr ? (
                                <span className="inline-block px-2 py-0.5 text-[11px] bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA]">
                                  File
                                </span>
                              ) : (
                                `#${err.rowNumber}`
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-[#111827] my-myanmar">
                                {isFileErr
                                  ? 'ဖိုင်တစ်ခုလုံး (File-level)'
                                  : err.data.name || (
                                      <span className="text-[#B91C1C] italic">(မဖြည့်ထား)</span>
                                    )}
                              </div>
                              <div className="text-[12px] text-[#4B5563] mt-0.5 my-myanmar">
                                {err.data.household_no || '-'}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {err.missingFields && err.missingFields.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {err.missingFields.map((field, i) => (
                                    <span
                                      key={i}
                                      className="inline-block text-[11px] font-medium bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] px-2 py-0.5 my-myanmar"
                                    >
                                      {field}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[12px] text-[#6B7280]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {visibleIssues.length > 0 ? (
                                <ul className="space-y-2">
                                  {visibleIssues.map((issue, i) => (
                                    <li
                                      key={i}
                                      className="border-l-2 border-[#DC2626] pl-2.5 text-[12px] sm:text-[13px]"
                                    >
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-semibold text-[#111827] my-myanmar">
                                          {issue.field}:
                                        </span>
                                        <code className="px-1.5 py-0.5 bg-[#F3F4F6] border border-[#E5E7EB] text-[#B91C1C] font-mono text-[12px] leading-relaxed break-all">
                                          {issue.value || '(empty)'}
                                        </code>
                                      </div>
                                      <p className="text-[#4B5563] my-myanmar mt-0.5 leading-relaxed">
                                        {issue.issue}
                                      </p>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <span className="text-[12px] text-[#6B7280]">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Error Cards */}
                <div className="md:hidden divide-y divide-[#E5E7EB]">
                  {paginatedRows.map((err) => {
                    const visibleIssues = getVisibleIssues(err);
                    const isFileErr = isFileLevelRow(err.rowNumber);
                    return (
                      <div key={err.rowNumber} className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[13px] font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] px-2 py-0.5 tabular-nums">
                            {isFileErr ? 'File' : `Row #${err.rowNumber}`}
                          </span>
                          <span className="text-[12px] text-[#4B5563] my-myanmar truncate">
                            {err.data.household_no || '-'}
                          </span>
                        </div>
                        <div className="text-[14px] font-semibold text-[#111827] my-myanmar">
                          {isFileErr
                            ? 'ဖိုင်တစ်ခုလုံး (File-level)'
                            : err.data.name || '(အမည် မဖြည့်ထား)'}
                        </div>
                        {err.missingFields?.length > 0 && (
                          <div>
                            <p className="text-[11px] font-semibold text-[#991B1B] uppercase mb-1">
                              Missing Fields
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {err.missingFields.map((field, i) => (
                                <span
                                  key={i}
                                  className="text-[11px] bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] px-2 py-0.5 my-myanmar"
                                >
                                  {field}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {visibleIssues.length > 0 && (
                          <ul className="space-y-2 pt-1">
                            {visibleIssues.map((issue, i) => (
                              <li
                                key={i}
                                className="border-l-2 border-[#DC2626] pl-2.5 text-[12px]"
                              >
                                <div className="font-semibold text-[#111827] my-myanmar">
                                  {issue.field}:{' '}
                                  <code className="px-1 bg-[#F3F4F6] text-[#B91C1C] font-mono">
                                    {issue.value || '(empty)'}
                                  </code>
                                </div>
                                <p className="text-[#4B5563] my-myanmar mt-0.5 leading-relaxed">
                                  {issue.issue}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* WARNINGS VIEW */}
            {activeTab === 'warnings' && (
              <div>
                {warningBreakdown.length > 0 && (
                  <div className="px-4 py-2.5 bg-[#FFFBEB]/60 border-b border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setWarningFieldFilter('ALL')}
                        className={`px-2 py-0.5 text-[11px] font-medium border transition-colors ${
                          warningFieldFilter === 'ALL'
                            ? 'bg-[#92400E] text-white border-[#92400E]'
                            : 'bg-white text-[#92400E] border-[#FDE68A] hover:bg-[#FEF3C7]'
                        }`}
                      >
                        All ({checkResults.warnings.length})
                      </button>
                      {warningBreakdown.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() =>
                            setWarningFieldFilter(warningFieldFilter === item.label ? 'ALL' : item.label)
                          }
                          className={`px-2 py-0.5 text-[11px] font-medium border transition-colors my-myanmar ${
                            warningFieldFilter === item.label
                              ? 'bg-[#92400E] text-white border-[#92400E]'
                              : 'bg-white text-[#92400E] border-[#FDE68A] hover:bg-[#FEF3C7]'
                          }`}
                        >
                          {item.label} ({item.count})
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <label
                        htmlFor="warning-field-filter-select"
                        className="text-[11px] font-medium text-[#78350F] whitespace-nowrap"
                      >
                        Filter:
                      </label>
                      <select
                        id="warning-field-filter-select"
                        aria-label="Filter warnings by field"
                        value={warningFieldFilter}
                        onChange={(e) => setWarningFieldFilter(e.target.value)}
                        className="text-[12px] bg-white border border-[#FDE68A] text-[#78350F] px-2 py-1 focus:border-[#D97706] focus:outline-none my-myanmar"
                      >
                        <option value="ALL">All Warning Categories ({checkResults.warnings.length})</option>
                        {warningBreakdown.map((item) => (
                          <option key={item.label} value={item.label}>
                            {item.label} ({item.count})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#FFFBEB] border-b border-[#FDE68A]">
                      <tr>
                        <th className="px-4 py-3 text-[12px] font-semibold text-[#78350F] w-24">
                          Excel လိုင်း
                        </th>
                        <th className="px-4 py-3 text-[12px] font-semibold text-[#78350F] w-48">
                          အမည်
                        </th>
                        <th className="px-4 py-3 text-[12px] font-semibold text-[#78350F]">
                          သတိပေးချက်များ
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                      {paginatedRows.map((warn, idx) => (
                        <tr key={`${warn.rowNumber}-${idx}`} className="hover:bg-[#FFFBEB]/50 align-top">
                          <td className="px-4 py-3 font-mono font-semibold text-[#111827] tabular-nums">
                            {isFileLevelRow(warn.rowNumber) ? (
                              <span className="inline-block px-2 py-0.5 text-[11px] bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                                File
                              </span>
                            ) : (
                              `#${warn.rowNumber}`
                            )}
                          </td>
                          <td className="px-4 py-3 my-myanmar text-[#111827]">
                            {isFileLevelRow(warn.rowNumber)
                              ? 'ဖိုင်တစ်ခုလုံး (File-level)'
                              : warn.data?.name || '(မဖြည့်ထား)'}
                          </td>
                          <td className="px-4 py-3 space-y-1.5">
                            {(warn.spellingIssues || []).map((issue, i) => (
                              <div key={i} className="text-[12px] text-[#92400E] my-myanmar">
                                <span className="font-semibold">{issue.field}:</span> &ldquo;{issue.value}&rdquo; — {issue.issue}
                              </div>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* VALID ROWS PREVIEW */}
            {activeTab === 'valid' && (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB]">
                      <tr>
                        <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827] w-16">
                          Row
                        </th>
                        <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">
                          အိမ်ထောင်စုနံပါတ်
                        </th>
                        <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">
                          အမည်
                        </th>
                        <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">
                          မွေးသက္ကရာဇ်
                        </th>
                        <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">
                          ကျား/မ · တော်စပ်ပုံ
                        </th>
                        <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">
                          မှတ်ပုံတင် / Land ID
                        </th>
                        <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">
                          တည်နေရာ
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                      {paginatedRows.map((row, idx) => (
                        <tr key={row.rowNumber || idx} className="hover:bg-[#F0FDF4]/50 align-top">
                          <td className="px-3 py-2.5 font-mono text-[12px] text-[#6B7280] tabular-nums">
                            #{row.rowNumber}
                          </td>
                          <td className="px-3 py-2.5 my-myanmar font-medium text-[#111827]">
                            {row.household_no}
                          </td>
                          <td className="px-3 py-2.5 my-myanmar font-medium text-[#111827]">
                            <div>{row.name}</div>
                            {row.occupation && (
                              <div className="text-[11px] text-[#6B7280]">{row.occupation}</div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 my-myanmar text-[#111827] tabular-nums">
                            {row.date_of_birth}
                          </td>
                          <td className="px-3 py-2.5 my-myanmar text-[#4B5563]">
                            {row.gender} · {row.household_relationship}
                          </td>
                          <td className="px-3 py-2.5 text-[12px] text-[#4B5563]">
                            {row.previous_id_no && (
                              <div className="my-myanmar text-[#111827]">{row.previous_id_no}</div>
                            )}
                            {row.taang_land_id_no && (
                              <div className="font-mono text-[11px] text-[#1E40AF]">
                                {row.taang_land_id_no}
                              </div>
                            )}
                            {!row.previous_id_no && !row.taang_land_id_no && (
                              <span className="text-[#9CA3AF]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 my-myanmar text-[12px] text-[#4B5563]">
                            {[row.ward_village_group, row.township, row.district]
                              .filter(Boolean)
                              .join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Valid Rows Cards */}
                <div className="md:hidden divide-y divide-[#E5E7EB]">
                  {paginatedRows.map((row, idx) => (
                    <div key={row.rowNumber || idx} className="p-3.5 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[12px] text-[#6B7280]">
                          Row #{row.rowNumber}
                        </span>
                        <span className="text-[12px] font-medium text-[#15803D] my-myanmar">
                          {row.household_no}
                        </span>
                      </div>
                      <div className="text-[14px] font-semibold text-[#111827] my-myanmar">
                        {row.name}
                      </div>
                      <div className="text-[12px] text-[#4B5563] my-myanmar">
                        {row.gender} • {row.household_relationship} • {row.date_of_birth}
                      </div>
                      {(row.previous_id_no || row.taang_land_id_no) && (
                        <div className="text-[12px] text-[#111827]">
                          {[row.previous_id_no, row.taang_land_id_no].filter(Boolean).join(' · ')}
                        </div>
                      )}
                      <div className="text-[12px] text-[#6B7280] my-myanmar">
                        {[row.ward_village_group, row.township, row.district]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                    </div>
                  ))}
                </div>
              </>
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

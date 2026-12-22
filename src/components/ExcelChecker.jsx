import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import Papa from 'papaparse';
import {
  FileSpreadsheet,
  Loader2,
  ClipboardCheck,
  AlertCircle,
  CheckCircle2,
  XCircle,
  X,
  Upload,
} from 'lucide-react';
import {
  deepEnsureUnicode,
  excelToJson,
  processData,
  exportErrorReport,
  buildVerifiedFileName,
  downloadVerifiedFile,
  playNotificationSound,
} from '../utils/tpsValidation';
import StandardsReference from './StandardsReference';
import ValidationResults from './ValidationResults';

export { deepEnsureUnicode };

const ExcelChecker = ({ soundEnabled = true }) => {
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState(null);
  const [rawSheetData, setRawSheetData] = useState(null);
  const [sheetMeta, setSheetMeta] = useState({ sheetNames: [], merges: [] });
  const [requireSmartCardPerHousehold, setRequireSmartCardPerHousehold] = useState(true);
  const [checkResults, setCheckResults] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [flashState, setFlashState] = useState(null); // 'success' | 'error' | null
  const fileInputRef = useRef(null);
  const flashTimerRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const triggerFlash = (status) => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashState(status);
    flashTimerRef.current = setTimeout(() => {
      setFlashState(null);
    }, 1200);
  };

  const processFile = async (file) => {
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.xls')) {
      setUploadError(
        'လုံခြုံရေးအရ .xls ဖိုင်ဟောင်းများကို လက်မခံတော့ပါ — Excel တွင် .xlsx အဖြစ် Save As ပြောင်းပြီး ပြန်တင်ပါ။ (Legacy .xls files are blocked for security; please save as .xlsx and re-upload.)'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const validExtensions = ['.xlsx', '.csv'];
    const hasValidExtension = validExtensions.some((ext) =>
      lowerName.endsWith(ext)
    );

    if (!hasValidExtension) {
      setUploadError(
        'ဖိုင်အမျိုးအစား မမှန်ကန်ပါ — Excel (.xlsx) သို့မဟုတ် CSV (.csv) ဖိုင်ကိုသာ တင်သွင်းပါ။ (Please upload .xlsx or .csv)'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const MAX_FILE_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_FILE_SIZE) {
      setUploadError(
        'ဖိုင်အရွယ်အစား 10MB ထက် ကျော်လွန်နေပါသည် — ဖိုင်ကို အပိုင်းခွဲ၍ တင်သွင်းပါ။ (File size exceeds 10MB limit. Please split the file and re-upload.)'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setLoading(true);
    setUploadError(null);
    setFileName(file.name);
    setRawSheetData(null);
    setCheckResults(null);

    try {
      let jsonData;
      let sheetNames = [];
      let merges = [];

      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        const result = Papa.parse(text, { header: false, skipEmptyLines: 'greedy' });
        jsonData = result.data;
      } else {
        const parsed = await excelToJson(file);
        jsonData = parsed.jsonData;
        sheetNames = parsed.sheetNames;
        merges = parsed.merges || [];
      }

      const results = processData(jsonData, {
        sheetNames,
        merges,
        requireSmartCardPerHousehold,
      });
      setRawSheetData(jsonData);
      setSheetMeta({ sheetNames, merges });
      setCheckResults(results);

      const isSuccess =
        results.isValid &&
        results.errors.length === 0 &&
        results.warnings.length === 0 &&
        !(results.sheetNames && results.sheetNames.length > 1) &&
        !results.hasMergedCells &&
        (results.headerAnalysis?.missingStandardHeaders?.length || 0) === 0;
      triggerFlash(isSuccess ? 'success' : 'error');

      if (soundEnabled) {
        playNotificationSound(isSuccess);
      }
    } catch (err) {
      console.error('File processing error:', err);
      setUploadError(
        err.message ||
          'ဖိုင်ဖတ်ရှုရာတွင် အမှားဖြစ်ပွားပါသည် — ဖိုင်ပုံစံကို စစ်ဆေးပါ။ (Failed to process file. Please check the format.)'
      );
      setFileName(null);
      setRawSheetData(null);
      triggerFlash('error');
      if (soundEnabled) {
        playNotificationSound(false);
      }
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    await processFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processFile(e.dataTransfer.files[0]);
    }
  };

  const handleToggleSmartCardPolicy = (nextVal) => {
    setRequireSmartCardPerHousehold(nextVal);
    if (rawSheetData) {
      const updated = processData(rawSheetData, {
        sheetNames: sheetMeta.sheetNames,
        merges: sheetMeta.merges,
        requireSmartCardPerHousehold: nextVal,
      });
      setCheckResults(updated);
      const isSuccess =
        updated.isValid &&
        updated.errors.length === 0 &&
        updated.warnings.length === 0 &&
        !(updated.sheetNames && updated.sheetNames.length > 1) &&
        !updated.hasMergedCells &&
        (updated.headerAnalysis?.missingStandardHeaders?.length || 0) === 0;
      triggerFlash(isSuccess ? 'success' : 'error');
    }
  };

  const resetChecker = () => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashState(null);
    setCheckResults(null);
    setFileName(null);
    setRawSheetData(null);
    setSheetMeta({ sheetNames: [], merges: [] });
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  return (
    <div
      className="space-y-5 relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Full-Screen Verification Flash Overlay (Green on Pass / Red on Fail) */}
      <AnimatePresence>
        {flashState && (
          <motion.div
            key={flashState}
            aria-hidden="true"
            initial={shouldReduceMotion ? { opacity: 0.9 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className={`fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-6 ${
              flashState === 'success' ? 'bg-green-600/90' : 'bg-red-600/90'
            }`}
          >
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="flex flex-col items-center text-center text-white"
            >
              {flashState === 'success' ? (
                <>
                  <CheckCircle2 size={96} strokeWidth={1.75} />
                  <p className="mt-4 text-[22px] sm:text-[26px] font-bold tracking-tight my-myanmar">
                    စစ်ဆေးမှု အောင်မြင်ပါသည်
                  </p>
                  <p className="mt-1 text-[14px] sm:text-[15px] font-semibold uppercase tracking-wider text-green-100">
                    All Checks Passed
                  </p>
                </>
              ) : (
                <>
                  <XCircle size={96} strokeWidth={1.75} />
                  <p className="mt-4 text-[22px] sm:text-[26px] font-bold tracking-tight my-myanmar">
                    အမှားများ တွေ့ရှိပါသည်
                  </p>
                  <p className="mt-1 text-[14px] sm:text-[15px] font-semibold uppercase tracking-wider text-red-100">
                    Verification Failed
                  </p>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <input
        id="hdc-file-upload"
        type="file"
        accept=".xlsx,.csv"
        className="sr-only"
        onChange={handleFileUpload}
        disabled={loading}
        ref={fileInputRef}
      />
      {/* Inline Error Banner (replaces browser alert()) */}
      {uploadError && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border border-[#FECACA] border-l-4 border-l-[#DC2626] p-3.5 sm:p-4 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle size={18} className="text-[#DC2626] flex-shrink-0 mt-0.5" />
            <p className="text-[13px] font-medium text-[#7F1D1D] my-myanmar">
              {uploadError}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            aria-label="Dismiss error message"
            className="p-1 text-[#991B1B] hover:bg-[#FEE2E2] transition-colors flex-shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Drag Overlay when Results are already shown */}
      {checkResults && isDragging && (
        <div className="fixed inset-0 z-40 bg-[#111827]/40 flex items-center justify-center p-4 pointer-events-none">
          <div className="bg-white border-2 border-dashed border-[#1E40AF] px-8 py-10 text-center max-w-md w-full">
            <Upload size={32} className="mx-auto text-[#1E40AF] mb-3" />
            <p className="text-[15px] font-semibold text-[#111827] my-myanmar">
              ဖိုင်အသစ်ကို ဤနေရာတွင် ချပါ (Drop to validate new file)
            </p>
            <p className="text-[12px] text-[#4B5563] mt-1">
              Supports .XLSX and .CSV (Max 10MB)
            </p>
          </div>
        </div>
      )}

      {/* Pre-Upload State */}
      {!checkResults && (
        <>
          <section className="bg-white border border-[#E5E7EB]">
            {/* Card Header */}
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#E5E7EB] bg-[#FAFAFA]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center flex-shrink-0">
                  <ClipboardCheck size={16} className="text-[#1E40AF]" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-[15px] sm:text-[16px] font-semibold text-[#111827] my-myanmar leading-snug">
                    Excel ဖိုင် မှန်ကန်မှု စစ်ဆေးရန်{' '}
                    <span className="font-normal text-[#4B5563] font-sans">
                      (Excel File Validator)
                    </span>
                  </h1>
                  <p className="text-[12px] text-[#4B5563] mt-0.5">
                    Validate household Excel or CSV files against TPS database standards
                  </p>
                </div>
              </div>
            </div>

            {/* Dropzone */}
            <div className="p-4 sm:p-5">
              <label
                htmlFor="hdc-file-upload"
                className={`flex flex-col items-center justify-center w-full min-h-[156px] sm:min-h-[172px] border-2 border-dashed cursor-pointer px-4 py-6 text-center transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-[#1E40AF] focus-within:outline-offset-2 ${
                  isDragging
                    ? 'border-[#1E40AF] bg-[#EFF6FF]'
                    : 'border-[#D1D5DB] bg-[#FAFAFA] hover:bg-[#F3F4F6] hover:border-[#9CA3AF]'
                } ${loading ? 'opacity-60 pointer-events-none' : ''}`}
              >
                <div
                  className={`w-12 h-12 flex items-center justify-center border mb-3 transition-colors ${
                    isDragging
                      ? 'bg-white border-[#BFDBFE] text-[#1E40AF]'
                      : 'bg-white border-[#E5E7EB] text-[#4B5563]'
                  }`}
                >
                  {loading ? (
                    <Loader2 size={24} className="animate-spin text-[#1E40AF]" />
                  ) : (
                    <FileSpreadsheet size={24} />
                  )}
                </div>

                {loading ? (
                  <div className="space-y-1">
                    <p className="text-[14px] font-semibold text-[#111827]">
                      Validating {fileName}...
                    </p>
                    <p className="text-[12px] text-[#4B5563] my-myanmar">
                      မြန်မာစာသတ်ပုံ၊ ရက်စွဲနှင့် စံနှုန်းများကို စစ်ဆေးနေပါသည်...
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="text-[14px] sm:text-[15px] font-semibold text-[#111827] my-myanmar">
                      ဖိုင်တင်သွင်းရန် နှိပ်ပါ သို့မဟုတ် ဖိုင်ကို ဆွဲထည့်ပါ
                    </p>
                    <p className="text-[13px] text-[#4B5563] mt-0.5">
                      Click to browse or drag and drop your spreadsheet here
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                      <span className="px-2.5 py-1 bg-white border border-[#E5E7EB] text-[11px] font-mono font-medium text-[#111827]">
                        .XLSX
                      </span>
                      <span className="px-2.5 py-1 bg-white border border-[#E5E7EB] text-[11px] font-mono font-medium text-[#111827]">
                        .CSV
                      </span>
                      <span className="px-2.5 py-1 bg-white border border-[#E5E7EB] text-[11px] font-mono text-[#4B5563]">
                        MAX 10MB
                      </span>
                    </div>
                  </>
                )}
              </label>

              {/* Household Smart Card Policy Toggle */}
              <div className="mt-3 pt-3 border-t border-[#E5E7EB] flex items-center justify-between gap-3">
                <label
                  htmlFor="smart-card-policy-toggle-pre"
                  className="text-[12.5px] text-[#111827] my-myanmar cursor-pointer select-none leading-snug"
                >
                  အိမ်ထောင်စုတစ်စုလျှင် Smart Card အနည်းဆုံး (၁) ဦး မဖြစ်မနေစစ်မည်{' '}
                  <span className="text-[#4B5563] font-sans">
                    (Require ≥1 Smart Card per Household — Strict)
                  </span>
                </label>
                <button
                  id="smart-card-policy-toggle-pre"
                  type="button"
                  role="switch"
                  aria-checked={requireSmartCardPerHousehold}
                  onClick={() => handleToggleSmartCardPolicy(!requireSmartCardPerHousehold)}
                  className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full border transition-colors ${
                    requireSmartCardPerHousehold
                      ? 'bg-[#15803D] border-[#15803D]'
                      : 'bg-[#D1D5DB] border-[#9CA3AF]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                      requireSmartCardPerHousehold ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Tabbed Standards & Column Reference */}
          <StandardsReference />
        </>
      )}

      {/* Results State */}
      {checkResults && (
        <div className="space-y-3">
          <div className="bg-white border border-[#E5E7EB] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <label
              htmlFor="smart-card-policy-toggle-results"
              className="text-[12.5px] text-[#111827] my-myanmar cursor-pointer select-none leading-snug"
            >
              အိမ်ထောင်စုတစ်စုလျှင် Smart Card အနည်းဆုံး (၁) ဦး မဖြစ်မနေစစ်မည်{' '}
              <span className="text-[#4B5563] font-sans">
                (Require ≥1 Smart Card per Household — Strict)
              </span>
            </label>
            <button
              id="smart-card-policy-toggle-results"
              type="button"
              role="switch"
              aria-checked={requireSmartCardPerHousehold}
              onClick={() => handleToggleSmartCardPolicy(!requireSmartCardPerHousehold)}
              className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full border transition-colors ${
                requireSmartCardPerHousehold
                  ? 'bg-[#15803D] border-[#15803D]'
                  : 'bg-[#D1D5DB] border-[#9CA3AF]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                  requireSmartCardPerHousehold ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
          <ValidationResults
            fileName={fileName}
            checkResults={checkResults}
            loading={loading}
            verifiedFileName={
              checkResults.isValid &&
              checkResults.errors.length === 0 &&
              !checkResults.hasMultipleSheets &&
              !checkResults.hasMergedCells &&
              (checkResults.headerAnalysis?.missingStandardHeaders?.length || 0) === 0
                ? buildVerifiedFileName(checkResults, fileName)
                : null
            }
            onDownloadVerified={
              rawSheetData &&
              checkResults.isValid &&
              checkResults.errors.length === 0 &&
              !checkResults.hasMultipleSheets &&
              !checkResults.hasMergedCells &&
              (checkResults.headerAnalysis?.missingStandardHeaders?.length || 0) === 0
                ? () => downloadVerifiedFile(rawSheetData, checkResults, fileName)
                : null
            }
            onDownloadErrorReport={() => exportErrorReport(checkResults, fileName)}
            onReupload={triggerFileSelect}
            onReset={resetChecker}
          />
        </div>
      )}
    </div>
  );
};

export default ExcelChecker;

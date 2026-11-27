import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import {
  FileSpreadsheet,
  Loader2,
  ClipboardCheck,
  AlertCircle,
  X,
  Upload,
} from 'lucide-react';
import {
  deepEnsureUnicode,
  excelToJson,
  processData,
  exportErrorReport,
  playNotificationSound,
} from '../utils/tpsValidation';
import StandardsReference from './StandardsReference';
import ValidationResults from './ValidationResults';

export { deepEnsureUnicode };

const ExcelChecker = ({ soundEnabled = true }) => {
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState(null);
  const [checkResults, setCheckResults] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const processFile = async (file) => {
    if (!file) return;

    const validExtensions = ['.xlsx', '.xls', '.csv'];
    const hasValidExtension = validExtensions.some((ext) =>
      file.name.toLowerCase().endsWith(ext)
    );

    if (!hasValidExtension) {
      setUploadError(
        'ဖိုင်အမျိုးအစား မမှန်ကန်ပါ — Excel (.xlsx, .xls) သို့မဟုတ် CSV (.csv) ဖိုင်ကိုသာ တင်သွင်းပါ။ (Please upload .xlsx, .xls, or .csv)'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setLoading(true);
    setUploadError(null);
    setFileName(file.name);
    setCheckResults(null);

    try {
      let jsonData;
      let sheetNames = [];

      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        const result = Papa.parse(text, { header: false, skipEmptyLines: 'greedy' });
        jsonData = result.data;
      } else {
        const parsed = await excelToJson(file);
        jsonData = parsed.jsonData;
        sheetNames = parsed.sheetNames;
      }

      const results = processData(jsonData, { sheetNames });
      setCheckResults(results);

      if (soundEnabled) {
        const isSuccess = results.errors.length === 0 && results.warnings.length === 0;
        playNotificationSound(isSuccess);
      }
    } catch (err) {
      console.error('File processing error:', err);
      setUploadError(
        err.message ||
          'ဖိုင်ဖတ်ရှုရာတွင် အမှားဖြစ်ပွားပါသည် — ဖိုင်ပုံစံကို စစ်ဆေးပါ။ (Failed to process file. Please check the format.)'
      );
      setFileName(null);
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

  const resetChecker = () => {
    setCheckResults(null);
    setFileName(null);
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
      <input
        id="hdc-file-upload"
        type="file"
        accept=".xlsx,.xls,.csv"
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
              Supports .XLSX, .XLS, and .CSV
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
                        .XLS
                      </span>
                      <span className="px-2.5 py-1 bg-white border border-[#E5E7EB] text-[11px] font-mono font-medium text-[#111827]">
                        .CSV
                      </span>
                    </div>
                  </>
                )}
              </label>
            </div>
          </section>

          {/* Tabbed Standards & Column Reference */}
          <StandardsReference />
        </>
      )}

      {/* Results State */}
      {checkResults && (
        <ValidationResults
          fileName={fileName}
          checkResults={checkResults}
          loading={loading}
          onDownloadErrorReport={() => exportErrorReport(checkResults, fileName)}
          onReupload={triggerFileSelect}
          onReset={resetChecker}
        />
      )}
    </div>
  );
};

export default ExcelChecker;

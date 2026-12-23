import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Users,
  Home,
  MapPin,
  CreditCard,
} from 'lucide-react';

const FileIntegritySummary = ({
  fileSummary,
  duplicateTaangLandIds = [],
  onSelectFieldFilter,
}) => {
  if (!fileSummary) return null;

  const fs = fileSummary;
  const hhMismatch = fs.uniqueHouseholds !== fs.headCount;
  const hasMissingSeq = fs.missingSequenceNumbers && fs.missingSequenceNumbers.length > 0;
  const multiDist = fs.uniqueDistricts && fs.uniqueDistricts.length > 1;
  const multiTwn = fs.uniqueTownships && fs.uniqueTownships.length > 1;
  const hasBlankOccupation = (fs.blankOccupationCount || 0) > 0;
  const hasMissingBothParents = (fs.missingBothParentsCount || 0) > 0;
  const hasOccupationIssues = (fs.occupationWarningCount || 0) > 0;
  const hasFormulaErrors = (fs.formulaErrorCount || 0) > 0;
  const hasDupPrevIds = (fs.duplicatePreviousIdCount || 0) > 0;
  const hasDupPersons = (fs.duplicatePersonCount || 0) > 0;

  const dupCount = fs.duplicateTaangLandIdCount ?? duplicateTaangLandIds.length;
  const dupRowsCount =
    fs.duplicateTaangLandIdRowsCount ??
    duplicateTaangLandIds.reduce((sum, g) => sum + g.count, 0);
  const hasDupTlid = dupCount > 0;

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

      {(hasMissingSeq ||
        multiDist ||
        multiTwn ||
        hasBlankOccupation ||
        hasMissingBothParents ||
        hasOccupationIssues ||
        hasFormulaErrors ||
        hasDupPrevIds ||
        hasDupPersons) && (
        <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px]">
          {hasDupPrevIds && (
            <button
              type="button"
              onClick={() => onSelectFieldFilter('ယခင်အမှတ်စဉ်')}
              className="px-2 py-0.5 text-[11px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] my-myanmar transition-colors"
            >
              ယခင်အမှတ်စဉ် ထပ်နေမှု: <span className="font-mono font-semibold">{fs.duplicatePreviousIdCount}</span> ({fs.duplicatePreviousIdRowsCount} ကြောင်း)
            </button>
          )}
          {hasDupPersons && (
            <button
              type="button"
              onClick={() => onSelectFieldFilter('လူပုဂ္ဂိုလ် ထပ်နေမှု')}
              className="px-2 py-0.5 text-[11px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] my-myanmar transition-colors"
            >
              လူပုဂ္ဂိုလ် ထပ်နေမှု: <span className="font-mono font-semibold">{fs.duplicatePersonCount}</span> ({fs.duplicatePersonRowsCount} ကြောင်း)
            </button>
          )}
          {hasFormulaErrors && (
            <button
              type="button"
              onClick={() => onSelectFieldFilter('Excel ဖော်မြူလာ အမှား (Formula Error)')}
              className="px-2 py-0.5 text-[11px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] my-myanmar transition-colors"
            >
              Excel ဖော်မြူလာ အမှား: <span className="font-mono font-semibold">{fs.formulaErrorCount}</span>
            </button>
          )}
          {hasMissingBothParents && (
            <button
              type="button"
              onClick={() => onSelectFieldFilter('အဖေ / အမေအမည်')}
              className="px-2 py-0.5 text-[11px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] my-myanmar transition-colors"
            >
              အဖေ/အမေ နှစ်ဦးလုံးဗလာ: <span className="font-mono font-semibold">{fs.missingBothParentsCount}</span>
            </button>
          )}
          {hasOccupationIssues && (
            <button
              type="button"
              onClick={() => onSelectFieldFilter('အလုပ်အကိုင် စာလုံးပေါင်း')}
              className="px-2 py-0.5 text-[11px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] my-myanmar transition-colors"
            >
              အလုပ်အကိုင် စာလုံးပေါင်း: <span className="font-mono font-semibold">{fs.occupationWarningCount}</span>
            </button>
          )}
          {hasBlankOccupation && (
            <button
              type="button"
              onClick={() => onSelectFieldFilter('အလုပ်အကိုင် (ဗလာ)')}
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
};

export default FileIntegritySummary;

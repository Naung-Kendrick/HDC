import React from 'react';

export const isFileLevelRow = (rowNumber) =>
  rowNumber === 0 ||
  rowNumber === '0' ||
  rowNumber === 'File' ||
  rowNumber === null ||
  rowNumber === undefined;

export const getVisibleIssues = (err) => {
  const missing = new Set(err.missingFields || []);
  return (err.spellingIssues || []).filter((issue) => {
    if (!issue.value && missing.has(issue.field)) {
      return false;
    }
    return true;
  });
};

const ErrorsTable = ({ rows }) => (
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
          {rows.map((err) => {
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
      {rows.map((err) => {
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
                  <li key={i} className="border-l-2 border-[#DC2626] pl-2.5 text-[12px]">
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
);

export default ErrorsTable;

import React, { useMemo, useState } from 'react';
import { CreditCard, Search, X } from 'lucide-react';

const DuplicateTaangLandIdPanel = ({ duplicateTaangLandIds = [] }) => {
  const [dupTlidSearch, setDupTlidSearch] = useState('');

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

  if (duplicateTaangLandIds.length === 0) return null;

  return (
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
  );
};

export default DuplicateTaangLandIdPanel;

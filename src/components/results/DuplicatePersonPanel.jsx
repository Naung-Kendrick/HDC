import React, { useMemo, useState } from 'react';
import { Users, Search, X } from 'lucide-react';

const DuplicatePersonPanel = ({ duplicatePersons = [] }) => {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return duplicatePersons;
    return duplicatePersons.filter(
      (group) =>
        (group.name || '').toLowerCase().includes(q) ||
        (group.dob || '').toLowerCase().includes(q) ||
        (group.parentName || '').toLowerCase().includes(q) ||
        group.occurrences.some(
          (occ) =>
            String(occ.rowNumber).includes(q) ||
            (occ.householdNo || '').toLowerCase().includes(q) ||
            (occ.fathersName || '').toLowerCase().includes(q) ||
            (occ.mothersName || '').toLowerCase().includes(q)
        )
    );
  }, [duplicatePersons, search]);

  if (duplicatePersons.length === 0) return null;

  return (
    <div className="bg-white border border-[#FECACA]">
      <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <Users size={18} className="text-[#DC2626] flex-shrink-0 mt-0.5 sm:mt-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[13.5px] font-semibold text-[#7F1D1D] my-myanmar">
                Duplicate Person Finder (လူပုဂ္ဂိုလ် ထပ်နေသူများ — အမည် + မွေးသက္ကရာဇ် + မိဘအမည်)
              </h3>
              <span className="text-[11px] font-mono font-semibold bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] px-2 py-0.5 tabular-nums">
                {duplicatePersons.length} groups ·{' '}
                {duplicatePersons.reduce((sum, g) => sum + g.count, 0)} rows
              </span>
            </div>
            <p className="text-[12px] text-[#991B1B] my-myanmar mt-0.5">
              အမည်၊ မွေးသက္ကရာဇ် နှင့် အဖေ/အမေအမည် တူညီ၍ ထပ်မံထည့်သွင်းမိသူများကို အုပ်စုလိုက် ပြသထားပါသည်။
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
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && search) setSearch('');
            }}
            placeholder="Search name, parent, household..."
            aria-label="Filter duplicate persons"
            className="w-full pl-8 pr-7 py-1.5 text-[12.5px] bg-white border border-[#FECACA] text-[#111827] placeholder-[#6B7280] focus:border-[#DC2626] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear duplicate person search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#6B7280] hover:text-[#111827]"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6 text-center text-[13px] text-[#4B5563]">
          No matching duplicate person records found.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB]">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                  တူညီသူ (Person Identity)
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-[#111827] w-24 whitespace-nowrap">
                  Excel Row #
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                  အိမ်ထောင်စုနံပါတ်
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                  တော်စပ်ပုံ
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                  အဖေရဲ့အမည်
                </th>
                <th className="px-3.5 py-2.5 font-semibold text-[#111827] whitespace-nowrap">
                  အမေရဲ့အမည်
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filtered.map((group) =>
                group.occurrences.map((occ, occIdx) => (
                  <tr
                    key={`${group.key}-${occ.rowNumber}-${occIdx}`}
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
                          <span className="font-semibold text-[#991B1B] my-myanmar">
                            {group.name}
                          </span>
                          <span className="inline-block px-1.5 py-0.5 text-[11px] font-mono font-semibold bg-[#DC2626] text-white tabular-nums">
                            {group.count}x
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[#7F1D1D] my-myanmar mt-0.5 tabular-nums">
                          မွေးသက္ကရာဇ်: {group.dob || '—'}
                        </div>
                        <div className="text-[11px] text-[#991B1B] my-myanmar mt-0.5">
                          {group.matchType === 'mother'
                            ? `အမေအမည်တူ (${group.parentName})`
                            : `အဖေအမည်တူ (${group.parentName})`}
                        </div>
                      </td>
                    )}
                    <td className="px-3.5 py-2 font-mono font-semibold text-[#B91C1C] tabular-nums">
                      #{occ.rowNumber}
                    </td>
                    <td className="px-3.5 py-2 my-myanmar text-[#111827]">
                      {occ.householdNo}
                    </td>
                    <td className="px-3.5 py-2 my-myanmar text-[#4B5563]">
                      {occ.relationship || '—'}
                    </td>
                    <td className="px-3.5 py-2 my-myanmar text-[#111827]">
                      {occ.fathersName || <span className="text-[#9CA3AF]">—</span>}
                    </td>
                    <td className="px-3.5 py-2 my-myanmar text-[#111827]">
                      {occ.mothersName || <span className="text-[#9CA3AF]">—</span>}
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

export default DuplicatePersonPanel;

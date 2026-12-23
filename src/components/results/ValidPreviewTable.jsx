import React from 'react';

const ValidPreviewTable = ({ rows }) => (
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
          {rows.map((row, idx) => (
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
      {rows.map((row, idx) => (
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
);

export default ValidPreviewTable;

import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  FileCheck,
  LayoutGrid,
  FileText,
  Search,
  X,
  Download,
  Table2,
} from 'lucide-react';
import {
  FILE_REQUIREMENTS,
  DO_RULES,
  DONT_RULES,
  FIELD_CHECKLIST,
  TPS_STANDARD_GROUPS,
  EXPECTED_COLUMNS_SPEC,
} from '../data/tpsStandards';
import {
  downloadSampleTemplate,
  arabicToMyanmarDigits,
} from '../utils/tpsValidation';

const StandardsReference = ({ compact = false }) => {
  const [activeTab, setActiveTab] = useState('checklist');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return TPS_STANDARD_GROUPS;
    return TPS_STANDARD_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.text.toLowerCase().includes(q) ||
          String(item.num) === q ||
          group.titleMm.toLowerCase().includes(q) ||
          group.titleEn.toLowerCase().includes(q)
      ),
    })).filter((group) => group.items.length > 0);
  }, [searchQuery]);

  const totalStandardsCount = useMemo(
    () => TPS_STANDARD_GROUPS.reduce((acc, g) => acc + g.items.length, 0),
    []
  );
  const totalStandardsMm = arabicToMyanmarDigits(totalStandardsCount);

  const tabs = [
    {
      id: 'checklist',
      labelMm: 'လိုအပ်ချက်များနှင့် လုပ်ရန်/ရှောင်ရန်',
      labelEn: 'Checklist & Rules',
      icon: LayoutGrid,
    },
    {
      id: 'standards',
      labelMm: `TPS စံနှုန်း ${totalStandardsMm} ချက်`,
      labelEn: `${totalStandardsCount} Standards`,
      icon: FileText,
    },
    {
      id: 'columns',
      labelMm: 'Excel ကော်လံ ၁၈ ခု',
      labelEn: '18 Columns',
      icon: Table2,
    },
  ];

  return (
    <div className="bg-white border border-[#E5E7EB]">
      {/* Tab Bar */}
      <div className="border-b border-[#E5E7EB] bg-[#FAFAFA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 sm:px-4 pt-2.5 sm:pt-0">
        <div
          role="tablist"
          aria-label="TPS Standards Reference"
          className="flex flex-wrap sm:flex-nowrap -mb-px gap-1"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3 py-2.5 text-left border-b-2 transition-colors active:scale-[0.99] ${
                  isActive
                    ? 'border-[#1E40AF] text-[#111827] bg-white font-semibold'
                    : 'border-transparent text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] font-medium'
                }`}
              >
                <Icon
                  size={15}
                  className={isActive ? 'text-[#1E40AF] flex-shrink-0' : 'text-[#6B7280] flex-shrink-0'}
                />
                <span className="text-[12px] sm:text-[13px] leading-tight">
                  <span className="my-myanmar">{tab.labelMm}</span>
                  {!compact && (
                    <span className="hidden lg:inline text-[11px] text-[#6B7280] font-normal ml-1.5">
                      ({tab.labelEn})
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div className="pb-2 sm:pb-0 flex items-center justify-end">
          <button
            type="button"
            onClick={downloadSampleTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#D1D5DB] hover:bg-[#F3F4F6] text-[#111827] text-[12px] font-medium transition-colors active:scale-[0.98]"
          >
            <Download size={14} className="text-[#1E40AF]" />
            <span>Sample Template (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-4 sm:p-5">
        {activeTab === 'checklist' && (
          <div className="space-y-4">
            {/* Format Quick-Reference Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 bg-[#FAFAFA] border border-[#E5E7EB] p-3">
              <div>
                <p className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider">Household No.</p>
                <p className="text-[13px] font-medium text-[#111827] my-myanmar mt-0.5">ကောင်းတပ်-၁</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider">Date of Birth</p>
                <p className="text-[13px] font-medium text-[#111827] my-myanmar mt-0.5">၁၅.၀၆.၁၉၈၅</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider">Ta&apos;ang Land ID</p>
                <p className="text-[12px] font-mono font-medium text-[#111827] mt-0.5">No - 01001412000123456</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider">Previous ID (NRC)</p>
                <p className="text-[13px] font-medium text-[#111827] my-myanmar mt-0.5">၁၃/နမတ(နိုင်)၀၅၀၉၈၃</p>
              </div>
            </div>

            {/* Row 1: File Requirements + Required Fields */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* File Requirements */}
              <section className="border border-[#E5E7EB] bg-white">
                <div className="border-b border-[#E5E7EB] px-4 py-3 bg-[#FAFAFA] flex items-center gap-2.5">
                  <FileCheck size={16} className="text-[#1E40AF] flex-shrink-0" />
                  <h3 className="text-[13px] sm:text-[14px] font-semibold text-[#111827]">
                    ဖိုင် လိုအပ်ချက်များ <span className="text-[#4B5563] font-normal">(File Requirements)</span>
                  </h3>
                </div>
                <ul className="p-4 space-y-2.5 text-[13px] text-[#111827]">
                  {FILE_REQUIREMENTS.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="inline-flex items-center justify-center w-5 h-5 text-[11px] font-mono font-semibold bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] flex-shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="my-myanmar font-medium text-[#111827]">{req.mm}</p>
                        <p className="text-[12px] text-[#4B5563]">{req.en}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Required & Conditional Fields */}
              <section className="border border-[#E5E7EB] bg-white">
                <div className="border-b border-[#E5E7EB] px-4 py-3 bg-[#FAFAFA] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <LayoutGrid size={16} className="text-[#1E40AF] flex-shrink-0" />
                    <h3 className="text-[13px] sm:text-[14px] font-semibold text-[#111827]">
                      မဖြစ်မနေဖြည့်သွင်းရန် <span className="text-[#4B5563] font-normal">(Required Fields)</span>
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-[#4B5563]">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 bg-[#DC2626] inline-block" /> Required
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 bg-[#1E40AF] inline-block" /> Conditional
                    </span>
                  </div>
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FIELD_CHECKLIST.map((field, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 border border-[#E5E7EB] bg-[#FAFAFA] ${
                        field.level === 'conditional' ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span
                          className={`w-2 h-2 flex-shrink-0 mt-1.5 ${
                            field.level === 'required' ? 'bg-[#DC2626]' : 'bg-[#1E40AF]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[#111827] my-myanmar leading-snug">
                            {field.mm}{' '}
                            <span className="text-[12px] text-[#4B5563] font-normal font-sans">
                              ({field.en})
                            </span>
                          </div>
                          <div className="text-[11px] text-[#4B5563] mt-0.5 font-mono break-words">
                            Ex: {field.example}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Row 2: Do / Don't Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* DO */}
              <section className="border border-[#BBF7D0] bg-[#F0FDF4]/50">
                <div className="border-b border-[#BBF7D0] px-4 py-3 bg-[#F0FDF4] flex items-center gap-2.5">
                  <CheckCircle2 size={16} className="text-[#15803D] flex-shrink-0" />
                  <h3 className="text-[13px] sm:text-[14px] font-semibold text-[#14532D]">
                    လုပ်ရန် <span className="font-normal text-[#166534]">(Do)</span>
                  </h3>
                </div>
                <ul className="p-4 space-y-2.5 text-[13px]">
                  {DO_RULES.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2 size={15} className="text-[#16A34A] flex-shrink-0 mt-1" />
                      <div>
                        <p className="my-myanmar font-medium text-[#111827] leading-relaxed">{rule.mm}</p>
                        <p className="text-[12px] text-[#4B5563]">{rule.en}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              {/* DON'T */}
              <section className="border border-[#FECACA] bg-[#FEF2F2]/50">
                <div className="border-b border-[#FECACA] px-4 py-3 bg-[#FEF2F2] flex items-center gap-2.5">
                  <XCircle size={16} className="text-[#B91C1C] flex-shrink-0" />
                  <h3 className="text-[13px] sm:text-[14px] font-semibold text-[#7F1D1D]">
                    ရှောင်ရန် <span className="font-normal text-[#991B1B]">(Don&apos;t)</span>
                  </h3>
                </div>
                <ul className="p-4 space-y-2.5 text-[13px]">
                  {DONT_RULES.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <XCircle size={15} className="text-[#DC2626] flex-shrink-0 mt-1" />
                      <div>
                        <p className="my-myanmar font-medium text-[#111827] leading-relaxed">{rule.mm}</p>
                        <p className="text-[12px] text-[#4B5563]">{rule.en}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'standards' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
              <div>
                <h3 className="text-[14px] font-semibold text-[#111827] my-myanmar">
                  TA&apos;ANG POPULATION SYSTEM DATABASE စံနှုန်းများ ({totalStandardsMm} ချက်)
                </h3>
                <p className="text-[12px] text-[#4B5563]">
                  Showing{' '}
                  <span className="font-mono font-semibold text-[#111827]">
                    {filteredGroups.reduce((acc, g) => acc + g.items.length, 0)}
                  </span>{' '}
                  of {totalStandardsCount} rules grouped by category
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && searchQuery) setSearchQuery('');
                  }}
                  placeholder="Search rule # or keyword..."
                  aria-label="Search TPS 23 standards"
                  className="w-full pl-9 pr-8 py-2 text-[13px] bg-white border border-[#D1D5DB] text-[#111827] placeholder-[#6B7280] focus:border-[#1E40AF] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear standards search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#111827]"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {filteredGroups.length === 0 ? (
              <div className="py-10 text-center border border-[#E5E7EB] bg-[#FAFAFA]">
                <p className="text-[13px] font-medium text-[#111827]">
                  No standards match &ldquo;{searchQuery}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-2 text-[12px] font-medium text-[#1E40AF] hover:underline"
                >
                  Reset search
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredGroups.map((group) => (
                  <section key={group.id} className="border border-[#E5E7EB]">
                    <div className="bg-[#FAFAFA] border-b border-[#E5E7EB] px-4 py-2.5 flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-[13px] sm:text-[14px] font-semibold text-[#111827] my-myanmar">
                        {group.titleMm}
                      </h4>
                      <span className="text-[12px] text-[#4B5563]">{group.titleEn}</span>
                    </div>
                    <ol className="divide-y divide-[#E5E7EB]">
                      {group.items.map((item) => (
                        <li
                          key={item.num}
                          className="px-4 py-3 flex items-start gap-3 text-[13px] text-[#111827] hover:bg-[#FAFAFA] transition-colors"
                        >
                          <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 text-[12px] font-mono font-semibold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] flex-shrink-0 mt-0.5">
                            {item.num}
                          </span>
                          <span className="my-myanmar leading-relaxed">{item.text}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'columns' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
              <div>
                <h3 className="text-[14px] font-semibold text-[#111827]">
                  Expected Excel / CSV Column Headers (Row 1)
                </h3>
                <p className="text-[12px] text-[#4B5563]">
                  The first row of your sheet must match these exact column names. Download the sample template to start cleanly.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#E5E7EB]">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F3F4F6] border-b border-[#E5E7EB]">
                  <tr>
                    <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827] w-10">#</th>
                    <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">
                      Exact Excel Header
                    </th>
                    <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">
                      မြန်မာအမည် (Field)
                    </th>
                    <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">Status</th>
                    <th className="px-3 py-2.5 text-[12px] font-semibold text-[#111827]">
                      Format Example
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                  {EXPECTED_COLUMNS_SPEC.map((col, idx) => (
                    <tr key={col.header} className="hover:bg-[#FAFAFA]">
                      <td className="px-3 py-2.5 font-mono text-[12px] text-[#6B7280] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[12px] font-medium text-[#111827]">
                        {col.header}
                      </td>
                      <td className="px-3 py-2.5 my-myanmar text-[#111827]">{col.mm}</td>
                      <td className="px-3 py-2.5">
                        {col.required ? (
                          <span className="inline-block px-2 py-0.5 text-[11px] font-medium bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                            Required
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 text-[11px] font-medium bg-[#F3F4F6] text-[#4B5563] border border-[#E5E7EB]">
                            Optional
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 my-myanmar text-[12px] text-[#4B5563]">
                        {col.example}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StandardsReference;

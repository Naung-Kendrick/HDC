import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, Volume2, VolumeX, Info, X } from 'lucide-react';
import ExcelChecker from './components/ExcelChecker';
import StandardsReference from './components/StandardsReference';

function App() {
  const [standardsOpen, setStandardsOpen] = useState(false);
  const closeDrawerBtnRef = useRef(null);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('hdc_sound_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('hdc_sound_enabled', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!standardsOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeDrawerBtnRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setStandardsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [standardsOpen]);

  return (
    <div className="min-h-screen w-full bg-[#F8F9FA] text-[#111827] flex flex-col">
      {/* Top Institutional Utility Header */}
      <header className="bg-white border-b border-[#E5E7EB] sticky top-0 z-30">
        <div className="w-full mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3 max-w-[1440px]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/web_logo.png"
              alt="TLFUG Immigration Logo"
              className="h-9 sm:h-10 w-9 sm:w-10 object-contain flex-shrink-0"
            />
            <div className="border-l border-[#E5E7EB] pl-3 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14px] sm:text-[15px] font-bold text-[#111827] tracking-wide uppercase leading-none">
                  HDC
                </span>
                <span className="text-[10px] font-mono font-medium text-[#4B5563] bg-[#F3F4F6] border border-[#E5E7EB] px-1.5 py-0.5 leading-none">
                  v1.0
                </span>
              </div>
              <p className="text-[11px] sm:text-[12px] text-[#4B5563] truncate mt-0.5">
                Ta&apos;ang Household Database Checker
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute notification sounds' : 'Unmute notification sounds'}
              title={soundEnabled ? 'Sound On' : 'Sound Muted'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-[#F3F4F6] text-[#4B5563] hover:text-[#111827] border border-[#D1D5DB] text-[12px] font-medium transition-colors"
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={() => setStandardsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#F3F4F6] text-[#111827] border border-[#D1D5DB] text-[12px] font-medium transition-colors"
            >
              <BookOpen size={15} className="text-[#1E40AF]" />
              <span className="my-myanmar">စံနှုန်းများ</span>
              <span className="hidden sm:inline text-[#4B5563]">(Standards)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 max-w-[1440px]">
        {/* Operational Notice */}
        <div className="mb-4 sm:mb-5 bg-white border border-[#BFDBFE] border-l-4 border-l-[#1E40AF] px-3.5 py-2.5 flex items-start gap-2.5">
          <Info size={16} className="text-[#1E40AF] flex-shrink-0 mt-1" />
          <p className="text-[12px] sm:text-[13px] text-[#111827] my-myanmar leading-relaxed">
            အိမ်ထောင်စုများ database ထဲ မသွင်းရသေးမီ သတ်မှတ်ထားသော စံနှုန်းများ (Excel standard frame) အတိုင်း မှန်မှန်ကန်ကန်ရောက်ရှိစေရန် စစ်ဆေးခြင်းအတွက် အသုံးပြုသော Software ဖြစ်ပါသည်။ အသုံးမပြုမီ လိုက်နာရမည့်အချက်များကို သေချာစွာ ဖတ်ရှုလိုက်နာပါ။
          </p>
        </div>

        <ExcelChecker soundEnabled={soundEnabled} />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-[#E5E7EB] mt-auto">
        <div className="w-full mx-auto px-4 sm:px-6 lg:px-8 py-3.5 max-w-[1440px] flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px]">
          <p className="text-[#6B7280]">
            Ta&apos;ang Population System (TPS) Pre-Import Validator
          </p>
          <p className="text-[#4B5563]">
            Designed &amp; Developed by{' '}
            <span className="font-semibold text-[#111827]">Mai Naung Naung</span> &amp;{' '}
            <span className="font-semibold text-[#111827]">Mai Nay Lin</span>
          </p>
        </div>
      </footer>

      {/* Standards Reference Slide-Over Drawer (Accessible Anytime) */}
      {standardsOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#111827]/40"
          role="dialog"
          aria-modal="true"
          aria-label="TPS Standards and Guidelines"
          onClick={() => setStandardsOpen(false)}
        >
          <div
            className="w-full max-w-4xl bg-[#F8F9FA] h-full overflow-y-auto border-l border-[#E5E7EB] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white border-b border-[#E5E7EB] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#111827] my-myanmar">
                  TPS စံနှုန်းများနှင့် လမ်းညွှန်ချက်များ (Standards Guide)
                </h2>
                <p className="text-[12px] text-[#4B5563]">
                  Reference rules, required fields, and expected Excel column names
                </p>
              </div>
              <button
                ref={closeDrawerBtnRef}
                type="button"
                onClick={() => setStandardsOpen(false)}
                aria-label="Close standards guide"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#F3F4F6] border border-[#D1D5DB] text-[#111827] text-[12px] font-medium"
              >
                <X size={15} />
                <span>Close</span>
              </button>
            </div>
            <div className="p-4 sm:p-6">
              <StandardsReference compact />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

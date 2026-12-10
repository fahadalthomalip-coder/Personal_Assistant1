import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Database,
  Languages,
  LogIn,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { DepartmentPortal, Language } from '../types/system.ts';
import type { StaffDirectoryResponse } from '../api/client.ts';

interface StaffLoginViewProps {
  lang: Language;
  brandTitle: string;
  directory: StaffDirectoryResponse;
  authError: string;
  signingIn: boolean;
  onToggleLang: () => void;
  onLogin: (employeeName: string, department: DepartmentPortal) => Promise<void>;
}

const DEPARTMENT_OPTIONS: Array<{
  id: DepartmentPortal;
  arTitle: string;
  enTitle: string;
  arDesc: string;
  enDesc: string;
}> = [
  {
    id: 'reservations',
    arTitle: 'قسم الحجوزات',
    enTitle: 'Reservations',
    arDesc: 'إدارة الطلبات، الغرف، الباقات، وتقارير OPERA',
    enDesc: 'Bookings, rooms, honeymoon & OPERA reports',
  },
  {
    id: 'sales',
    arTitle: 'قسم المبيعات',
    enTitle: 'Sales',
    arDesc: 'القاعات والمؤتمرات، المحوّلات، وأسعار الطائف',
    enDesc: 'Meetings, events, transfers & Taif market rates',
  },
  {
    id: 'executive',
    arTitle: 'الإدارة التنفيذية',
    enTitle: 'Executive',
    arDesc: 'الإشراف الشامل، التقرير المجمّع، والمؤشرات',
    enDesc: 'Full property oversight, KPIs & executive review',
  },
];

export function StaffLoginView({
  lang,
  brandTitle,
  directory,
  authError,
  signingIn,
  onToggleLang,
  onLogin,
}: StaffLoginViewProps) {
  const [department, setDepartment] = useState<DepartmentPortal>('reservations');

  const departmentStaff = useMemo(() => {
    if (department === 'reservations') return directory.reservationsStaff;
    if (department === 'sales') return directory.salesStaff;
    return directory.executiveStaff;
  }, [department, directory]);

  const [selectedOption, setSelectedOption] = useState<string>(
    departmentStaff[0] || '__custom__'
  );
  const [customName, setCustomName] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (departmentStaff.length > 0) {
      setSelectedOption(departmentStaff[0]);
    } else {
      setSelectedOption('__custom__');
    }
    setCustomName('');
    setLocalError('');
  }, [department, departmentStaff]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    const finalName =
      selectedOption === '__custom__' ? customName.trim() : selectedOption.trim();

    if (!finalName || finalName.length < 2) {
      setLocalError(
        lang === 'ar'
          ? 'يرجى اختيار اسم الموظف أو كتابته للمتابعة.'
          : 'Please select or enter an employee name to continue.'
      );
      return;
    }

    try {
      await onLogin(finalName, department);
    } catch {
      // Error surfaced via authError
    }
  };

  const displayError = localError || authError;

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#CFCBC4] flex items-center justify-center p-4 sm:p-6">
      <div className="fixed inset-0 z-0 pointer-events-none">
        <img
          src="/src/assets/images/botanical_wall_backdrop_1796823901426.jpg"
          alt="خلفية معمارية هادئة"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-[1.03] blur-[3px]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/30 to-black/50" />
      </div>

      <div className="relative z-10 w-full max-w-xl rounded-[30px] bg-white/95 backdrop-blur-md p-6 sm:p-8 shadow-2xl border border-white/70 text-slate-900 space-y-6">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#13D185]/20 text-emerald-800 flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                {brandTitle}
              </h1>
              <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                <Database className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {lang === 'ar'
                    ? 'دخول مباشر للموظفين مع حفظ كامل لقاعدة البيانات'
                    : 'Direct staff access with persistent database storage'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer shrink-0"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Step 1: Select Department */}
          <div className="space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Briefcase className="w-4 h-4 text-emerald-700" />
              <span>{lang === 'ar' ? '1. اختر القسم' : '1. Select Department'}</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DEPARTMENT_OPTIONS.map((opt) => {
                const active = department === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDepartment(opt.id)}
                    className={`p-3.5 rounded-2xl border text-start transition-all cursor-pointer space-y-1 ${
                      active
                        ? 'bg-slate-900 border-slate-900 text-white shadow-md'
                        : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-display text-sm font-bold">
                      {lang === 'ar' ? opt.arTitle : opt.enTitle}
                    </div>
                    <p
                      className={`text-[11px] leading-snug ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {lang === 'ar' ? opt.arDesc : opt.enDesc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Select Employee Name */}
          <div className="space-y-2.5">
            <label
              htmlFor="employee-select"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
            >
              <UserCheck className="w-4 h-4 text-emerald-700" />
              <span>{lang === 'ar' ? '2. اختر اسم الموظف' : '2. Select Employee Name'}</span>
            </label>

            <select
              id="employee-select"
              value={selectedOption}
              onChange={(e) => setSelectedOption(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-white text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {departmentStaff.map((staffName) => (
                <option key={staffName} value={staffName}>
                  {staffName}
                </option>
              ))}
              <option value="__custom__">
                {lang === 'ar'
                  ? '+ إدخال اسم موظف آخر...'
                  : '+ Enter another employee name...'}
              </option>
            </select>

            {selectedOption === '__custom__' && (
              <div className="pt-1">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  maxLength={120}
                  placeholder={
                    lang === 'ar'
                      ? 'اكتب اسم الموظف الكامل...'
                      : 'Type full employee name...'
                  }
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}
          </div>

          {displayError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs leading-relaxed">
              {displayError}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={signingIn}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-2xl bg-[#13D185] hover:brightness-95 disabled:opacity-60 text-slate-950 text-sm font-bold shadow-lg transition-all cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {signingIn
                ? lang === 'ar'
                  ? 'جاري تسجيل الدخول وتحميل قاعدة البيانات...'
                  : 'Signing in & loading database...'
                : lang === 'ar'
                  ? 'تسجيل الدخول والدخول للنظام'
                  : 'Sign In & Open Workspace'}
            </span>
          </button>

          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>
              {lang === 'ar'
                ? 'جميع الحجوزات والمبيعات والتقارير تُحفظ تلقائياً في قاعدة البيانات'
                : 'All opportunities, sales & OPERA reports remain saved in the database'}
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}

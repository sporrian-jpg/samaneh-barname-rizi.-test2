import React, { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { toPersianDigits } from '../utils/formatters';
import { COMPANIES } from '../types';

export const StatsOverview: React.FC = () => {
  const { positions, currentUser } = useApp();

  const stats = useMemo(() => {
    const scopedCompany = currentUser.role === 'manager' && currentUser.company
      ? currentUser.company
      : null;

    let total = 0;
    let occupied = 0;
    let vacant = 0;
    let blocked = 0;
    let withActiveRequest = 0;

    for (let i = 0; i < positions.length; i += 1) {
      const p = positions[i];
      if (scopedCompany && p.company !== scopedCompany) continue;
      total += 1;
      if (p.occupancyStatus === 'دارای شاغل') occupied += 1;
      else if (p.occupancyStatus === 'بلاتصدی') vacant += 1;
      if (p.isOrgStructureBlocked) blocked += 1;
      if (p.requestStatus !== 'بدون درخواست') withActiveRequest += 1;
    }

    const occupiedRate = total > 0 ? Math.round((occupied / total) * 100) : 0;
    const vacancyRate = total > 0 ? Math.round((vacant / total) * 100) : 0;

    return {
      total,
      occupied,
      vacant,
      blocked,
      withActiveRequest,
      occupiedRate,
      vacancyRate
    };
  }, [positions, currentUser.role, currentUser.company]);

  const entityTitle = currentUser.role === 'manager' && currentUser.company
    ? COMPANIES[currentUser.company].name
    : 'چهار شرکت اصلی و ستاد وزارت نفت';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-l from-slate-900 to-slate-800 text-white px-4 py-2.5 rounded-xl border border-slate-700 shadow-sm">
      <div className="flex items-center gap-2 text-xs sm:text-sm">
        <span className="font-bold text-amber-300">{entityTitle}</span>
      </div>
      <div className="text-xs text-slate-300 flex items-center flex-wrap gap-3">
        <span>کل سمت‌ها: <strong className="text-blue-300 font-vazir-fd font-bold">{toPersianDigits(stats.total)}</strong></span>
        <span>دارای شاغل: <strong className="text-emerald-400 font-vazir-fd font-bold">{toPersianDigits(stats.occupied)} ({toPersianDigits(stats.occupiedRate)}٪)</strong></span>
        <span>بلاتصدی: <strong className="text-rose-400 font-vazir-fd font-bold">{toPersianDigits(stats.vacant)} ({toPersianDigits(stats.vacancyRate)}٪)</strong></span>
        <span>بلوکه ساختار: <strong className="text-rose-400 font-vazir-fd font-bold">{toPersianDigits(stats.blocked)}</strong></span>
        <span>درخواست‌های فعال جذب: <strong className="text-amber-400 font-vazir-fd font-bold">{toPersianDigits(stats.withActiveRequest)}</strong></span>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  BarChart3,
  Briefcase,
  ChevronLeft,
  Scale,
  Sparkles
} from 'lucide-react';
import { ActiveViewMode } from './Header';
import capRecruitmentImg from '../assets/images/cap_recruitment_oil_1797671284973.jpg';
import capDashboardImg from '../assets/images/cap_workforce_dashboard_1797671285275.jpg';
import capReportImg from '../assets/images/cap_analytical_report_1797671287535.jpg';
import capBalanceImg from '../assets/images/cap_skill_org_fit_1797671916190.jpg';

interface CapabilityItem {
  id: string;
  category: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  image: string;
  imageAlt: string;
  imageClassName?: string;
  onSelect: () => void;
  deputyOnly?: boolean;
}

interface HomeCapabilitiesSectionProps {
  isDeputy: boolean;
  onSelectView: (view: ActiveViewMode) => void;
}

export const HomeCapabilitiesSection: React.FC<HomeCapabilitiesSectionProps> = ({
  isDeputy,
  onSelectView
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const allCapabilities: CapabilityItem[] = [
    {
      id: 'positions',
      category: 'جذب و ساختار',
      title: 'برنامه‌های جذب و تامین نیروی انسانی',
      description: 'مدیریت سمت‌های بلاتصدی و شاغل، فیلتر ۵ سطح سازمانی و پیگیری درخواست‌ها',
      icon: Briefcase,
      image: capRecruitmentImg,
      imageAlt: 'همکاری متخصصان منابع انسانی و مهندسان صنعت نفت در برنامه‌های جذب و تامین نیرو',
      imageClassName: 'object-cover object-left scale-[1.22] origin-left group-hover:scale-[1.26]',
      onSelect: () => onSelectView('positions')
    },
    {
      id: 'analytics',
      category: 'تحلیل و پایش',
      title: isDeputy ? 'داشبورد سازمان و نیروی انسانی' : 'داشبورد تحلیلی جذب',
      description: 'شاخص‌های کلیدی وضعیت تصدی، بازنشستگی، تحصیلات و ترکیب نیروی انسانی',
      icon: Sparkles,
      image: capDashboardImg,
      imageAlt: 'مرکز پایش و داشبورد تحلیلی وضعیت سازمان و نیروی انسانی صنعت نفت',
      onSelect: () => onSelectView('analytics')
    },
    {
      id: 'analytical_report',
      category: 'تحلیل و پایش',
      title: 'گزارش تحلیلی نیروی انسانی',
      description: 'تولید گزارش‌های ترکیبی و جدول‌های متقاطع بر اساس شاخص‌های انتخابی',
      icon: BarChart3,
      image: capReportImg,
      imageAlt: 'گزارش‌های تحلیلی و جدول‌های متقاطع سرمایه انسانی صنعت نفت',
      onSelect: () => onSelectView('analytical_report')
    },
    {
      id: 'workforce_balance',
      category: 'تحلیل و پایش',
      title: 'تراز کمی، کیفی و ساختاری',
      description: 'سنجش تعادل نیروی انسانی شاغل در برابر ساختار سازمانی مصوب',
      icon: Scale,
      image: capBalanceImg,
      imageAlt: 'هماهنگی و انطباق مهارت و تخصص افراد با جایگاه و نیاز ساختار سازمان',
      onSelect: () => onSelectView('workforce_balance'),
      deputyOnly: true
    }
  ];

  const capabilities = allCapabilities.filter(item => !item.deputyOnly || isDeputy);

  return (
    <div className="relative z-10 w-full flex-1 flex flex-col p-5 sm:p-8 lg:p-10 text-white">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
          <h3 className="text-xs sm:text-sm font-bold text-white">
            قابلیت‌های سامانه
          </h3>
          <span className="text-[11px] text-slate-300">
            برای ورود، روی هر بخش کلیک کنید
          </span>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${
            capabilities.length === 4 ? 'xl:grid-cols-4' : 'lg:grid-cols-3'
          }`}
        >
          {capabilities.map(item => {
            const Icon = item.icon;
            const hasFailed = failedImages[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onSelect}
                className="group text-right rounded-xl overflow-hidden bg-slate-950/70 hover:bg-slate-900/85 backdrop-blur-md border border-white/15 hover:border-emerald-400/55 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer flex flex-col"
              >
                {/* Visual Thumbnail */}
                <div className="relative w-full aspect-[16/10] overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-emerald-950 shrink-0">
                  {!hasFailed ? (
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages(prev => ({ ...prev, [item.id]: true }))
                      }
                      className={`w-full h-full transition-transform duration-300 ${
                        item.imageClassName ||
                        'object-cover object-center group-hover:scale-[1.04]'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-emerald-300/80">
                      <Icon className="w-9 h-9" />
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/10 to-transparent pointer-events-none"
                  />
                </div>

                {/* Card Copy */}
                <div className="p-4 flex flex-col gap-2 flex-1">
                  <div className="flex items-center justify-between gap-2 w-full">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Icon className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <span className="text-[11px] font-medium text-slate-300 truncate">
                        {item.category}
                      </span>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:text-emerald-300 transition-transform duration-150 group-hover:-translate-x-0.5 shrink-0" />
                  </div>

                  <div className="space-y-1">
                    <div className="text-sm font-bold text-white group-hover:text-emerald-200 transition-colors leading-snug">
                      {item.title}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

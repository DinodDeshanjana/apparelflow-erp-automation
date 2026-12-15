export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  badgeText,
  tone = 'emerald',
}) {
  const badgeTones = {
    emerald: 'bg-emerald-50 text-emerald-600',
    orange: 'bg-orange-50 text-orange-600',
    purple: 'bg-purple-50 text-purple-600',
    rose: 'bg-rose-50 text-rose-600',
    blue: 'bg-blue-50 text-blue-600',
    navy: 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="bg-white rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.03)] border border-slate-100/80">
      <div className="flex items-center gap-4">
        {Icon && (
          <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
            <Icon className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-400 truncate">{title}</p>
          <div className="mt-1 flex items-center gap-2.5 flex-wrap">
            <p className="text-2xl font-bold text-slate-900 tracking-tight truncate">
              {value}
            </p>
            {(badgeText || subtitle) && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  badgeTones[tone] || badgeTones.emerald
                }`}
              >
                {badgeText || subtitle}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, useRef } from 'react';
import { Menu, Search, Bell, AlertTriangle, ClipboardCheck, LifeBuoy, LogOut } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { dashboardApi } from '../services/erpApi';
import { useAuth } from '../context/AuthContext';

const PAGE_META = {
  '/': 'Dashboard',
  '/inventory': 'Inventory Management',
  '/production': 'Production Orders',
  '/quality-control': 'Quality Control',
  '/finished-goods': 'Finished Goods',
  '/helpdesk': 'IT Helpdesk',
  '/users': 'User Management',
};

export default function Navbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState({
    lowStockCount: 0,
    flaggedInspections: 0,
    openHelpdeskTickets: 0,
  });
  const notifRef = useRef(null);
  const currentTitle = PAGE_META[pathname] || 'Dashboard';

  useEffect(() => {
    let active = true;
    dashboardApi
      .getSummary({ timeframe: 'all' })
      .then((res) => {
        if (!active || !res?.data?.metrics) return;
        const m = res.data.metrics;
        setAlerts({
          lowStockCount: m.lowStockCount || 0,
          flaggedInspections: m.flaggedInspections || 0,
          openHelpdeskTickets: m.openHelpdeskTickets || 0,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const totalAlerts =
    alerts.lowStockCount + alerts.flaggedInspections + alerts.openHelpdeskTickets;

  const handleQuickSearch = (e) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    navigate('/inventory');
    setQuickQuery('');
  };

  return (
    <header className="h-20 bg-white px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 flex-1 max-w-md">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="lg:hidden p-2 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          <Menu className="h-5 w-5" />
        </button>

        <form onSubmit={handleQuickSearch} className="relative w-full">
          <Search className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder={`Search in ${currentTitle}...`}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200/80 rounded-full text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-400/40 focus:border-orange-400"
          />
        </form>
      </div>

      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {/* Notifications Bell Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            title="Operational Notifications"
            aria-label="Operational Notifications"
            aria-expanded={notifOpen}
            className="relative h-10 w-10 rounded-full bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <Bell className="h-4 w-4" />
            {totalAlerts > 0 && (
              <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-white" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-slate-100 shadow-[0_12px_32px_rgba(15,23,42,0.12)] py-2 z-50">
              <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  Operational Alerts
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-600">
                  {totalAlerts} Active
                </span>
              </div>

              <div className="py-1">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('/inventory');
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-xs text-slate-700">
                    <span className="h-7 w-7 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </span>
                    Low-Stock Materials
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {alerts.lowStockCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('/quality-control');
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-xs text-slate-700">
                    <span className="h-7 w-7 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
                      <ClipboardCheck className="h-3.5 w-3.5" />
                    </span>
                    Flagged QC Batches
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {alerts.flaggedInspections}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('/helpdesk');
                  }}
                  className="w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-xs text-slate-700">
                    <span className="h-7 w-7 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                      <LifeBuoy className="h-3.5 w-3.5" />
                    </span>
                    Open Helpdesk Tickets
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {alerts.openHelpdeskTickets}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="hidden sm:block h-6 w-px bg-slate-200/80" />

        <div className="hidden sm:flex flex-col text-right leading-tight">
          <span className="text-[11px] font-medium text-slate-400">
            {user?.role || 'Active Plant'}
          </span>
          <span className="text-xs font-bold text-purple-600 mt-0.5">
            {user?.department || 'ApparelFlow HQ'}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-full bg-gradient-to-br from-slate-800 to-slate-900 text-white text-xs font-bold flex items-center justify-center shadow-sm shrink-0">
            {(user?.name || 'OP')
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="hidden md:block text-sm whitespace-nowrap">
            <span className="text-slate-400">Hi, </span>
            <span className="font-semibold text-slate-800">
              {user?.name?.split(' ')[0] || 'Operator'}
            </span>
          </div>
        </div>

        <div className="hidden sm:block h-6 w-px bg-slate-200/80" />

        <button
          type="button"
          onClick={logout}
          title="Logout"
          aria-label="Logout"
          className="h-9 px-3.5 rounded-full bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}

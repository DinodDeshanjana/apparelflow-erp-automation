import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Boxes,
  Factory,
  ClipboardCheck,
  PackageCheck,
  LifeBuoy,
  Wallet,
  Contact,
  X,
  Shirt,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/production', label: 'Production', icon: Factory },
  { to: '/quality-control', label: 'Quality Control', icon: ClipboardCheck },
  { to: '/finished-goods', label: 'Finished Goods', icon: PackageCheck },
  { to: '/finance', label: 'Finance', icon: Wallet },
  { to: '/hrm', label: 'HRM', icon: Contact },
  { to: '/helpdesk', label: 'IT Helpdesk', icon: LifeBuoy },
];

export default function Sidebar({
  isOpen,
  onClose,
  collapsed = false,
  onToggleCollapse,
}) {
  const { user, logout } = useAuth();
  const navItems =
    user?.role === 'Super Admin'
      ? [...NAV_ITEMS, { to: '/users', label: 'User Management', icon: Users }]
      : NAV_ITEMS;
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 bg-white text-slate-700 flex flex-col border-r border-slate-100 transition-all duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-20 w-64' : 'w-64'}`}
      >
        {/* Brand Header */}
        <div
          className={`h-20 flex items-center justify-between ${
            collapsed ? 'lg:px-3 lg:justify-center px-5' : 'px-5'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-orange-500 via-pink-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-orange-500/20 shrink-0">
              <Shirt className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <span className="text-base font-bold tracking-tight text-slate-900 block leading-tight">
                  ApparelFlow
                </span>
                <span className="text-[11px] font-medium text-slate-400 block">
                  Manufacturing ERP
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-50 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden lg:flex h-7 w-7 rounded-full border border-slate-200 items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="hidden lg:flex justify-center pb-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="h-7 w-7 rounded-full border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Primary Navigation */}
        <nav className={`flex-1 py-3 space-y-1.5 overflow-y-auto ${collapsed ? 'lg:px-2.5 px-4' : 'px-4'}`}>
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                `flex items-center rounded-full text-sm font-medium transition-all ${
                  collapsed ? 'lg:justify-center lg:px-0 lg:py-3 px-4 py-2.5' : 'px-4 py-2.5 gap-3'
                } ${
                  isActive
                    ? 'bg-gradient-to-r from-orange-500 to-orange-400 text-white shadow-[0_8px_20px_rgba(249,115,22,0.28)]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-500'
                    }`}
                  />
                  {!collapsed && <span>{label}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div
          className={`p-4 border-t border-slate-100 ${
            collapsed ? 'lg:flex lg:justify-center' : ''
          }`}
        >
          <button
            type="button"
            onClick={logout}
            title={collapsed ? 'Logout' : undefined}
            className={`w-full flex items-center rounded-full text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors ${
              collapsed ? 'lg:justify-center lg:p-2.5 px-4 py-2.5 gap-3' : 'px-4 py-2.5 gap-3'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

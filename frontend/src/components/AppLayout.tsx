import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarPlus,
  Wallet,
  History,
  Clock,
  CheckSquare,
  Activity,
  Users,
  CalendarRange,
  Sparkles,
  Sliders,
  BarChart3,
  Building2,
  FileCog,
  GitBranch,
  ShieldAlert,
  UserCircle,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const staffLinks = [
    { to: '/staff/dashboard', label: 'Staff Dashboard', icon: LayoutDashboard },
    { to: '/staff/apply-leave', label: 'Apply Leave', icon: CalendarPlus },
    { to: '/staff/leave-balance', label: 'My Leave Balance', icon: Wallet },
    { to: '/staff/leave-history', label: 'My Leave History', icon: History },
    { to: '/staff/shifts', label: 'My Shifts', icon: Clock },
  ];

  const managerLinks = [
    { to: '/manager/dashboard', label: 'Manager Dashboard', icon: LayoutDashboard },
    { to: '/manager/approvals', label: 'Approval Requests', icon: CheckSquare },
    { to: '/manager/impact', label: 'Leave Impact Analysis', icon: Activity },
    { to: '/manager/availability', label: 'Dept Availability', icon: Users },
    { to: '/manager/scheduling', label: 'Shift Scheduling', icon: CalendarRange },
    { to: '/manager/recommendations', label: 'Replacement Engine', icon: Sparkles },
    { to: '/manager/simulation', label: 'What-If Simulation', icon: Sliders },
    { to: '/manager/reports', label: 'Reports & Analytics', icon: BarChart3 },
  ];

  const adminLinks = [
    { to: '/admin/employees', label: 'Employee Management', icon: Users },
    { to: '/admin/departments', label: 'Department Management', icon: Building2 },
    { to: '/admin/policies', label: 'Leave Policy Settings', icon: FileCog },
    { to: '/admin/workflows', label: 'Approval Workflows', icon: GitBranch },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert },
  ];

  const links = [
    ...staffLinks,
    ...(user?.role === 'MANAGER' || user?.role === 'ADMIN' ? managerLinks : []),
    ...(user?.role === 'ADMIN' ? adminLinks : []),
    { to: '/profile', label: 'Profile Settings', icon: UserCircle },
  ];

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0F172A] text-slate-200 transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div>
            <span className="text-lg font-bold tracking-tight text-white">WorkforcePulse</span>
            <p className="text-[10px] uppercase tracking-wider text-indigo-400">Optimisation Suite</p>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-3 text-xs">
            <p className="font-semibold text-white">{user?.name}</p>
            <p className="text-slate-400">
              {user?.role} • {user?.department?.code}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Open sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold text-slate-900">WorkforcePulse</span>
          <div className="w-8" />
        </header>

        <main className="flex-1 p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import {
  LayoutDashboard,
  Users,
  ShoppingCart,
  Search,
  BarChart3,
  Bot,
  Workflow,
  Activity,
  Settings,
  LogOut,
  Menu,
  X,
  Globe,
  Anchor,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { clearToken, getToken } from '@/lib/api';

const navItems = [
  { href: '/', key: 'dashboard', icon: LayoutDashboard },
  { href: '/suppliers', key: 'suppliers', icon: Users },
  { href: '/purchase-requests', key: 'requests', icon: ShoppingCart },
  { href: '/research', key: 'research', icon: Search },
  { href: '/analysis', key: 'analysis', icon: BarChart3 },
  { href: '/assistant', key: 'assistant', icon: Bot },
  { href: '/automation', key: 'automation', icon: Workflow },
  { href: '/activity', key: 'activity', icon: Activity },
  { href: '/settings', key: 'settings', icon: Settings },
];

export function AppShell({ children, isDemo = true }: { children: React.ReactNode; isDemo?: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    if (!getToken() && pathname !== '/login') {
      router.replace('/login');
      return;
    }
    setAuthChecked(true);
  }, [pathname, router]);

  if (!authChecked && pathname !== '/login') {
    return null;
  }

  const toggleLocale = () => {
    const next = locale === 'ar' ? 'en' : 'ar';
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000`;
    router.refresh();
  };

  const handleLogout = () => {
    clearToken();
    router.push('/login');
  };

  return (
    <div className="min-h-screen flex bg-bg text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-navy text-white transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Anchor className="w-6 h-6 text-teal shrink-0" />
            {!collapsed && <span className="font-bold text-lg tracking-tight">SeaFlow AI</span>}
          </div>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-lg hover:bg-white/10"
            aria-label="Toggle sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 py-4 px-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active ? 'bg-primary text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span>{t(`nav.${item.key}`)}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-2 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/80 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span>{t('nav.logout')}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 bg-navy text-white flex flex-col z-10">
            <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Anchor className="w-6 h-6 text-teal" />
                <span className="font-bold text-lg">SeaFlow AI</span>
              </div>
              <button onClick={() => setMobileOpen(false)} className="p-1.5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 px-2 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active ? 'bg-primary text-white' : 'text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{t(`nav.${item.key}`)}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {isDemo && (
          <div className="bg-warning/15 border-b border-warning/30 text-ink px-4 py-2 text-xs sm:text-sm text-center font-medium">
            {t('app.demoBanner')}
          </div>
        )}

        <header className="h-16 bg-surface border-b border-gray-200 flex items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-lg hover:bg-gray-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-navy truncate">{t('app.tagline')}</h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleLocale}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium hover:bg-gray-50"
            >
              <Globe className="w-4 h-4 text-primary" />
              <span>{locale === 'ar' ? 'English' : 'العربية'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}

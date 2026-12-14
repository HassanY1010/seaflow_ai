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
  Bell,
  Check,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, clearToken, getToken } from '@/lib/api';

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

export function AppShell({
  children,
  isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true',
}: {
  children: React.ReactNode;
  isDemo?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (!getToken() && pathname !== '/login') {
      router.replace('/login');
      return;
    }
    setAuthChecked(true);
  }, [pathname, router]);

  const { data: meData } = useQuery({
    queryKey: ['auth-me'],
    queryFn: () =>
      apiFetch<{ fullName: string; email: string; organization?: { name: string } }>('/auth/me'),
    enabled: authChecked && Boolean(getToken()),
    staleTime: 5 * 60 * 1000,
  });

  const { data: notifData } = useQuery({
    queryKey: ['dashboard-notifications'],
    queryFn: () =>
      apiFetch<{
        items: Array<{ id: string; title: string; message: string; isRead: boolean; createdAt: string }>;
        unreadCount: number;
      }>('/dashboard/notifications'),
    enabled: authChecked && Boolean(getToken()),
    staleTime: 30 * 1000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/dashboard/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-notifications'] });
    },
  });

  if (!authChecked && pathname !== '/login') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="flex flex-col items-center gap-3">
          <Anchor className="w-8 h-8 text-primary animate-pulse" />
          <p className="text-sm text-muted">{t('common.loading')}</p>
        </div>
      </div>
    );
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

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notifications Bell */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
                aria-label={t('dashboard.notifications')}
              >
                <Bell className="w-4 h-4 text-navy" />
                {(notifData?.unreadCount ?? 0) > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-bold flex items-center justify-center">
                    {notifData!.unreadCount > 9 ? '9+' : notifData!.unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 bg-surface rounded-xl border border-gray-200 shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-navy">{t('dashboard.notifications')}</span>
                    <span className="text-xs text-muted">{notifData?.unreadCount ?? 0}</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-gray-100">
                    {notifData?.items?.length ? (
                      notifData.items.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 text-xs flex items-start justify-between gap-2 ${
                            n.isRead ? 'bg-surface text-muted' : 'bg-primary/5 text-ink'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-navy truncate">{n.title}</p>
                            <p className="mt-0.5 line-clamp-2">{n.message}</p>
                          </div>
                          {!n.isRead && (
                            <button
                              onClick={() => markReadMutation.mutate(n.id)}
                              className="p-1 rounded hover:bg-primary/10 text-primary shrink-0"
                              title={t('dashboard.markRead')}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="p-6 text-center text-xs text-muted">{t('common.empty')}</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {meData && (
              <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-bg border border-gray-200 text-xs">
                <UserIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                <div className="leading-tight">
                  <p className="font-semibold text-navy truncate max-w-[120px]">{meData.fullName}</p>
                  {meData.organization?.name && (
                    <p className="text-[10px] text-muted truncate max-w-[120px]">{meData.organization.name}</p>
                  )}
                </div>
              </div>
            )}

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

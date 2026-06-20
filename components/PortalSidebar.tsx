import type { User } from "../utils.ts";
import ThemeToggle from "../islands/ThemeToggle.tsx";

interface PortalSidebarProps {
  user?: User;
  currentPath?: string;
  children?: preact.ComponentChildren;
}

const navItems = [
  {
    href: "/portal/my-orders/new",
    label: "提交订单",
    highlight: true,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="16" />
        <line x1="8" y1="12" x2="16" y2="12" />
      </svg>
    ),
  },
  {
    href: "/portal/services",
    label: "服务目录",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M4 4.5A2.5 2.5 0 0 1 6.5 7H20" />
        <path d="M8 7v10" />
        <path d="M13 7v10" />
        <path d="M18 7v10" />
      </svg>
    ),
  },
  {
    href: "/portal/my-orders",
    label: "我的订单",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
        <line x1="3" y1="6" x2="21" y2="6" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    ),
  },
  {
    href: "/portal/profile",
    label: "个人信息",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
];

export function PortalSidebar(
  { user, currentPath, children }: PortalSidebarProps,
) {
  return (
    <div class="drawer lg:drawer-open">
      <input id="portal-sidebar" type="checkbox" class="drawer-toggle" />
      <div class="drawer-content">
        {/* Mobile top bar */}
        <div class="lg:hidden flex items-center justify-between p-4 border-b border-base-300">
          <label
            for="portal-sidebar"
            class="btn btn-ghost btn-sm"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </label>
          <span class="font-mono text-sm font-bold">SAMS</span>
          <div class="w-8" />
        </div>
        {/* Main content */}
        <div class="p-6 max-w-7xl mx-auto">
          {children}
        </div>
      </div>
      <div class="drawer-side">
        <label for="portal-sidebar" class="drawer-overlay" />
        <aside class="bg-base-200 w-64 min-h-screen flex flex-col">
          {/* Logo */}
          <div class="p-4 border-b border-base-300">
            <a href="/" class="flex items-center gap-3">
              <div class="logo-mark">S</div>
              <div>
                <div class="font-bold text-sm">SAMS</div>
                <div class="text-xs text-base-content/50">
                  客户门户
                </div>
              </div>
            </a>
          </div>

          {/* Navigation */}
          <nav class="flex-1 p-2 overflow-y-auto">
            <div class="text-xs font-semibold uppercase tracking-wider text-base-content/40 px-3 py-2">
              导航
            </div>
            <ul class="menu menu-sm w-full">
              {navItems.map((item) => {
                const isActive = item.exact
                  ? currentPath === item.href
                  : item.href === "/portal/my-orders"
                  ? (currentPath?.startsWith(item.href) ?? false) &&
                    currentPath !== "/portal/my-orders/new"
                  : currentPath?.startsWith(item.href) ?? false;
                return (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      class={`${isActive ? "active" : ""} ${
                        item.highlight && !isActive
                          ? "text-primary font-medium"
                          : ""
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* System status */}
          <div class="p-4 border-t border-base-300">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <div class="status-dot" />
                <span class="font-mono text-xs text-base-content/50 tracking-wider">
                  CUSTOMER PORTAL
                </span>
              </div>
              <ThemeToggle />
            </div>
          </div>

          {/* User info */}
          {user && (
            <div class="p-4 border-t border-base-300">
              <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-full bg-gradient-to-br from-info to-success flex items-center justify-center text-xs font-bold text-base-100">
                  {user.displayName.charAt(0)}
                </div>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-medium truncate">
                    {user.displayName}
                  </div>
                  <div class="text-xs text-primary font-mono">
                    客户
                  </div>
                </div>
                <a
                  href="/logout"
                  class="btn btn-ghost btn-xs"
                  title="退出登录"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                </a>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

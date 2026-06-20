import type { User } from "../utils.ts";
import { hasPermission } from "../lib/auth/rbac.ts";
import ThemeToggle from "../islands/ThemeToggle.tsx";

interface SidebarProps {
  user?: User;
  currentPath?: string;
  children?: preact.ComponentChildren;
}

const navItems = [
  {
    href: "/lab",
    label: "生产队列",
    permission: "lab:read",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M4 6h16" />
        <path d="M4 12h16" />
        <path d="M4 18h16" />
        <circle cx="8" cy="6" r="2" />
        <circle cx="14" cy="12" r="2" />
        <circle cx="18" cy="18" r="2" />
      </svg>
    ),
  },
  {
    href: "/samples",
    label: "样本管理",
    permission: "sample:read",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    ),
  },
  {
    href: "/orders",
    label: "订单管理",
    permission: "order:read",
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
    href: "/customers",
    label: "客户管理",
    permission: "customer:read",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    href: "/equipment",
    label: "设备管理",
    permission: "equipment:read",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
        <line x1="8" y1="21" x2="16" y2="21" />
        <line x1="12" y1="17" x2="12" y2="21" />
      </svg>
    ),
  },
  {
    href: "/reagents",
    label: "试剂管理",
    permission: "reagent:read",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2" />
        <path d="M8.5 2h7" />
        <path d="M7 16h10" />
      </svg>
    ),
  },
  {
    href: "/reports",
    label: "报表统计",
    permission: "report:read",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    href: "/admin/users",
    label: "用户管理",
    permission: "user:read",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
      </svg>
    ),
  },
];

export function Sidebar({ user, currentPath, children }: SidebarProps) {
  return (
    <div class="drawer lg:drawer-open">
      <input id="dashboard-sidebar" type="checkbox" class="drawer-toggle" />
      <div class="drawer-content">
        {/* Mobile top bar */}
        <div class="lg:hidden flex items-center justify-between p-4 border-b border-base-300">
          <label
            for="dashboard-sidebar"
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
        <label for="dashboard-sidebar" class="drawer-overlay" />
        <aside class="bg-base-200 w-64 min-h-screen flex flex-col">
          {/* Logo */}
          <div class="p-4 border-b border-base-300">
            <a href="/" class="flex items-center gap-3">
              <div class="logo-mark">S</div>
              <div>
                <div class="font-bold text-sm">SAMS</div>
                <div class="text-xs text-base-content/50 font-mono tracking-wider">
                  LAB MANAGEMENT
                </div>
              </div>
            </a>
          </div>

          {/* Navigation */}
          <nav class="flex-1 p-2 overflow-y-auto">
            <div class="text-xs font-semibold uppercase tracking-wider text-base-content/40 px-3 py-2">
              模块
            </div>
            <ul class="menu menu-sm w-full">
              {user &&
                navItems
                  .filter((item) =>
                    hasPermission(user.permissions, item.permission)
                  )
                  .map((item) => {
                    const isActive = currentPath?.startsWith(item.href) ??
                      false;
                    return (
                      <li key={item.href}>
                        <a
                          href={item.href}
                          class={isActive ? "active" : ""}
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
                  SYSTEM ONLINE
                </span>
              </div>
              <ThemeToggle />
            </div>
          </div>

          {/* User info */}
          {user && (
            <div class="p-4 border-t border-base-300">
              <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-primary-content">
                  {user.displayName.charAt(0)}
                </div>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-medium truncate">
                    {user.displayName}
                  </div>
                  <div class="text-xs text-base-content/50 font-mono truncate">
                    {user.username}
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

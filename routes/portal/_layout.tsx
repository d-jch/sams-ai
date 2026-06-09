import { define } from "../../utils.ts";
import type { User } from "../../utils.ts";

interface PortalSidebarProps {
  user?: User;
  currentPath?: string;
}

const navItems = [
  {
    href: "/portal",
    label: "概览",
    exact: true,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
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
    href: "/portal/my-samples",
    label: "我的样本",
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

function PortalSidebar({ user, currentPath }: PortalSidebarProps) {
  return (
    <aside class="sams-sidebar">
      <div style="padding: 1.25rem 1rem; border-bottom: 1px solid var(--border);">
        <a href="/" class="sams-logo">
          <div class="sams-logo-mark">S</div>
          <div>
            <div class="sams-logo-name">SAMS</div>
            <div class="sams-logo-sub">客户门户</div>
          </div>
        </a>
      </div>

      <nav style="flex: 1; padding: 0.5rem 0; overflow-y: auto;">
        <div class="sams-nav-section">导航</div>
        {navItems.map((item, idx) => {
          const isActive = item.exact
            ? currentPath === item.href
            : item.href === "/portal/my-orders"
            ? (currentPath?.startsWith(item.href) ?? false) &&
              currentPath !== "/portal/my-orders/new"
            : currentPath?.startsWith(item.href) ?? false;
          const isHighlight = "highlight" in item && item.highlight;
          return (
            <span key={item.href}>
              {isHighlight && idx > 0 && (
                <div style="margin: 0.5rem 1rem; height: 1px; background: var(--border);" />
              )}
              <a
                href={item.href}
                class={`sams-nav-item ${isActive ? "active" : ""}`}
                style={isHighlight && !isActive
                  ? "color: var(--accent); font-weight: 500;"
                  : undefined}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            </span>
          );
        })}
      </nav>

      <div style="padding: 0.5rem 1rem; border-top: 1px solid var(--border);">
        <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.75rem;">
          <div class="sams-status-dot" />
          <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.65rem; color: var(--muted); letter-spacing: 0.05em;">
            CUSTOMER PORTAL
          </span>
        </div>
      </div>

      {user && (
        <div style="padding: 0.875rem 1rem; border-top: 1px solid var(--border);">
          <div style="display: flex; align-items: center; gap: 0.625rem;">
            <div style="width: 28px; height: 28px; border-radius: 50%; background: linear-gradient(135deg, #38bdf8, #4ade80); display: flex; align-items: center; justify-content: center; font-size: 0.7rem; font-weight: 700; color: #020817; flex-shrink: 0;">
              {user.displayName.charAt(0)}
            </div>
            <div style="flex: 1; min-width: 0;">
              <div style="font-size: 0.8rem; font-weight: 500; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                {user.displayName}
              </div>
              <div style="font-family: 'JetBrains Mono', monospace; font-size: 0.62rem; color: var(--accent); opacity: 0.8;">
                客户
              </div>
            </div>
            <a
              href="/logout"
              style="color: var(--muted); transition: color 0.15s;"
              title="退出登录"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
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
  );
}

export default define.layout(function PortalLayout({ Component, state, url }) {
  return (
    <div style="display: flex; min-height: 100vh; background: var(--bg);">
      <PortalSidebar user={state.user} currentPath={url.pathname} />
      <main class="sams-main">
        <div class="sams-content">
          <Component />
        </div>
      </main>
    </div>
  );
});

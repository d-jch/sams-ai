import { page } from "fresh";
import { define } from "../utils.ts";

export const handler = define.handlers({
  GET(ctx) {
    if (ctx.state.user) {
      return page({ user: ctx.state.user });
    }
    return page({ user: null });
  },
});

export default define.page<typeof handler>(({ data }) => {
  if (data.user) {
    return (
      <div class="sams-auth-page sams-grid-bg">
        <div style="text-align: center; position: relative; z-index: 1;">
          {/* Logo */}
          <div style="display: inline-flex; align-items: center; justify-content: center; width: 64px; height: 64px; border-radius: 16px; background: linear-gradient(135deg, #38bdf8, #4ade80); margin-bottom: 1.5rem;">
            <span style="font-family: 'JetBrains Mono', monospace; font-size: 1.75rem; font-weight: 700; color: #020817;">S</span>
          </div>

          <h1 style="font-size: 2.5rem; font-weight: 800; margin: 0 0 0.5rem; background: linear-gradient(90deg, #38bdf8, #4ade80); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; letter-spacing: -0.03em;">
            SAMS
          </h1>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 0.75rem; color: var(--muted); letter-spacing: 0.1em; margin-bottom: 0.5rem;">
            测序实验室管理系统
          </p>
          <p style="font-size: 0.9rem; color: var(--muted); margin-bottom: 2.5rem;">
            欢迎回来，<span style="color: var(--text);">{data.user.displayName}</span>
          </p>

          {/* Quick links */}
          <div style="display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
            <a href="/samples" class="sams-btn sams-btn-primary" style="padding: 0.75rem 1.5rem;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              样本管理
            </a>
            <a href="/orders" class="sams-btn sams-btn-secondary" style="padding: 0.75rem 1.5rem;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              订单管理
            </a>
            <a href="/customers" class="sams-btn sams-btn-secondary" style="padding: 0.75rem 1.5rem;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
              </svg>
              客户管理
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div class="sams-auth-page sams-grid-bg">
      <div style="text-align: center; position: relative; z-index: 1; max-width: 480px; width: 100%; padding: 0 1.5rem;">
        {/* Title */}
        <h1 style="font-size: 2.8rem; font-weight: 800; margin: 0 0 0.75rem; line-height: 1.05; letter-spacing: -0.02em; white-space: nowrap; background: linear-gradient(90deg, #38bdf8, #4ade80); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">
          测序实验室管理系统
        </h1>

        {/* English subtitle */}
        <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.05rem; color: var(--accent); letter-spacing: 0.08em; margin: 0 0 2.5rem; opacity: 0.8;">
          // sequencing laboratory management
        </p>

        {/* Actions */}
        <div style="display: flex; gap: 0.75rem; justify-content: center;">
          <a href="/login" class="sams-btn sams-btn-primary" style="padding: 0.75rem 2rem; font-size: 0.95rem;">
            登录
          </a>
          <a href="/register" class="sams-btn sams-btn-secondary" style="padding: 0.75rem 2rem; font-size: 0.95rem;">
            注册
          </a>
        </div>
      </div>
    </div>
  );
});

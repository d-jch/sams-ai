import { define } from "../../utils.ts";
import { Sidebar } from "../../components/Sidebar.tsx";

export default define.layout(
  function DashboardLayout({ Component, state, url }) {
    return (
      <div style="display: flex; min-height: 100vh; background: var(--bg);">
        <Sidebar user={state.user} currentPath={url.pathname} />
        <main class="sams-main">
          <div class="sams-content">
            <Component />
          </div>
        </main>
      </div>
    );
  },
);

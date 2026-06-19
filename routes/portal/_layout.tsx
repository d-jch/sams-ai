import { define } from "../../utils.ts";
import { PortalSidebar } from "../../components/PortalSidebar.tsx";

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

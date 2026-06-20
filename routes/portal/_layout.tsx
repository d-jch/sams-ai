import { define } from "../../utils.ts";
import { PortalSidebar } from "../../components/PortalSidebar.tsx";

export default define.layout(function PortalLayout({ Component, state, url }) {
  return (
    <PortalSidebar user={state.user} currentPath={url.pathname}>
      <Component />
    </PortalSidebar>
  );
});

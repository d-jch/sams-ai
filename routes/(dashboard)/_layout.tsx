import { define } from "../../utils.ts";
import { Sidebar } from "../../components/Sidebar.tsx";

export default define.layout(
  function DashboardLayout({ Component, state, url }) {
    return (
      <Sidebar user={state.user} currentPath={url.pathname}>
        <Component />
      </Sidebar>
    );
  },
);

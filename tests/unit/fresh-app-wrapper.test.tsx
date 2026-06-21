import { App } from "fresh";
import AppWrapper from "../../routes/_app.tsx";
import { type State } from "../../utils.ts";

type AppWrapperComponent = Parameters<App<State>["appWrapper"]>[0];

function assertIncludes(actual: string, expected: string) {
  if (!actual.includes(expected)) {
    throw new Error(`Expected HTML to include ${expected}`);
  }
}

Deno.test("app wrapper renders Fresh partial navigation shell", async () => {
  const handler = new App<State>()
    .appWrapper(AppWrapper as AppWrapperComponent)
    .get("/", (ctx) => ctx.render(<main>Shell content</main>))
    .handler();

  const response = await handler(new Request("http://localhost/"));
  const html = await response.text();

  assertIncludes(html, '<html lang="zh-CN" data-theme="dark">');
  assertIncludes(html, "f-client-nav");
  assertIncludes(html, "f-view-transition");
  assertIncludes(html, "frsh:partial:body");
  assertIncludes(html, "SAMS - 测序实验室管理系统");
  assertIncludes(html, "Shell content");
});

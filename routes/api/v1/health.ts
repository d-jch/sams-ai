import { define } from "../../../utils.ts";

export const handlers = define.handlers({
  GET() {
    return Response.json({ status: "ok", timestamp: new Date().toISOString() });
  },
});

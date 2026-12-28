import { guard, owner, agents, issue, revoke } from "../lib/auth.js";
import { load, save, unchanged } from "../lib/store.js";
import { apply, validate, Problem } from "../lib/model.js";
export default {
  fetch(request: Request) {
    return guard(request, async (token) => {
      await owner(token);
      if (request.method === "GET") {
        const query = new URL(request.url).searchParams;
        if (query.has("agents")) return Response.json(await agents());
        if (query.has("since") && (await unchanged(query.get("since")!)))
          return new Response(null, { status: 204 });
        const { data, revision } = await load();
        return Response.json({ data, revision });
      }
      const body = await request.json();
      if (body?.action === "issue") return Response.json(await issue(body));
      if (body?.action === "revoke")
        return Response.json(await revoke(body.id));
      const current = await load();
      if (body?.revision !== current.revision)
        throw new Problem("Workspace changed. Refresh first.", 409);
      const next =
        body.action === "restore" ? validate(body.data) : apply(current, body);
      return Response.json(await save(current, next));
    });
  },
};

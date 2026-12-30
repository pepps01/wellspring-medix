import { API_URL } from "@/lib/api";
import { getCurrentUser, getToken } from "@/lib/session";
import { isStaff } from "@/lib/staff";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new Response("Not found", { status: 404 });

/**
 * Streams an uploaded prescription to a signed-in staff member. The browser can't send
 * the API's bearer token itself, so this route adds it from the session cookie.
 */
export async function GET(_req: Request, ctx: RouteContext<"/admin/prescriptions/[id]/file">) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return notFound();

  const user = await getCurrentUser();
  const token = await getToken();
  if (!user || !token || !isStaff(user)) return notFound();

  const upstream = await fetch(`${API_URL}/prescriptions/${id}/file`, {
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!upstream.ok || !upstream.body) return notFound();

  return new Response(upstream.body, {
    headers: {
      "content-type": upstream.headers.get("content-type") ?? "application/octet-stream",
      "content-disposition": upstream.headers.get("content-disposition") ?? "inline",
      "cache-control": "private, no-store",
    },
  });
}

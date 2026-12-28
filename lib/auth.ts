import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { Problem, failure } from "./model.js";
import { db } from "./store.js";
const jwks = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);
export function authorized(
  p: JWTPayload,
  accounts = process.env.ATLAS_ACCOUNTS,
) {
  const list = accounts
    ?.split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(
    list?.length === 2 &&
    p.sub &&
    p.email_verified === true &&
    typeof p.email === "string" &&
    list.includes(p.email.toLowerCase()) &&
    (p.firebase as any)?.sign_in_provider === "google.com",
  );
}
export async function owner(token: string) {
  const audience = "cardiomatsko-os";
  const result = await jwtVerify(token, jwks, {
    audience,
    issuer: "https://securetoken.google.com/" + audience,
    algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub"],
  }).catch(() => null);
  if (!result || result.payload.iat! > Date.now() / 1000 + 60)
    throw new Problem("Sign in with Google.", 401);
  if (!authorized(result.payload))
    throw new Problem("This account does not have workspace access.", 403);
}
const keyId = z.string().regex(/^[a-f0-9]{64}$/);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const scope = z.enum(["read", "write"]);
export async function issue(input: unknown, token?: string) {
  const config = z
    .object({
      name: z.string().trim().min(1).max(70),
      scope,
      days: z.number().int().min(1).max(365),
    })
    .parse(input);
  const secret = "ca_" + randomBytes(32).toString("hex");
  const id = hash(secret);
  const info = {
    name: config.name,
    scope: config.scope,
    expires: Date.now() + config.days * 86400000,
  };
  if (
    !(await db(
      "/agents?documentId=" + id,
      "POST",
      { fields: { info: { stringValue: JSON.stringify(info) } } },
      token,
    ))
  )
    throw Error();
  return { id, secret, ...info };
}
export async function revoke(id: unknown, token?: string) {
  await db("/agents/" + keyId.parse(id), "DELETE", undefined, token);
  return { revoked: true };
}
export async function agents() {
  const results = [];
  let page = "";
  do {
    const r = await db(
      "/agents?pageSize=100&pageToken=" + encodeURIComponent(page),
    );
    for (const doc of r?.documents ?? [])
      results.push({
        id: doc.name.split("/").pop(),
        ...JSON.parse(doc.fields.info.stringValue),
      });
    page = r?.nextPageToken;
  } while (page);
  return results;
}
export async function agent(secret: string) {
  if (/^ca_[0-9a-f]{64}$/.test(secret)) {
    const doc = await db("/agents/" + hash(secret));
    if (doc) {
      const info = JSON.parse(doc.fields.info.stringValue);
      if (info.expires > Date.now())
        return { scope: scope.parse(info.scope), name: String(info.name) };
    }
  }
  throw new Problem("Missing, expired or revoked agent key.", 401);
}
export async function guard(
  request: Request,
  run: (token: string) => Promise<Response>,
) {
  try {
    const origin = request.headers.get("origin");
    if (
      origin &&
      origin !== new URL(request.url).origin &&
      origin !== "https://cardiomatsko-os.vercel.app"
    )
      throw new Problem("Invalid origin", 403);
    const token = request.headers
      .get("authorization")
      ?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new Problem("Authentication required", 401);
    if (!["GET", "POST"].includes(request.method))
      throw new Problem("Invalid method", 405);
    if (
      request.method === "POST" &&
      !request.headers.get("content-type")?.includes("application/json")
    )
      throw new Problem("Expected JSON", 415);
    const response = await run(token);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (e) {
    const error = failure(e);
    return Response.json(
      { error: error.message },
      {
        status: error.status,
        headers: {
          "Cache-Control": "private, no-store",
          ...(error.status === 401 ? { "WWW-Authenticate": "Bearer" } : {}),
        },
      },
    );
  }
}

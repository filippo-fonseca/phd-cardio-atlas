// Local adapter for clients that use newline-delimited MCP over stdin/stdout.
import { createInterface } from "node:readline";
const secret = process.env.CARDIOMATSKO_KEY?.trim().replace(/^Bearer\s+/i, "");
if (!secret || !/^ca_[\da-f]{64}$/.test(secret)) {
  console.error(
    "Set CARDIOMATSKO_KEY to an agent key from Workspace → Agent access.",
  );
  process.exit(1);
}
for await (const line of createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
})) {
  if (!line.trim()) continue;
  let message;
  try {
    message = JSON.parse(line);
    const res = await fetch("https://cardiomatsko-os.vercel.app/api/mcp", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(60000),
      headers: {
        Authorization: "Bearer " + secret,
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    });
    if (!res.ok) throw Error("MCP returned HTTP " + res.status);
    if (res.status !== 202 && res.status !== 204)
      console.log(JSON.stringify(await res.json()));
  } catch (e) {
    const error = {
      code: -32603,
      message: e instanceof SyntaxError ? "Invalid JSON" : e.message,
    };
    if (message?.id !== undefined)
      console.log(JSON.stringify({ jsonrpc: "2.0", id: message.id, error }));
    else console.error(error.message);
  }
}

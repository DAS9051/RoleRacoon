import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runScrapeForSource, runAllEnabledScrapes } from "@/lib/scrapeRunner";

function checkAdminToken(req: NextRequest): boolean {
  const token = req.headers.get("x-admin-token") ?? req.nextUrl.searchParams.get("token");
  return token === process.env.ADMIN_TOKEN;
}

const BodySchema = z.object({
  source: z.string().optional(),
});

export async function POST(req: NextRequest) {
  if (!checkAdminToken(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: z.infer<typeof BodySchema> = {};
  try {
    const raw = await req.json();
    body = BodySchema.parse(raw);
  } catch {
    // empty body is fine
  }

  try {
    if (body.source) {
      const summary = await runScrapeForSource(body.source);
      return NextResponse.json({ summaries: [summary] });
    } else {
      const summaries = await runAllEnabledScrapes();
      return NextResponse.json({ summaries });
    }
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

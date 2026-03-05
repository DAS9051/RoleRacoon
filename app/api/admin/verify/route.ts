import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyBatch } from "@/lib/verification/verifyJob";

function checkAdminToken(req: NextRequest): boolean {
  const token = req.headers.get("x-admin-token") ?? req.nextUrl.searchParams.get("token");
  return token === process.env.ADMIN_TOKEN;
}

const BodySchema = z.object({
  limit: z.number().int().min(1).max(500).optional().default(50),
  olderThanHours: z.number().min(0).max(168).optional().default(6),
});

export async function POST(req: NextRequest) {
  if (!checkAdminToken(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: z.infer<typeof BodySchema> = { limit: 50, olderThanHours: 6 };
  try {
    const raw = await req.json();
    body = BodySchema.parse(raw);
  } catch {
    // use defaults
  }

  try {
    const result = await verifyBatch({ limit: body.limit, olderThanHours: body.olderThanHours });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

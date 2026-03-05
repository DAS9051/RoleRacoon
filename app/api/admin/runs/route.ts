import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function checkAdminToken(req: NextRequest): boolean {
  const token = req.headers.get("x-admin-token") ?? req.nextUrl.searchParams.get("token");
  return token === process.env.ADMIN_TOKEN;
}

export async function GET(req: NextRequest) {
  if (!checkAdminToken(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limitParam = req.nextUrl.searchParams.get("limit");
  const limit = Math.min(Number(limitParam ?? 20), 100);

  const [runs, sourceConfigs] = await prisma.$transaction([
    prisma.scrapeRun.findMany({
      orderBy: { startedAt: "desc" },
      take: limit,
    }),
    prisma.sourceConfig.findMany({ orderBy: { source: "asc" } }),
  ]);

  // Build source health summary
  const sourceHealth = await Promise.all(
    sourceConfigs.map(async (cfg) => {
      const lastRun = await prisma.scrapeRun.findFirst({
        where: { source: cfg.source },
        orderBy: { startedAt: "desc" },
      });
      return {
        source: cfg.source,
        enabled: cfg.enabled,
        rateLimitPerMin: cfg.rateLimitPerMin,
        notes: cfg.notes,
        lastRun: lastRun
          ? {
              status: lastRun.status,
              startedAt: lastRun.startedAt,
              jobsFetched: lastRun.jobsFetched,
              jobsInserted: lastRun.jobsInserted,
              errors: lastRun.errors,
            }
          : null,
      };
    })
  );

  return NextResponse.json({ runs, sourceHealth });
}

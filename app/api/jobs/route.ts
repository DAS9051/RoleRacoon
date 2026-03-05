import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { JobsQuerySchema, postedWindowToDate } from "@/lib/validators/jobs";
import type { Prisma } from "@prisma/client";

export async function GET(req: NextRequest) {
  const rawParams = Object.fromEntries(req.nextUrl.searchParams.entries());
  const parsed = JobsQuerySchema.safeParse(rawParams);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const {
    category,
    keywords,
    location,
    employmentType,
    postedWindow,
    includelikelyclosed,
    includeclosed,
    page,
    limit,
  } = parsed.data;

  const where: Prisma.JobWhereInput = {};

  // Status filter
  const statuses: Array<"active" | "likely_closed" | "closed"> = ["active"];
  if (includelikelyclosed) statuses.push("likely_closed");
  if (includeclosed) statuses.push("closed");
  where.status = { in: statuses };

  if (category) where.category = category;

  if (location) {
    where.location = { contains: location, mode: "insensitive" };
  }

  if (employmentType) {
    // Map filter values to common strings in location/description
    const map: Record<string, string> = {
      remote: "Remote",
      hybrid: "Hybrid",
      "on-site": "On-site",
    };
    where.OR = [
      { location: { contains: map[employmentType], mode: "insensitive" } },
      { employmentType: { contains: map[employmentType], mode: "insensitive" } },
      { description: { contains: map[employmentType], mode: "insensitive" } },
    ];
  }

  if (postedWindow) {
    const since = postedWindowToDate(postedWindow);
    if (since) where.postedAt = { gte: since };
  }

  if (keywords) {
    const kw = keywords.trim();
    where.AND = [
      {
        OR: [
          { title: { contains: kw, mode: "insensitive" } },
          { companyName: { contains: kw, mode: "insensitive" } },
          { description: { contains: kw, mode: "insensitive" } },
        ],
      },
    ];
  }

  const offset = (page - 1) * limit;

  const [total, jobs] = await prisma.$transaction([
    prisma.job.count({ where }),
    prisma.job.findMany({
      where,
      orderBy: [{ confidenceScore: "desc" }, { postedAt: "desc" }, { createdAt: "desc" }],
      skip: offset,
      take: limit,
      select: {
        id: true,
        title: true,
        companyName: true,
        location: true,
        category: true,
        employmentType: true,
        source: true,
        sourceUrl: true,
        applyUrl: true,
        postedAt: true,
        status: true,
        confidenceScore: true,
        lastVerifiedAt: true,
        firstSeenAt: true,
      },
    }),
  ]);

  // Aggregate stats (for dashboard)
  const [activeCount, likelyClosedCount, closedCount] = await prisma.$transaction([
    prisma.job.count({ where: { status: "active" } }),
    prisma.job.count({ where: { status: "likely_closed" } }),
    prisma.job.count({ where: { status: "closed" } }),
  ]);

  return NextResponse.json({
    jobs,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
    stats: {
      active: activeCount,
      likelyClosed: likelyClosedCount,
      closed: closedCount,
    },
  });
}

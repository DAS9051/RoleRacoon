import { PrismaClient, JobCategory, JobStatus } from "@prisma/client";

const prisma = new PrismaClient();

const now = new Date();
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

const sampleJobs = [
  // ── Active SWE roles ─────────────────────────────────────────────────────────
  {
    title: "Senior Software Engineer – Backend",
    companyName: "Shopify",
    location: "Toronto, ON (Hybrid)",
    category: JobCategory.swe,
    employmentType: "Full-time",
    source: "greenhouse",
    sourceJobId: "gh-shopify-12301",
    sourceUrl: "https://boards.greenhouse.io/shopify/jobs/12301",
    applyUrl: "https://boards.greenhouse.io/shopify/jobs/12301#app",
    description:
      "Join our platform team building distributed systems that power millions of merchants worldwide.",
    postedAt: daysAgo(2),
    status: JobStatus.active,
    confidenceScore: 92,
    lastVerifiedAt: daysAgo(0),
  },
  {
    title: "Staff Engineer – Infrastructure",
    companyName: "Wealthsimple",
    location: "Toronto, ON (Remote-friendly)",
    category: JobCategory.swe,
    employmentType: "Full-time",
    source: "lever",
    sourceJobId: "lv-ws-9901",
    sourceUrl: "https://jobs.lever.co/wealthsimple/9901",
    applyUrl: "https://jobs.lever.co/wealthsimple/9901/apply",
    description:
      "Lead infrastructure reliability and scaling efforts for Canada's largest fintech platform.",
    postedAt: daysAgo(5),
    status: JobStatus.active,
    confidenceScore: 87,
    lastVerifiedAt: daysAgo(1),
  },
  {
    title: "Frontend Engineer – Design Systems",
    companyName: "Faire",
    location: "Toronto, ON (Hybrid)",
    category: JobCategory.swe,
    employmentType: "Full-time",
    source: "greenhouse",
    sourceJobId: "gh-faire-8820",
    sourceUrl: "https://boards.greenhouse.io/faire/jobs/8820",
    applyUrl: "https://boards.greenhouse.io/faire/jobs/8820#app",
    description: "Build and maintain accessible React component libraries used across our product.",
    postedAt: daysAgo(3),
    status: JobStatus.active,
    confidenceScore: 90,
    lastVerifiedAt: daysAgo(0),
  },
  {
    title: "Software Engineer – Mobile (iOS)",
    companyName: "Ritual",
    location: "Toronto, ON (On-site)",
    category: JobCategory.swe,
    employmentType: "Full-time",
    source: "lever",
    sourceJobId: "lv-ritual-4452",
    sourceUrl: "https://jobs.lever.co/ritual/4452",
    applyUrl: "https://jobs.lever.co/ritual/4452/apply",
    description: "Own the iOS app experience for millions of daily coffee and food orders.",
    postedAt: daysAgo(7),
    status: JobStatus.active,
    confidenceScore: 78,
    lastVerifiedAt: daysAgo(1),
  },
  // ── Data roles ────────────────────────────────────────────────────────────────
  {
    title: "Senior Data Engineer",
    companyName: "Rogers Communications",
    location: "Toronto, ON (Hybrid)",
    category: JobCategory.data,
    employmentType: "Full-time",
    source: "workday",
    sourceJobId: "wd-rogers-77001",
    sourceUrl: "https://rogers.wd3.myworkdayjobs.com/Rogers_External/job/Toronto/Senior-Data-Engineer_R77001",
    applyUrl: null,
    description: "Design and maintain large-scale data pipelines on GCP and Spark.",
    postedAt: daysAgo(4),
    status: JobStatus.active,
    confidenceScore: 81,
    lastVerifiedAt: daysAgo(1),
  },
  {
    title: "Data Scientist – Growth",
    companyName: "Clio",
    location: "Toronto, ON (Remote)",
    category: JobCategory.data,
    employmentType: "Full-time",
    source: "greenhouse",
    sourceJobId: "gh-clio-3317",
    sourceUrl: "https://boards.greenhouse.io/clio/jobs/3317",
    applyUrl: "https://boards.greenhouse.io/clio/jobs/3317#app",
    description:
      "Use causal inference and ML to drive growth experiments across our legal tech platform.",
    postedAt: daysAgo(6),
    status: JobStatus.active,
    confidenceScore: 85,
    lastVerifiedAt: daysAgo(0),
  },
  // ── Research roles ────────────────────────────────────────────────────────────
  {
    title: "Research Scientist – NLP",
    companyName: "Cohere",
    location: "Toronto, ON (Hybrid)",
    category: JobCategory.research,
    employmentType: "Full-time",
    source: "greenhouse",
    sourceJobId: "gh-cohere-6680",
    sourceUrl: "https://boards.greenhouse.io/cohere/jobs/6680",
    applyUrl: "https://boards.greenhouse.io/cohere/jobs/6680#app",
    description:
      "Publish novel research and ship production LLMs with our world-class NLP team in Toronto.",
    postedAt: daysAgo(1),
    status: JobStatus.active,
    confidenceScore: 95,
    lastVerifiedAt: daysAgo(0),
  },
  {
    title: "ML Research Engineer",
    companyName: "Vector Institute",
    location: "Toronto, ON (On-site)",
    category: JobCategory.research,
    employmentType: "Full-time",
    source: "lever",
    sourceJobId: "lv-vector-2201",
    sourceUrl: "https://jobs.lever.co/vectorinstitute/2201",
    applyUrl: "https://jobs.lever.co/vectorinstitute/2201/apply",
    description: "Bridge fundamental ML research and real-world applications with faculty affiliates.",
    postedAt: daysAgo(9),
    status: JobStatus.active,
    confidenceScore: 74,
    lastVerifiedAt: daysAgo(2),
  },
  // ── Likely-closed roles (anti-ghost demo) ─────────────────────────────────────
  {
    title: "Backend Engineer – Payments",
    companyName: "Stripe",
    location: "Toronto, ON (Hybrid)",
    category: JobCategory.swe,
    employmentType: "Full-time",
    source: "greenhouse",
    sourceJobId: "gh-stripe-5510",
    sourceUrl: "https://boards.greenhouse.io/stripe/jobs/5510",
    applyUrl: "https://boards.greenhouse.io/stripe/jobs/5510#app",
    description: "Help build the financial infrastructure of the internet.",
    postedAt: daysAgo(25),
    status: JobStatus.likely_closed,
    confidenceScore: 48,
    lastVerifiedAt: daysAgo(5),
  },
  {
    title: "Data Analyst – Marketing",
    companyName: "PointClickCare",
    location: "Mississauga, ON (Hybrid)",
    category: JobCategory.data,
    employmentType: "Full-time",
    source: "workday",
    sourceJobId: "wd-pcc-10032",
    sourceUrl: "https://pointclickcare.wd1.myworkdayjobs.com/en-US/PointClickCare/job/Mississauga-Ontario/Data-Analyst---Marketing_R10032",
    applyUrl: null,
    description: "Analyze marketing funnel data to drive pipeline growth for enterprise healthcare software.",
    postedAt: daysAgo(22),
    status: JobStatus.likely_closed,
    confidenceScore: 42,
    lastVerifiedAt: daysAgo(8),
  },
  // ── Closed roles (hard ghost) ─────────────────────────────────────────────────
  {
    title: "Software Engineer – Platform",
    companyName: "Aviva Canada",
    location: "Toronto, ON",
    category: JobCategory.swe,
    employmentType: "Full-time",
    source: "workday",
    sourceJobId: "wd-aviva-8899",
    sourceUrl: "https://aviva.wd3.myworkdayjobs.com/External/job/Toronto/Software-Engineer_R8899",
    applyUrl: null,
    description: "Build modern cloud-native platforms for one of Canada's largest insurers.",
    postedAt: daysAgo(45),
    status: JobStatus.closed,
    confidenceScore: 12,
    lastVerifiedAt: daysAgo(3),
  },
  {
    title: "Research Engineer – Computer Vision",
    companyName: "Layer6 AI",
    location: "Toronto, ON",
    category: JobCategory.research,
    employmentType: "Full-time",
    source: "lever",
    sourceJobId: "lv-layer6-887",
    sourceUrl: "https://jobs.lever.co/layer6/887",
    applyUrl: "https://jobs.lever.co/layer6/887/apply",
    description: "Conduct applied CV research integrated directly into TD Bank products.",
    postedAt: daysAgo(60),
    status: JobStatus.closed,
    confidenceScore: 8,
    lastVerifiedAt: daysAgo(4),
  },
];

const sourceConfigs = [
  { source: "greenhouse", enabled: true, rateLimitPerMin: 20, notes: "Public JSON API" },
  { source: "lever", enabled: true, rateLimitPerMin: 15, notes: "Public JSON API" },
  {
    source: "workday",
    enabled: true,
    rateLimitPerMin: 5,
    notes: "Best-effort HTML scraping; may require Playwright for JS-heavy pages",
  },
  {
    source: "linkedin",
    enabled: false,
    rateLimitPerMin: 2,
    notes: "Placeholder — requires auth or paid API; disabled by default",
  },
  {
    source: "indeed",
    enabled: false,
    rateLimitPerMin: 2,
    notes: "Placeholder — requires Indeed Publisher API; disabled by default",
  },
];

async function main() {
  console.log("Seeding database...");

  // Upsert source configs
  for (const config of sourceConfigs) {
    await prisma.sourceConfig.upsert({
      where: { source: config.source },
      update: config,
      create: config,
    });
  }
  console.log(`  ✓ ${sourceConfigs.length} source configs`);

  // Upsert jobs
  let inserted = 0;
  for (const job of sampleJobs) {
    await prisma.job.upsert({
      where: { sourceUrl: job.sourceUrl },
      update: { ...job, lastSeenAt: now },
      create: { ...job, firstSeenAt: daysAgo(1), lastSeenAt: now },
    });
    inserted++;
  }
  console.log(`  ✓ ${inserted} sample jobs`);

  // Create a sample scrape run
  await prisma.scrapeRun.create({
    data: {
      source: "seed",
      startedAt: daysAgo(1),
      finishedAt: daysAgo(1),
      status: "success",
      jobsFetched: sampleJobs.length,
      jobsInserted: sampleJobs.length,
      jobsUpdated: 0,
      errors: [],
    },
  });

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runDailyBillingJob } from "@/lib/cron-billing";

function isAuthorizedCronRequest(request: NextRequest): boolean {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) {
    return false;
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return false;
  }

  const providedToken = authHeader.slice("Bearer ".length).trim();
  const providedBuf = Buffer.from(providedToken, "utf8");
  const expectedBuf = Buffer.from(expectedSecret, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(providedBuf, expectedBuf);
}

async function handleCronBilling(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Token CRON_SECRET tidak valid." },
      { status: 401 },
    );
  }

  const summary = await runDailyBillingJob({
    actorUserId: null,
    actorLabel: "SYSTEM_CRON",
  });

  return NextResponse.json({
    ok: true,
    ...summary,
  });
}

export async function GET(request: NextRequest) {
  return handleCronBilling(request);
}

export async function POST(request: NextRequest) {
  return handleCronBilling(request);
}

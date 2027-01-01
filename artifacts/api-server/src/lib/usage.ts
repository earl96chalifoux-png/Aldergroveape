import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { dailyUsageTable } from "@workspace/db";

export type UsageCounter =
  | "appViews"
  | "communityOpens"
  | "communityPosts"
  | "ownerChatMessages"
  | "paymentConfirmations"
  | "paymentFailures"
  | "marketQuoteRequests"
  | "marketSimulations";

export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export async function incrementUsage(counter: UsageCounter): Promise<void> {
  const day = utcDay();
  const column = dailyUsageTable[counter];
  await db
    .insert(dailyUsageTable)
    .values({ day, [counter]: 1 })
    .onConflictDoUpdate({
      target: dailyUsageTable.day,
      set: { [counter]: sql`${column} + 1` },
    });
}

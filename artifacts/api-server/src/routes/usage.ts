import { Router, type IRouter } from "express";
import { RecordUsageEventBody } from "@workspace/api-zod";
import { getClerkUserId } from "../lib/auth";
import { incrementUsage } from "../lib/usage";

const router: IRouter = Router();

router.post("/usage/events", async (req, res) => {
  const parsed = RecordUsageEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Unsupported usage event." });
    return;
  }

  if (parsed.data.event === "market_simulation" && !getClerkUserId(req)) {
    res.status(401).json({ error: "Sign in is required to record a market simulation." });
    return;
  }

  const counter = ({
    app_view: "appViews",
    community_open: "communityOpens",
    market_simulation: "marketSimulations",
  } as const)[parsed.data.event];
  await incrementUsage(counter);
  res.status(204).end();
});

export default router;

import { Router, type IRouter } from "express";
import { RecordUsageEventBody } from "@workspace/api-zod";
import { incrementUsage } from "../lib/usage";

const router: IRouter = Router();

router.post("/usage/events", async (req, res) => {
  const parsed = RecordUsageEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Unsupported usage event." });
    return;
  }

  await incrementUsage(parsed.data.event === "app_view" ? "appViews" : "communityOpens");
  res.status(204).end();
});

export default router;

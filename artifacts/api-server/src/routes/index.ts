import { Router, type IRouter } from "express";
import healthRouter from "./health";
import communityRouter from "./community";
import usageRouter from "./usage";
import commanderRouter from "./commander";
import membersRouter from "./members";
import walletsRouter from "./wallets";
import solPaymentsRouter from "./sol-payments";
import marketQuotesRouter from "./market-quotes";

const router: IRouter = Router();

router.use(healthRouter);
router.use(communityRouter);
router.use(usageRouter);
router.use(commanderRouter);
router.use(membersRouter);
router.use(walletsRouter);
router.use(solPaymentsRouter);
router.use(marketQuotesRouter);

export default router;

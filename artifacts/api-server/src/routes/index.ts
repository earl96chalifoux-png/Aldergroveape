import { Router, type IRouter } from "express";
import healthRouter from "./health";
import communityRouter from "./community";
import usageRouter from "./usage";
import commanderRouter from "./commander";

const router: IRouter = Router();

router.use(healthRouter);
router.use(communityRouter);
router.use(usageRouter);
router.use(commanderRouter);

export default router;

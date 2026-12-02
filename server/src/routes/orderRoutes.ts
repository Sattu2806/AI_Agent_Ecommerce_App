import { Router } from "express";
import { authMiddleware, optionalAuthMiddleware } from "../middleware/authMiddleware.js";
import * as orders from "../controllers/orderController.js";

const router = Router();

router.post("/checkout", optionalAuthMiddleware, orders.createCheckoutSession);
router.get("/confirm", orders.confirmCheckout);
router.get("/my", authMiddleware, orders.getMyOrders);
router.post("/:orderId/cancel", authMiddleware, orders.cancelMyOrder);

export default router;

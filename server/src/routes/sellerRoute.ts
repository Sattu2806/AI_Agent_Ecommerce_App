import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import * as productController from "../controllers/productController.js"
import * as sellerController from "../controllers/sellerController.js";
import { updateOrderStatusAsSeller } from "../controllers/orderController.js";

const router = Router();

router.use(authMiddleware);
router.get("/me", sellerController.getMe);
router.patch("/me", sellerController.updateMe);
router.post("/setup", sellerController.setupStore);
router.get("/dashboard", sellerController.getDashboard);
router.post("/products", productController.createProduct);
router.patch("/products/:productId", productController.updateMyProduct);
router.patch("/orders/:orderId/status", updateOrderStatusAsSeller);
export default router;

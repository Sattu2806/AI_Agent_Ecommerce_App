import { Router } from "express";
import {
  getProduct,
  listProducts,
  getTrending,
  searchProducts,
  createReview,
} from "../controllers/productController.js";
import { optionalAuthMiddleware } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", listProducts);
router.get("/trending", getTrending);
router.get("/search", searchProducts);
router.get("/:productId", getProduct);
router.post("/:productId/reviews", optionalAuthMiddleware, createReview);

export default router;

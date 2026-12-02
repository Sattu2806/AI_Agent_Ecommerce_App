import { Router } from "express";
import multer from "multer";
import { authMiddleware, optionalAuthMiddleware } from "../middleware/authMiddleware.js";
import * as ai from "../controllers/aiController.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

router.get("/status", ai.aiStatus);
router.post("/search", upload.single("file"), ai.aiSearch);
router.post("/chat", optionalAuthMiddleware, ai.assistantChat);
router.post("/store-setup", authMiddleware, ai.storeSetupChat);
router.post("/generate-product", authMiddleware, upload.single("file"), ai.generateProduct);

export default router;

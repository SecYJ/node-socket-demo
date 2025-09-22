import { Router } from "express";
import { greetController } from "../controllers/greetController.js";

const router = Router();

// Single API endpoint: GET /api/greet?name=YourName
router.get("/greet", greetController);

export default router;

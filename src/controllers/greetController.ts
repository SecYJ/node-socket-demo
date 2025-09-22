import type { Request, Response } from "express";
import { z } from "zod";

const querySchema = z.object({
	name: z.string().min(1).optional(),
});

export const greetController = (req: Request, res: Response) => {
	const parsed = querySchema.safeParse(req.query);
	if (!parsed.success) {
		return res.status(400).json({ error: parsed.error.flatten() });
	}
	const name = parsed.data.name ?? "world";
	res.json({ message: `Hello, ${name}!` });
};

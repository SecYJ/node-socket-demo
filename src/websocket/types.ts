import type { WebSocket } from "ws";
import { z } from "zod";

// Handshake query validation
export const handshakeQuerySchema = z.object({
	roomId: z.string().min(1, "roomId is required"),
	userName: z.string().min(1, "userName is required"),
});

export type HandshakeQuery = z.infer<typeof handshakeQuerySchema>;

// Client -> Server messages
export const clientMessageSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("chat"),
		text: z.string().min(1),
	}),
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;

// Server -> Client events
export const serverEventSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("joined"),
		roomId: z.string(),
		userName: z.string(),
	}),
	z.object({
		type: z.literal("history"),
		roomId: z.string(),
		messages: z.array(
			z.object({
				id: z.number(),
				roomId: z.string(),
				userName: z.string(),
				text: z.string(),
				timestamp: z.number(),
			})
		),
	}),
	z.object({
		type: z.literal("message"),
		payload: z.object({
			id: z.number(),
			roomId: z.string(),
			userName: z.string(),
			text: z.string(),
			timestamp: z.number(),
		}),
	}),
	z.object({
		type: z.literal("error"),
		code: z.number(),
		message: z.string(),
	}),
]);

export type ServerEvent = z.infer<typeof serverEventSchema>;

export interface ChatMessage {
	id: number;
	roomId: string;
	userName: string;
	text: string;
	timestamp: number; // epoch ms
}

export interface RoomState {
	clients: Set<WebSocket>;
	messages: ChatMessage[];
	nextMessageId: number;
}

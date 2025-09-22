import type { Server as HttpServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { URL } from "node:url";
import { PING_INTERVAL_MS, CLOSE_CODES } from "./constants.js";
import { handshakeQuerySchema, clientMessageSchema, type ServerEvent } from "./types.js";
import { joinRoom, leaveRoom, getClientContext, getRoomState, addMessage, broadcastToRoom } from "./roomManager.js";

export const setupWebSocket = (server: HttpServer) => {
	const wss = new WebSocketServer({ server });

	interface ExtendedWebSocket extends WebSocket {
		isAlive?: boolean;
	}

	// Heartbeat interval
	const interval = setInterval(() => {
		wss.clients.forEach((ws) => {
			const socket = ws as ExtendedWebSocket;
			if (socket.isAlive === false) {
				try {
					socket.terminate();
				} finally {
					leaveRoom(socket);
				}
				return;
			}
			socket.isAlive = false;
			socket.ping();
		});
	}, PING_INTERVAL_MS);

	wss.on("close", () => {
		clearInterval(interval);
	});

	wss.on("connection", (socket: ExtendedWebSocket, req) => {
		// Parse query params from the upgrade request
		try {
			const requestUrl = new URL(req.url ?? "", "http://localhost");
			const roomId = requestUrl.searchParams.get("roomId") ?? undefined;
			const userName = requestUrl.searchParams.get("userName") ?? undefined;
			const parsed = handshakeQuerySchema.safeParse({ roomId, userName });
			if (!parsed.success) {
				socket.close(CLOSE_CODES.BAD_REQUEST, "Invalid query params");
				return;
			}

			// Join room and set context
			joinRoom(parsed.data.roomId, parsed.data.userName, socket);

			// Mark alive and set up pong listener
			socket.isAlive = true;
			socket.on("pong", () => {
				socket.isAlive = true;
			});

			// Send joined ack
			const joinedEvent: ServerEvent = {
				type: "joined",
				roomId: parsed.data.roomId,
				userName: parsed.data.userName,
			};
			socket.send(JSON.stringify(joinedEvent));

			// Send history
			const room = getRoomState(parsed.data.roomId);
			if (room) {
				const historyEvent: ServerEvent = {
					type: "history",
					roomId: parsed.data.roomId,
					messages: room.messages,
				};
				socket.send(JSON.stringify(historyEvent));
			}
		} catch {
			socket.close(CLOSE_CODES.BAD_REQUEST, "Invalid connection request");
			return;
		}

		socket.on("message", (data) => {
			const raw = typeof data === "string" ? data : data.toString();
			let parsedJson: unknown;
			try {
				parsedJson = JSON.parse(raw);
			} catch {
				socket.send(JSON.stringify({ type: "error", code: 400, message: "Invalid JSON" }));
				return;
			}

			const parsedMessage = clientMessageSchema.safeParse(parsedJson);
			if (!parsedMessage.success) {
				socket.send(JSON.stringify({ type: "error", code: 400, message: "Invalid message" }));
				return;
			}

			const ctx = getClientContext(socket);
			if (!ctx.roomId || !ctx.userName) {
				socket.send(JSON.stringify({ type: "error", code: 400, message: "Not joined" }));
				return;
			}

			if (parsedMessage.data.type === "chat") {
				// Optional: enforce max length guard here if needed (constants can be added)
				const message = addMessage(ctx.roomId, ctx.userName, parsedMessage.data.text);
				broadcastToRoom(ctx.roomId, JSON.stringify({ type: "message", payload: message }));
			}
		});

		socket.on("close", () => {
			leaveRoom(socket);
		});
	});
};

import { WebSocket } from "ws";
import { MAX_ROOM_MESSAGES } from "./constants.js";
import type { ChatMessage, RoomState } from "./types.js";

const rooms: Map<string, RoomState> = new Map();
const clientToRoomId: WeakMap<WebSocket, string> = new WeakMap();
const clientToUserName: WeakMap<WebSocket, string> = new WeakMap();

export function joinRoom(roomId: string, userName: string, socket: WebSocket) {
	let room = rooms.get(roomId);
	if (!room) {
		room = { clients: new Set<WebSocket>(), messages: [], nextMessageId: 1 };
		rooms.set(roomId, room);
	}
	room.clients.add(socket);
	clientToRoomId.set(socket, roomId);
	clientToUserName.set(socket, userName);
}

export function leaveRoom(socket: WebSocket) {
	const roomId = clientToRoomId.get(socket);
	if (!roomId) return;
	const room = rooms.get(roomId);
	if (!room) return;
	room.clients.delete(socket);
	clientToRoomId.delete(socket);
	clientToUserName.delete(socket);
	if (room.clients.size === 0) {
		rooms.delete(roomId);
	}
}

export function getClientContext(socket: WebSocket) {
	return {
		roomId: clientToRoomId.get(socket),
		userName: clientToUserName.get(socket),
	};
}

export function getRoomState(roomId: string): RoomState | undefined {
	return rooms.get(roomId);
}

export function addMessage(roomId: string, userName: string, text: string): ChatMessage {
	const room = rooms.get(roomId);
	if (!room) {
		throw new Error("Room not found when adding message");
	}
	const message: ChatMessage = {
		id: room.nextMessageId++,
		roomId,
		userName,
		text,
		timestamp: Date.now(),
	};
	room.messages.push(message);
	if (room.messages.length > MAX_ROOM_MESSAGES) {
		room.messages.splice(0, room.messages.length - MAX_ROOM_MESSAGES);
	}
	return message;
}

export function broadcastToRoom(roomId: string, data: string | Buffer) {
	const room = rooms.get(roomId);
	if (!room) return;
	for (const client of room.clients) {
		if (client.readyState === WebSocket.OPEN) {
			client.send(data);
		}
	}
}

import "dotenv/config";
import express from "express";
import { createServer } from "node:http";
import routes from "./routes/index.js";
import { setupWebSocket } from "./websocket/wsServer.js";

const app = express();
app.use(express.json());

app.use("/api", routes);

const server = createServer(app);
setupWebSocket(server);

const PORT = process.env.PORT;

server.listen(PORT, () => {
	console.log(`HTTP server listening on http://localhost:${PORT}`);
});

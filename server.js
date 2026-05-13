const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

app.use(express.static(__dirname));

const io = new Server(server);
const ROOM = "sala1";
const MAX_USERS = 2;

io.on("connection", (socket) => {
  console.log("Usuario conectado:", socket.id);

  socket.on("join", () => {
    const clients = io.sockets.adapter.rooms.get(ROOM);
    const total = clients ? clients.size : 0;

    if (total >= MAX_USERS) {
      socket.emit("room-full");
      return;
    }

    socket.join(ROOM);
    console.log(`Usuario ${socket.id} entró a la sala`);

    const updatedClients = io.sockets.adapter.rooms.get(ROOM);
    const updatedTotal = updatedClients ? updatedClients.size : 0;

    socket.emit("joined");

    if (updatedTotal === 2) {
      socket.to(ROOM).emit("ready");
    }
  });

  socket.on("offer", (offer) => {
    socket.to(ROOM).emit("offer", offer);
  });

  socket.on("answer", (answer) => {
    socket.to(ROOM).emit("answer", answer);
  });

  socket.on("candidate", (candidate) => {
    socket.to(ROOM).emit("candidate", candidate);
  });

  socket.on("hangup", () => {
    socket.to(ROOM).emit("hangup");
  });

  socket.on("disconnect", () => {
    console.log("Usuario desconectado:", socket.id);
    socket.to(ROOM).emit("hangup");
  });
});

server.listen(3000, () => {
  console.log("Servidor en http://localhost:3000");
});
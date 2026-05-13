const socket = io();

const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");

const startButton = document.getElementById("startButton");
const muteButton = document.getElementById("muteButton");
const cameraButton = document.getElementById("cameraButton");
const hangupButton = document.getElementById("hangupButton");
const estado = document.getElementById("estado");

let localStream;
let peerConnection;
let audioMuted = false;
let cameraOff = false;

const config = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
};

startButton.onclick = iniciar;
muteButton.onclick = mutearAudio;
cameraButton.onclick = apagarCamara;
hangupButton.onclick = colgar;

async function iniciar() {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true
    });

    localVideo.srcObject = localStream;

    crearConexion();

    socket.emit("join");

    startButton.disabled = true;
    muteButton.disabled = false;
    cameraButton.disabled = false;
    hangupButton.disabled = false;

    estado.textContent = "Estado: esperando otro dispositivo...";
  } catch (error) {
    console.error(error);
    estado.textContent = "Estado: error al acceder a cámara o micrófono";
  }
}

function crearConexion() {
  peerConnection = new RTCPeerConnection(config);

  localStream.getTracks().forEach(track => {
    peerConnection.addTrack(track, localStream);
  });

  peerConnection.ontrack = (event) => {
    remoteVideo.srcObject = event.streams[0];
    estado.textContent = "Estado: llamada conectada";
  };

  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit("candidate", event.candidate);
    }
  };
}

function mutearAudio() {
  const audioTrack = localStream.getAudioTracks()[0];

  if (!audioTrack) return;

  audioMuted = !audioMuted;
  audioTrack.enabled = !audioMuted;

  muteButton.textContent = audioMuted ? "Activar audio" : "Mutear audio";
}

function apagarCamara() {
  const videoTrack = localStream.getVideoTracks()[0];

  if (!videoTrack) return;

  cameraOff = !cameraOff;
  videoTrack.enabled = !cameraOff;

  cameraButton.textContent = cameraOff ? "Encender cámara" : "Apagar cámara";
}

function colgar() {
  socket.emit("hangup");
  finalizarLlamada();
}

function finalizarLlamada() {
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }

  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
    localStream = null;
  }

  localVideo.srcObject = null;
  remoteVideo.srcObject = null;

  startButton.disabled = false;
  muteButton.disabled = true;
  cameraButton.disabled = true;
  hangupButton.disabled = true;

  muteButton.textContent = "Mutear audio";
  cameraButton.textContent = "Apagar cámara";

  audioMuted = false;
  cameraOff = false;

  estado.textContent = "Estado: llamada finalizada";
}

socket.on("joined", () => {
  estado.textContent = "Estado: conectado a la sala";
});

socket.on("room-full", () => {
  estado.textContent = "Estado: la sala ya tiene 2 dispositivos conectados";
  alert("La sala está llena. Solo se permiten 2 dispositivos.");

  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
  }

  localVideo.srcObject = null;

  startButton.disabled = false;
  muteButton.disabled = true;
  cameraButton.disabled = true;
  hangupButton.disabled = true;
});

socket.on("ready", async () => {
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);
  socket.emit("offer", offer);
});

socket.on("offer", async (offer) => {
  if (!peerConnection) {
    crearConexion();
  }

  await peerConnection.setRemoteDescription(offer);

  const answer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answer);

  socket.emit("answer", answer);
});

socket.on("answer", async (answer) => {
  await peerConnection.setRemoteDescription(answer);
});

socket.on("candidate", async (candidate) => {
  if (peerConnection) {
    await peerConnection.addIceCandidate(candidate);
  }
});

socket.on("hangup", () => {
  finalizarLlamada();
  estado.textContent = "Estado: el otro usuario colgó";
});
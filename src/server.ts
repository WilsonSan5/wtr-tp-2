import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import type { JoinRoomPayload, VotePayload } from "./types.js";
import {
    ROOMS,
    getParticipantsInRoom,
    getPollsWithResultsByRoom,
    isPseudoTakenInRoom,
    isValidRoom,
    participants,
    recordVote,
} from "./store.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const PORT = Number(process.env.PORT) || 3000;
export const server = app.listen(PORT, () =>
    console.log(`http://localhost:${PORT}`));

const io = new Server(server, {
    cors: {
        origin: `http://localhost:${PORT}`,
    },
});

io.on("connection", (socket) => {
    console.log("a user connected", socket.id);
    socket.emit("rooms:list", ROOMS);

    const leaveCurrentRoom = () => {
        const participant = participants.get(socket.id);
        if (!participant || !participant.room) return;

        const previousRoom = participant.room;
        socket.leave(previousRoom);
        participant.room = null;
        io.to(previousRoom).emit(
            "room:participants",
            getParticipantsInRoom(previousRoom),
        );
    };

    socket.on("room:join", ({ pseudo, room }: JoinRoomPayload) => {
        const cleanPseudo = pseudo?.trim();
        const cleanRoom = room?.trim();

        if (!cleanPseudo || !cleanRoom) {
            socket.emit("room:error", "Pseudo et nom de room requis.");
            return;
        }

        if (!isValidRoom(cleanRoom)) {
            socket.emit("room:error", "Room invalide.");
            return;
        }

        if (isPseudoTakenInRoom(cleanRoom, cleanPseudo, socket.id)) {
            socket.emit("room:error", "Ce pseudo est déjà pris dans cette room.");
            return;
        }

        leaveCurrentRoom();

        socket.join(cleanRoom);
        participants.set(socket.id, { pseudo: cleanPseudo, room: cleanRoom });

        socket.emit("room:joined", { pseudo: cleanPseudo, room: cleanRoom });
        io.to(cleanRoom).emit(
            "room:participants",
            getParticipantsInRoom(cleanRoom),
        );
        socket.emit("poll:list", getPollsWithResultsByRoom(cleanRoom));
    });

    socket.on("room:leave", () => {
        leaveCurrentRoom();
        socket.emit("room:left");
    });

    socket.on("vote", ({ pollId, choice }: VotePayload) => {
        const participant = participants.get(socket.id);
        if (!participant || !participant.room) {
            socket.emit("room:error", "Rejoins une room avant de voter.");
            return;
        }

        const updated = recordVote(
            pollId,
            participant.room,
            participant.pseudo,
            choice,
        );
        if (updated) {
            io.to(participant.room).emit(
                "poll:list",
                getPollsWithResultsByRoom(participant.room),
            );
        }
    });

    socket.on("disconnect", () => {
        const participant = participants.get(socket.id);
        const previousRoom = participant?.room ?? null;
        participants.delete(socket.id);

        if (previousRoom) {
            io.to(previousRoom).emit(
                "room:participants",
                getParticipantsInRoom(previousRoom),
            );
        }
        console.log("a user disconnected", socket.id);
    });
});

import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import type {
    AdminActionResponse,
    ClosePollPayload,
    DirectMessagePayload,
    JoinRoomPayload,
    LoginPayload,
    OpenPollPayload,
    VotePayload,
} from "./types.js";
import {
    ROOMS,
    closePollInRoom,
    getAllPollsWithResults,
    getAllRoomParticipants,
    getParticipantsInRoom,
    getPollsWithResultsByRoom,
    isPseudoTaken,
    isValidRoom,
    openPoll,
    participants,
    recordVote,
} from "./store.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "admin123";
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
        admin.emit("admin:participants", getAllRoomParticipants());
    };

    socket.on("auth:login", ({ pseudo }: LoginPayload) => {
        const cleanPseudo = pseudo?.trim();

        if (!cleanPseudo) {
            socket.emit("room:error", "Pseudo requis.");
            return;
        }

        if (isPseudoTaken(cleanPseudo, socket.id)) {
            socket.emit("room:error", "Ce pseudo est déjà utilisé.");
            return;
        }

        const existing = participants.get(socket.id);
        participants.set(socket.id, {
            pseudo: cleanPseudo,
            room: existing?.room ?? null,
        });

        socket.emit("auth:logged-in", { pseudo: cleanPseudo });
    });

    socket.on("room:join", ({ room }: JoinRoomPayload) => {
        const participant = participants.get(socket.id);
        if (!participant) {
            socket.emit("room:error", "Connecte-toi avec un pseudo d'abord.");
            return;
        }

        const cleanRoom = room?.trim();
        if (!cleanRoom || !isValidRoom(cleanRoom)) {
            socket.emit("room:error", "Salle invalide.");
            return;
        }

        if (participant.room === cleanRoom) {
            return;
        }

        leaveCurrentRoom();

        socket.join(cleanRoom);
        participant.room = cleanRoom;

        socket.emit("room:joined", {
            pseudo: participant.pseudo,
            room: cleanRoom,
        });
        io.to(cleanRoom).emit(
            "room:participants",
            getParticipantsInRoom(cleanRoom),
        );
        admin.emit("admin:participants", getAllRoomParticipants());
        socket.emit("poll:list", getPollsWithResultsByRoom(cleanRoom));
    });

    socket.on("room:leave", () => {
        leaveCurrentRoom();
        socket.emit("room:left");
    });

    socket.on("vote", ({ pollId, choice }: VotePayload) => {
        const participant = participants.get(socket.id);
        if (!participant || !participant.room) {
            socket.emit("vote:response", {
                ok: false,
                error: "Rejoins une salle avant de voter.",
            });
            return;
        }

        const res = recordVote(
            pollId,
            participant.room,
            participant.pseudo,
            choice,
        );
        socket.emit("vote:response", res);

        if (res.ok) {
            io.to(participant.room).emit(
                "poll:list",
                getPollsWithResultsByRoom(participant.room),
            );
            admin.emit("admin:polls", getAllPollsWithResults());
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
            admin.emit("admin:participants", getAllRoomParticipants());
        }
        console.log("a user disconnected", socket.id);
    });
});

const admin = io.of("/admin");

admin.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token || token !== ADMIN_TOKEN) {
        return next(new Error("unauthorized"));
    }
    next();
});

admin.on("connection", (socket) => {
    console.log("admin connected", socket.id);
    socket.emit("rooms:list", ROOMS);
    socket.emit("admin:polls", getAllPollsWithResults());
    socket.emit("admin:participants", getAllRoomParticipants());

    socket.on("announcement", (message: string) => {
        const cleanMessage = message?.trim();
        if (!cleanMessage) return;
        io.emit("announcement", cleanMessage);
    });

    socket.on(
        "admin:direct-message",
        (
            { socketId, message }: DirectMessagePayload,
            callback?: (res: AdminActionResponse) => void,
        ) => {
            const cleanMessage = message?.trim();
            if (!cleanMessage) {
                callback?.({ ok: false, error: "Le message est requis." });
                return;
            }

            const target = participants.get(socketId);
            if (!target || !target.room) {
                callback?.({
                    ok: false,
                    error: "Participant introuvable dans une salle.",
                });
                return;
            }

            io.to(socketId).emit("direct:message", cleanMessage);
            callback?.({
                ok: true,
                message: `Message envoyé à ${target.pseudo} (${target.room}).`,
            });
        },
    );

    socket.on(
        "poll:open",
        (
            payload: OpenPollPayload,
            callback?: (res: AdminActionResponse) => void,
        ) => {
            const res = openPoll(payload);
            if (res.ok && res.poll) {
                io.to(res.poll.room).emit(
                    "poll:list",
                    getPollsWithResultsByRoom(res.poll.room),
                );
                admin.emit("admin:polls", getAllPollsWithResults());
            }
            callback?.(res);
        },
    );

    socket.on(
        "poll:close",
        (
            payload: ClosePollPayload,
            callback?: (res: AdminActionResponse) => void,
        ) => {
            const res = closePollInRoom(payload?.room);
            if (res.ok && res.poll) {
                io.to(res.poll.room).emit(
                    "poll:list",
                    getPollsWithResultsByRoom(res.poll.room),
                );
                admin.emit("admin:polls", getAllPollsWithResults());
            }
            callback?.(res);
        },
    );
});

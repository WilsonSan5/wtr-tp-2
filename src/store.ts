import type {
    AdminActionResponse,
    AdminParticipant,
    OpenPollPayload,
    Participant,
    Poll,
    PollWithResults,
    Vote,
    VoteResponse,
} from "./types.js";

export const ROOMS = ["Salle 1", "Salle 2", "Salle 3"] as const;

export const isValidRoom = (room: string): boolean => {
    return (ROOMS as readonly string[]).includes(room);
};

export const participants = new Map<string, Participant>();

export const polls: Poll[] = [
    {
        id: 1,
        room: "Salle 1",
        question: "Meilleurs Films",
        choices: ["Interstellar", "Parasite", "Shutter Island"],
        open: true,
    },
    {
        id: 2,
        room: "Salle 2",
        question: "Meilleur Jeu",
        choices: ["GTA VI", "Phantom Blade 0", "Resident Evil Requiem"],
        open: true,
    },
    {
        id: 3,
        room: "Salle 3",
        question: "Meilleur Album",
        choices: ["Never Enough - Turnstile", "BE NOT AFRAID - Polyphia", "The darkest place I've ever been - LANDMVRKS"],
        open: true,
    },
];

export const votes: Vote[] = [];

let nextPollId = polls.length + 1;

const toPollWithResults = (poll: Poll): PollWithResults => {
    const results: Record<string, number> = {};
    for (const choice of poll.choices) {
        results[choice] = 0;
    }
    for (const vote of votes) {
        if (vote.pollId === poll.id && vote.choice in results) {
            results[vote.choice] = (results[vote.choice] ?? 0) + 1;
        }
    }
    return { ...poll, results };
};

export const getParticipantsInRoom = (room: string): Participant[] => {
    return Array.from(participants.values()).filter((p) => p.room === room);
};

export const getAllRoomParticipants = (): AdminParticipant[] => {
    const list: AdminParticipant[] = [];
    for (const [socketId, participant] of participants.entries()) {
        if (participant.room) {
            list.push({
                socketId,
                pseudo: participant.pseudo,
                room: participant.room,
            });
        }
    }
    return list;
};

export const isPseudoTaken = (
    pseudo: string,
    excludeSocketId?: string,
): boolean => {
    for (const [socketId, participant] of participants.entries()) {
        if (
            socketId !== excludeSocketId &&
            participant.pseudo.toLowerCase() === pseudo.toLowerCase()
        ) {
            return true;
        }
    }
    return false;
};

export const getPollsWithResultsByRoom = (room: string): PollWithResults[] => {
    return polls
        .filter((poll) => poll.room === room)
        .map(toPollWithResults);
};

export const getAllPollsWithResults = (): PollWithResults[] => {
    return polls.map(toPollWithResults);
};

export const openPoll = ({
    room,
    question,
    choices,
}: OpenPollPayload): AdminActionResponse => {
    const cleanRoom = room?.trim();
    if (!cleanRoom || !isValidRoom(cleanRoom)) {
        return { ok: false, error: "Salle invalide." };
    }

    const cleanQuestion = question?.trim();
    if (!cleanQuestion) {
        return { ok: false, error: "La question est requise." };
    }

    const cleanChoices = Array.isArray(choices)
        ? choices.map((c) => c.trim()).filter((c) => c.length > 0)
        : [];

    if (cleanChoices.length < 2 || cleanChoices.length > 4) {
        return { ok: false, error: "Un sondage doit avoir entre 2 et 4 choix." };
    }

    if (new Set(cleanChoices).size !== cleanChoices.length) {
        return { ok: false, error: "Les choix doivent être distincts." };
    }

    const alreadyOpen = polls.some((p) => p.room === cleanRoom && p.open);
    if (alreadyOpen) {
        return {
            ok: false,
            error: `Un sondage est déjà ouvert dans ${cleanRoom}.`,
        };
    }

    const poll: Poll = {
        id: nextPollId++,
        room: cleanRoom,
        question: cleanQuestion,
        choices: cleanChoices,
        open: true,
    };
    polls.push(poll);

    return {
        ok: true,
        message: `Sondage ouvert dans ${cleanRoom}.`,
        poll: toPollWithResults(poll),
    };
};

export const closePollInRoom = (room: string): AdminActionResponse => {
    const cleanRoom = room?.trim();
    if (!cleanRoom || !isValidRoom(cleanRoom)) {
        return { ok: false, error: "Salle invalide." };
    }

    const openPollInRoom = polls.find((p) => p.room === cleanRoom && p.open);
    if (!openPollInRoom) {
        return {
            ok: false,
            error: `Aucun sondage ouvert dans ${cleanRoom}.`,
        };
    }

    openPollInRoom.open = false;

    return {
        ok: true,
        message: `Sondage clos dans ${cleanRoom}.`,
        poll: toPollWithResults(openPollInRoom),
    };
};

export const recordVote = (
    pollId: Poll["id"],
    room: string,
    pseudo: Participant["pseudo"],
    choice: string,
): VoteResponse => {
    const poll = polls.find((p) => p.id === pollId && p.room === room);
    if (!poll) {
        return { ok: false, error: "Sondage introuvable dans cette salle." };
    }

    if (!poll.open) {
        return { ok: false, error: "Sondage clos." };
    }

    if (!poll.choices.includes(choice)) {
        return { ok: false, error: "Choix inconnu." };
    }

    const alreadyVoted = votes.some(
        (v) => v.pollId === pollId && v.pseudo === pseudo,
    );
    if (alreadyVoted) {
        return { ok: false, error: "Vote déjà fait." };
    }

    votes.push({ pollId, pseudo, choice });
    return { ok: true, message: "Vote accepté." };
};

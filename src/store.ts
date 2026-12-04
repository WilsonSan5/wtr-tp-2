import type { Participant, Poll, PollWithResults, Vote } from "./types.js";

export const ROOMS = ["Poll 1", "Poll 2", "Poll 3"] as const;

export const isValidRoom = (room: string): boolean => {
    return (ROOMS as readonly string[]).includes(room);
};

export const participants = new Map<string, Participant>();

export const polls: Poll[] = [
    {
        id: 1,
        room: "Poll 1",
        question: "Meilleurs Films",
        choices: ["Interstellar", "Parasite", "Shutter Island"],
        open: true,
    },
    {
        id: 2,
        room: "Poll 2",
        question: "Meilleur Jeu",
        choices: ["GTA VI", "Phantom Blade 0", "Resident Evil Requiem"],
        open: true,
    },
    {
        id: 3,
        room: "Poll 3",
        question: "Meilleur Album",
        choices: ["Never Enough - Turnstile", "BE NOT AFRAID - Polyphia", "The darkest place I've ever been - LANDMVRKS"],
        open: true,
    },
];

export const votes: Vote[] = [];

export const getParticipantsInRoom = (room: string): Participant[] => {
    return Array.from(participants.values()).filter((p) => p.room === room);
};

export const isPseudoTakenInRoom = (
    room: string,
    pseudo: string,
    excludeSocketId?: string,
): boolean => {
    for (const [socketId, participant] of participants.entries()) {
        if (
            socketId !== excludeSocketId &&
            participant.room === room &&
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
        .map((poll) => {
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
        });
};

export const recordVote = (
    pollId: Poll["id"],
    room: string,
    pseudo: Participant["pseudo"],
    choice: string,
): boolean => {
    const poll = polls.find((p) => p.id === pollId && p.room === room);
    if (!poll || !poll.open || !poll.choices.includes(choice)) {
        return false;
    }

    const existingVote = votes.find(
        (v) => v.pollId === pollId && v.pseudo === pseudo,
    );
    if (existingVote) {
        existingVote.choice = choice;
    } else {
        votes.push({ pollId, pseudo, choice });
    }
    return true;
};

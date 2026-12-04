export type Participant = {
    pseudo: string;
    room: string | null;
};

export type Poll = {
    id: number;
    room: string;
    question: string;
    choices: string[];
    open: boolean;
};

export type Vote = {
    pollId: Poll["id"];
    pseudo: Participant["pseudo"];
    choice: string;
};

export type LoginPayload = {
    pseudo: string;
};

export type JoinRoomPayload = {
    room: string;
};

export type VotePayload = {
    pollId: Poll["id"];
    choice: string;
};

export type PollWithResults = Poll & {
    results: Record<string, number>;
};
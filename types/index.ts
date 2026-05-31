export interface VoteOption {
  id: string;
  text: string;
  votes: number;
}

export interface Poll {
  id: string;
  title: string;
  description: string;
  options: VoteOption[];
  isMultiple: boolean;
  deadline: string;
  isAnonymous: boolean;
  createdAt: string;
  participantCount: number;
}

export interface VoteRecord {
  pollId: string;
  optionIds: string[];
  userFingerprint: string;
  votedAt: string;
}

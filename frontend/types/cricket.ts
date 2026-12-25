export type UserRole = 'fan' | 'admin';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface BallEvent {
  type: 'ball';
  matchId: string;
  gameId: number;
  seq: number;
  innings: number;
  over: number;
  delivery: number;
  runs: number;
  extras: number;
  extraType: 'NONE' | 'WIDE' | 'NO_BALL';
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string;
  isFreeHit: boolean;
  batsman: string;
  bowler: string;
  batterRuns?: number;
  milestone?: 'FIFTY' | 'CENTURY' | null;
  score: {
    runs: number;
    wickets: number;
    overs: string;
    runRate: number;
  };
}

export interface CommentaryItem {
  id?: number;
  seq: number;
  text: string;
  generation_status?: 'PENDING' | 'AI' | 'FALLBACK';
}

export interface ChatItem {
  id: number;
  matchId: string;
  userId: number;
  userName: string;
  text: string;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  name: string;
  totalPoints: number;
  correctPredictions: number;
  totalPredictions: number;
  currentStreak?: number;
  bestStreak?: number;
  achievements?: string[];
  accuracy: number;
}

import { prisma } from "@ai-assess/db";
import type { ProfileSummary } from "@ai-assess/types";

type RankedEntry = {
  userId: string;
  username: string;
  displayName: string | null;
  solvedCount: number;
  averageScore: number;
  averageQualityScore: number;
  approxTokensUsed: number;
  rank: number;
};

function average(values: number[]) {
  if (values.length === 0) return 0;
  return Number(
    (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)
  );
}

export class ProfileService {
  async getLeaderboard(): Promise<RankedEntry[]> {
    const users = await prisma.user.findMany({
      include: {
        submissions: {
          include: { challenge: true },
        },
      },
    });

    const rankedEntries: Omit<RankedEntry, "rank">[] = users
      .map((user: (typeof users)[number]) => {
        const solved = user.submissions.filter(
          (submission: (typeof user.submissions)[number]) => submission.status === "passed"
        );
        return {
          userId: user.id,
          username: user.username,
          displayName: user.displayName,
          solvedCount: solved.length,
          averageScore: average(
            user.submissions.map(
              (submission: (typeof user.submissions)[number]) => submission.overallScore
            )
          ),
          averageQualityScore: average(
            user.submissions.map(
              (submission: (typeof user.submissions)[number]) => submission.qualityScore
            )
          ),
          approxTokensUsed: user.submissions.reduce(
            (sum: number, submission: (typeof user.submissions)[number]) =>
              sum + submission.approxTokensUsed,
            0
          ),
        };
      });

    return rankedEntries
      .sort((left, right) => {
        if (right.solvedCount !== left.solvedCount) {
          return right.solvedCount - left.solvedCount;
        }
        return right.averageScore - left.averageScore;
      })
      .map((entry, index) => ({
        ...entry,
        rank: index + 1,
      }));
  }

  async getProfileByUsername(username: string): Promise<ProfileSummary | null> {
    const [user, leaderboard] = await Promise.all([
      prisma.user.findUnique({
        where: { username },
        include: {
          submissions: {
            include: { challenge: true },
            orderBy: { createdAt: "desc" },
          },
        },
      }),
      this.getLeaderboard(),
    ]);

    if (!user) return null;

    const attemptedCount = user.submissions.length;
    const solved = user.submissions.filter(
      (submission: (typeof user.submissions)[number]) => submission.status === "passed"
    );
    const strengthsMap = new Map<string, { total: number; solves: number }>();

    for (const submission of solved) {
      const key = submission.challenge.category;
      const current = strengthsMap.get(key) || { total: 0, solves: 0 };
      current.total += submission.overallScore;
      current.solves += 1;
      strengthsMap.set(key, current);
    }

    return {
      user: {
        id: user.id,
        firebaseUid: user.firebaseUid,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        bio: user.bio,
        role: user.role as "candidate" | "recruiter",
      },
      solvedCount: solved.length,
      attemptedCount,
      acceptanceRate:
        attemptedCount === 0 ? 0 : Number(((solved.length / attemptedCount) * 100).toFixed(2)),
      averageScore: average(
        user.submissions.map(
          (submission: (typeof user.submissions)[number]) => submission.overallScore
        )
      ),
      averageQualityScore: average(
        user.submissions.map((submission: (typeof user.submissions)[number]) => submission.qualityScore)
      ),
      averageSpeedScore: average(
        user.submissions.map((submission: (typeof user.submissions)[number]) => submission.speedScore)
      ),
      averageEfficiencyScore: average(
        user.submissions.map((submission: (typeof user.submissions)[number]) => submission.efficiencyScore)
      ),
      approxTokensUsed: user.submissions.reduce(
        (sum: number, submission: (typeof user.submissions)[number]) =>
          sum + submission.approxTokensUsed,
        0
      ),
      rank: leaderboard.find((entry) => entry.userId === user.id)?.rank || leaderboard.length + 1,
      recentSubmissions: user.submissions.slice(0, 8) as any,
      strengths: [...strengthsMap.entries()]
        .map(([category, value]) => ({
          category,
          solves: value.solves,
          averageScore: Number((value.total / value.solves).toFixed(2)),
        }))
        .sort((left, right) => right.averageScore - left.averageScore),
    };
  }
}

export const profileService = new ProfileService();

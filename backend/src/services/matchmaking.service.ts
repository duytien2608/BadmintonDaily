import { PrismaClient, SessionPlayer } from '@prisma/client';

export class MatchmakingService {
  constructor(private prisma: PrismaClient) { }

  async autoMatchmake(sessionId: string) {
    // 1. Lấy thông tin session
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        courts: true,
        matches: { where: { status: 'ONGOING' } }
      }
    });

    if (!session || session.status !== 'IN_PROGRESS') return;

    // Các sân đang trống
    const ongoingCourtIds = new Set(session.matches.map((m: any) => m.courtId));
    const emptyCourtsList = session.courts.filter((c: any) => !ongoingCourtIds.has(c.id));
    const emptyCourts = emptyCourtsList.length;
    if (emptyCourts <= 0) return; // Không còn sân trống

    // 2. Lấy danh sách người chơi đang ở trạng thái WAITING
    const waitingPlayers = await this.prisma.sessionPlayer.findMany({
      where: {
        sessionId: sessionId,
        status: 'WAITING'
      },
      include: {
        user: true // Kèm thông tin user để lấy trình độ (level)
      },
      orderBy: [
        { totalGames: 'asc' }, // Ưu tiên 1: Ít trận nhất
        { queueEnteredAt: 'asc' } // Ưu tiên 2: Chờ lâu nhất
      ]
    });

    const neededPlayers = emptyCourts * 4;

    // Nếu không đủ người cho 1 sân (ít nhất 4 người), chưa thể chia trận
    if (waitingPlayers.length < 4) return;

    // Lấy số lượng người chơi vừa đủ để xếp vào các sân trống (hoặc tối đa số người đang có chia hết cho 4)
    const playersToMatch = waitingPlayers.slice(0, Math.min(neededPlayers, Math.floor(waitingPlayers.length / 4) * 4));

    const levelWeight: Record<string, number> = {
      'Y': 1, 'Y+': 2, 'TB-': 3, 'TB': 4, 'TB+': 5, 'TBK': 6
    };

    // Thực hiện chia các đội cho từng sân
    for (let i = 0; i < playersToMatch.length; i += 4) {
      const matchGroup = playersToMatch.slice(i, i + 4);

      // Sắp xếp lại nhóm 4 người này theo trình độ (level) từ cao xuống thấp
      // (Nếu level bằng nhau thì ưu tiên người có totalPointsDiff thấp hơn)
      matchGroup.sort((a: any, b: any) => {
        const weightA = levelWeight[a.user.level] || 4;
        const weightB = levelWeight[b.user.level] || 4;

        if (weightB !== weightA) {
          return weightB - weightA;
        }
        return b.totalPointsDiff - a.totalPointsDiff;
      });

      // Cách chia cân bằng: Người giỏi nhất (0) cặp với yếu nhất (3) vs Giỏi nhì (1) cặp yếu nhì (2)
      const team1 = [matchGroup[0], matchGroup[3]];
      const team2 = [matchGroup[1], matchGroup[2]];

      // Lấy ID sân trống tiếp theo
      const targetCourtId = emptyCourtsList.shift()?.id;
      if (!targetCourtId) break;

      // Tạo Match trong Database
      const newMatch = await this.prisma.match.create({
        data: {
          sessionId,
          courtId: targetCourtId,
          status: 'ONGOING',
          players: {
            create: [
              ...team1.map(p => ({ userId: p.userId, team: 1 })),
              ...team2.map(p => ({ userId: p.userId, team: 2 }))
            ]
          }
        }
      });

      // Cập nhật trạng thái người chơi thành PLAYING
      await this.prisma.sessionPlayer.updateMany({
        where: { id: { in: matchGroup.map(p => p.id) } },
        data: { status: 'PLAYING', totalGames: { increment: 1 } }
      });
    }

    return true;
  }
}

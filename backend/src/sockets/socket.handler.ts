import { Server, Socket } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import { MatchmakingService } from '../services/matchmaking.service';

export const setupSocketHandlers = (io: Server, prisma: PrismaClient) => {
  const matchmaker = new MatchmakingService(prisma);

  io.on('connection', (socket: Socket) => {
    console.log(`User connected: ${socket.id}`);

    // Tham gia vào phòng của 1 Session cụ thể (Dành cho Player & Host)
    socket.on('joinSession', async ({ sessionId, userId }) => {
      socket.join(sessionId);
      console.log(`User ${userId} joined session ${sessionId}`);

      // Tự động tạo session nếu chưa tồn tại (giúp các nút thêm sân/khách hoạt động)
      const session = await prisma.session.findUnique({ where: { id: sessionId } });
      if (!session) {
        await prisma.session.create({
          data: {
            id: sessionId,
            hostId: userId || 'unknown-host',
            status: 'OPEN'
          }
        });
      }

      // Add Host to SessionPlayer queue if not already
      if (userId) {
        const existingHost = await prisma.sessionPlayer.findFirst({
          where: { sessionId, userId }
        });
        if (!existingHost) {
          await prisma.sessionPlayer.create({
            data: { sessionId, userId, status: 'WAITING' }
          });
        }
      }

      // Gửi trạng thái hiện tại của session cho client vừa join
      const sessionState = await getSessionState(prisma, sessionId);
      socket.emit('sessionState', sessionState);
    });

    // Tạo Giải Đấu
    socket.on('createTournamentSession', async ({ sessionId, userId, format, maxScore }) => {
      socket.join(sessionId);
      const existing = await prisma.session.findUnique({ where: { id: sessionId } });
      if (!existing) {
        await prisma.session.create({
          data: {
            id: sessionId,
            hostId: userId,
            type: 'TOURNAMENT',
            status: 'TOURNAMENT_SETUP',
            tournamentFormat: format || 'KNOCKOUT',
            tournamentMaxScore: maxScore || 21
          }
        });
      } else {
        await prisma.session.update({
          where: { id: sessionId },
          data: {
            tournamentFormat: format || 'KNOCKOUT',
            tournamentMaxScore: maxScore || 21
          }
        });
      }
      const sessionState = await getSessionState(prisma, sessionId);
      socket.emit('sessionState', sessionState);
    });

    // Tạo đội giải đấu tự động
    socket.on('generateTournamentTeams', async ({ sessionId, method }) => {
      const session = await prisma.session.findUnique({ where: { id: sessionId }, include: { players: { include: { user: true } } } });
      if (!session) return;
      
      await prisma.tournamentTeam.deleteMany({ where: { sessionId } });

      const uniquePlayersMap = new Map();
      session.players.forEach((p: any) => uniquePlayersMap.set(p.user.id, p.user));
      let players = Array.from(uniquePlayersMap.values()) as any[];

      for (let i = players.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [players[i], players[j]] = [players[j], players[i]];
      }

      const newTeams: any[] = [];
      for (let i = 0; i < players.length; i += 2) {
        if (i + 1 < players.length) {
          newTeams.push({
            sessionId,
            name: `Đội ${Math.floor(i/2) + 1}`,
            player1Id: players[i].id,
            player2Id: players[i+1].id
          });
        }
      }

      if (session.tournamentFormat === 'ROUND_ROBIN') {
        const numGroups = newTeams.length > 5 ? 2 : 1;
        newTeams.forEach((team, index) => {
          team.group = numGroups === 2 ? (index % 2 === 0 ? 'A' : 'B') : 'A';
        });
      }

      await prisma.tournamentTeam.createMany({ data: newTeams });
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Bắt đầu giải đấu
    socket.on('startTournament', async ({ sessionId }) => {
      const session = await prisma.session.findUnique({
        where: { id: sessionId },
        include: { tournamentTeams: true }
      });

      if (!session) return;

      await prisma.session.update({
        where: { id: sessionId },
        data: { status: 'TOURNAMENT_ONGOING' }
      });

      if (session.tournamentFormat === 'ROUND_ROBIN') {
        const groups = Array.from(new Set(session.tournamentTeams.map(t => t.group).filter(Boolean)));
        for (const g of groups) {
          const groupTeams = session.tournamentTeams.filter(t => t.group === g);
          for (let i = 0; i < groupTeams.length; i++) {
            for (let j = i + 1; j < groupTeams.length; j++) {
              await prisma.match.create({
                data: {
                  sessionId,
                  status: 'PENDING',
                  tournamentPhase: 'ROUND_ROBIN',
                  tournamentTeam1Id: groupTeams[i].id,
                  tournamentTeam2Id: groupTeams[j].id,
                }
              });
            }
          }
        }
      }

      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
      io.to(sessionId).emit('tournamentStarted');
    });

    // Giải Đấu: Tạo vòng loại trực tiếp
    socket.on('generateKnockout', async ({ sessionId }) => {
      const session = await prisma.session.findUnique({
        where: { id: sessionId },
        include: { tournamentTeams: true }
      });
      if (!session) return;

      const groups = ['A', 'B'];
      const topTeams: any = {};

      for (const g of groups) {
        const groupTeams = session.tournamentTeams
          .filter(t => t.group === g)
          .sort((a, b) => b.points - a.points || b.pointDiff - a.pointDiff);
        topTeams[g] = groupTeams.slice(0, 2); // Top 2
      }

      // Nếu có 2 bảng, đánh Bán kết chéo (Nhất A - Nhì B, Nhất B - Nhì A)
      if (topTeams['A'].length > 0 && topTeams['B'].length > 0) {
        const matches = [
          { team1: topTeams['A'][0], team2: topTeams['B'][1] },
          { team1: topTeams['B'][0], team2: topTeams['A'][1] }
        ];

        for (const m of matches) {
          if (m.team1 && m.team2) {
            await prisma.match.create({
              data: {
                sessionId,
                status: 'PENDING',
                tournamentPhase: 'SEMI_FINAL',
                tournamentTeam1Id: m.team1.id,
                tournamentTeam2Id: m.team2.id,
              }
            });
          }
        }
      } 
      // Nếu chỉ có 1 bảng, lấy top 2 đánh Chung kết luôn
      else if (topTeams['A'].length >= 2 && topTeams['B'].length === 0) {
        await prisma.match.create({
          data: {
            sessionId,
            status: 'PENDING',
            tournamentPhase: 'FINAL',
            tournamentTeam1Id: topTeams['A'][0].id,
            tournamentTeam2Id: topTeams['A'][1].id,
          }
        });
      }

      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Kết thúc buổi đánh
    socket.on('endSession', async ({ sessionId }) => {
      await prisma.session.update({
        where: { id: sessionId },
        data: { status: 'CLOSED' }
      });
      io.to(sessionId).emit('sessionEnded');
    });

    // Player thay đổi trạng thái (WAITING <-> PAUSED)
    socket.on('toggleStatus', async ({ sessionId, userId, status }) => {
      await prisma.sessionPlayer.updateMany({
        where: { sessionId, userId },
        data: { status }
      });

      // Broadcast trạng thái mới cho toàn bộ những người trong Session
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Host kích hoạt thuật toán chia sân thủ công
    socket.on('triggerMatchmaking', async ({ sessionId }) => {
      await matchmaker.autoMatchmake(sessionId);

      // Cập nhật giao diện mọi người sau khi đã chia trận xong
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);

      // Thông báo có trận mới
      io.to(sessionId).emit('matchCreated', { message: 'Trận đấu mới đã được sắp xếp!' });
    });

    // Host thêm sân
    socket.on('addCourt', async ({ sessionId, courtName }) => {
      await prisma.sessionCourt.create({
        data: {
          sessionId,
          name: courtName || 'Sân Mới'
        }
      });
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Host sửa thông tin sân
    socket.on('editCourt', async ({ sessionId, courtId, courtName, startTime, endTime }) => {
      await prisma.sessionCourt.update({
        where: { id: courtId },
        data: { name: courtName, startTime, endTime }
      });
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Host xóa sân
    socket.on('removeCourt', async ({ sessionId, courtId }) => {
      await prisma.sessionCourt.delete({
        where: { id: courtId }
      });
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Cài đặt thời gian sân
    socket.on('setSessionTime', async ({ sessionId, startTime, endTime }) => {
      await prisma.session.update({
        where: { id: sessionId },
        data: { startTime, endTime }
      });
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Gán người chơi vào sân (DRAFTING)
    socket.on('assignPlayerToCourt', async ({ sessionId, courtId, userId, team, matchId }) => {
      let match;
      if (matchId) {
        match = await prisma.match.findUnique({ where: { id: matchId } });
      } else {
        match = await prisma.match.findFirst({
          where: { sessionId, courtId, status: 'DRAFTING' }
        });
        if (!match) {
          match = await prisma.match.create({
            data: { sessionId, courtId, status: 'DRAFTING' }
          });
        }
      }

      if (match) {
        if (match.status === 'DRAFTING') {
          const otherDrafting = await prisma.matchPlayer.findFirst({
            where: {
              userId,
              match: { sessionId, status: 'DRAFTING', id: { not: match.id } }
            }
          });
          if (otherDrafting) return; // Prevent joining multiple DRAFTING matches
        }

        const existingPlayer = await prisma.matchPlayer.findFirst({
          where: { matchId: match.id, userId }
        });

        if (!existingPlayer) {
          await prisma.matchPlayer.create({
            data: { matchId: match.id, userId, team }
          });
        } else {
          await prisma.matchPlayer.update({
            where: { id: existingPlayer.id },
            data: { team }
          });
        }
      }

      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Giải Đấu: Đưa trận chờ lên sân
    socket.on('assignMatchToCourt', async ({ sessionId, matchId, courtId }) => {
      await prisma.match.update({
        where: { id: matchId },
        data: { courtId, status: 'ONGOING' }
      });
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Xóa người chơi khỏi sân
    socket.on('removePlayerFromCourt', async ({ sessionId, courtId, userId, matchId }) => {
      let match;
      if (matchId) {
        match = await prisma.match.findUnique({ where: { id: matchId } });
      } else {
        match = await prisma.match.findFirst({
          where: { sessionId, courtId, status: { in: ['ONGOING', 'DRAFTING'] } },
          orderBy: { createdAt: 'desc' }
        });
      }

      if (match) {
        const mp = await prisma.matchPlayer.findFirst({ where: { matchId: match.id, userId } });
        if (mp) {
          await prisma.matchPlayer.delete({ where: { id: mp.id } });

          if (match.status === 'ONGOING') {
            const sp = await prisma.sessionPlayer.findFirst({ where: { sessionId, userId } });
            if (sp) {
              await prisma.sessionPlayer.update({ where: { id: sp.id }, data: { status: 'WAITING' } });
            }
          }

          const remaining = await prisma.matchPlayer.count({ where: { matchId: match.id } });
          if (remaining === 0) {
            await prisma.match.delete({ where: { id: match.id } });
          }
        }
      }

      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Bắt đầu trận đấu
    socket.on('startMatch', async ({ sessionId, courtId }) => {
      const match = await prisma.match.findFirst({
        where: { sessionId, courtId, status: 'DRAFTING' },
        include: { players: true }
      });

      if (match) {
        const playerIds = match.players.map((p: any) => p.userId);
        const ongoingPlayers = await prisma.matchPlayer.findMany({
          where: {
            userId: { in: playerIds },
            match: { sessionId, status: 'ONGOING' }
          }
        });

        if (ongoingPlayers.length > 0) {
          socket.emit('errorMessage', 'Không thể bắt đầu: Có người chơi đang đánh ở sân khác.');
          return;
        }
        await prisma.match.update({
          where: { id: match.id },
          data: { status: 'ONGOING' }
        });

        for (const player of match.players) {
          const sp = await prisma.sessionPlayer.findFirst({ where: { sessionId, userId: player.userId } });
          if (sp) {
            await prisma.sessionPlayer.update({ where: { id: sp.id }, data: { status: 'PLAYING' } });
          }
        }

        // Notify players that their match has started
        io.to(sessionId).emit('matchStarted', { courtId, matchId: match.id, players: match.players });
      }

      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Cập nhật điểm trận đấu
    socket.on('updateMatchScore', async ({ sessionId, matchId, team1Score, team2Score }) => {
      await prisma.match.update({
        where: { id: matchId },
        data: { team1Score, team2Score }
      });
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Kết thúc trận đấu
    socket.on('finishMatch', async ({ sessionId, matchId, surrenderTeam }) => {
      const match = await prisma.match.findUnique({
        where: { id: matchId },
        include: { players: true }
      });

      if (!match) return;

      // Xác định đội thắng
      let winningTeam = 0;
      if (surrenderTeam === 1) {
        winningTeam = 2;
      } else if (surrenderTeam === 2) {
        winningTeam = 1;
      } else {
        if (match.team1Score > match.team2Score) winningTeam = 1;
        else if (match.team2Score > match.team1Score) winningTeam = 2;
      }

      // Tính hiệu số điểm
      const t1Diff = match.team1Score - match.team2Score;
      const t2Diff = match.team2Score - match.team1Score;

      // Cập nhật SessionPlayer cho trận tự do
      if (!match.tournamentPhase) {
        for (const player of match.players) {
          const isWinner = player.team === winningTeam;
          const diff = player.team === 1 ? t1Diff : t2Diff;

          const sessionPlayer = await prisma.sessionPlayer.findFirst({
            where: { sessionId, userId: player.userId }
          });

          if (sessionPlayer) {
            await prisma.sessionPlayer.update({
              where: { id: sessionPlayer.id },
              data: {
                status: 'WAITING', 
                totalGames: { increment: 1 },
                totalWins: { increment: isWinner ? 1 : 0 },
                totalPointsDiff: { increment: diff },
                queueEnteredAt: new Date()
              }
            });
          }
        }
      }

      // Nếu là giải đấu, cập nhật điểm cho TournamentTeam
      if (match.tournamentTeam1Id && match.tournamentTeam2Id) {
        const draw = match.team1Score === match.team2Score;
        const t1Won = winningTeam === 1;
        const t2Won = winningTeam === 2;

        await prisma.tournamentTeam.update({
          where: { id: match.tournamentTeam1Id },
          data: {
            points: { increment: t1Won ? 3 : (draw ? 1 : 0) },
            won: { increment: t1Won ? 1 : 0 },
            lost: { increment: t2Won ? 1 : 0 },
            pointDiff: { increment: t1Diff }
          }
        });

        await prisma.tournamentTeam.update({
          where: { id: match.tournamentTeam2Id },
          data: {
            points: { increment: t2Won ? 3 : (draw ? 1 : 0) },
            won: { increment: t2Won ? 1 : 0 },
            lost: { increment: t1Won ? 1 : 0 },
            pointDiff: { increment: t2Diff }
          }
        });
      }

      // Xóa trận đấu hoặc chuyển trạng thái FINISHED
      await prisma.match.update({
        where: { id: matchId },
        data: { status: 'FINISHED', endedAt: new Date(), courtId: null }
      });

      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Tham gia hàng chờ
    socket.on('joinQueue', async ({ sessionId, userId }) => {
      // Tìm hoặc tạo SessionPlayer
      const existing = await prisma.sessionPlayer.findFirst({
        where: { sessionId, userId }
      });
      if (existing) {
        await prisma.sessionPlayer.update({
          where: { id: existing.id },
          data: { status: 'WAITING', queueEnteredAt: new Date() }
        });
      } else {
        await prisma.sessionPlayer.create({
          data: {
            sessionId,
            userId,
            status: 'WAITING',
          }
        });
      }
      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    // Thêm thành viên vãng lai (Guest)
    socket.on('addGuest', async ({ sessionId, name, level, gender }) => {
      // 1. Tạo user guest
      const guest = await prisma.user.create({
        data: {
          name: name,
          level: level,
          gender: gender || 'NAM',
          email: `guest-${Date.now()}@mock.com`,
          googleId: `guest-${Date.now()}-${Math.random()}`
        }
      });

      // 2. Thêm vào hàng chờ
      await prisma.sessionPlayer.create({
        data: {
          sessionId,
          userId: guest.id,
          status: 'WAITING',
        }
      });

      const sessionState = await getSessionState(prisma, sessionId);
      io.to(sessionId).emit('sessionState', sessionState);
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id}`);
      // Có thể thêm logic xử lý chuyển trạng thái thành OFFLINE sau timeout
    });
  });
};

// Hàm helper để lấy trạng thái tổng quan của 1 buổi đánh
async function getSessionState(prisma: PrismaClient, sessionId: string) {
  const players = await prisma.sessionPlayer.findMany({
    where: { sessionId },
    include: { user: true }
  });

  const matches = await prisma.match.findMany({
    where: { sessionId, status: { in: ['ONGOING', 'DRAFTING'] } },
    include: { players: { include: { user: true } } }
  });

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { courts: true, tournamentTeams: true }
  });

  let tournamentTeams: any = session?.tournamentTeams || [];
  if (session?.type === 'TOURNAMENT' && tournamentTeams.length > 0) {
    const userIds = new Set<string>();
    tournamentTeams.forEach((t: any) => {
      userIds.add(t.player1Id);
      if (t.player2Id) userIds.add(t.player2Id);
    });
    const users = await prisma.user.findMany({ where: { id: { in: Array.from(userIds) } } });
    const userMap = new Map(users.map((u: any) => [u.id, u]));
    tournamentTeams = tournamentTeams.map((t: any) => ({
      ...t,
      player1: userMap.get(t.player1Id),
      player2: t.player2Id ? userMap.get(t.player2Id) : null
    }));
  }

  return {
    players,
    matches,
    courts: session?.courts || [],
    startTime: session?.startTime,
    endTime: session?.endTime,
    tournamentTeams,
    sessionDetails: session
  };
}

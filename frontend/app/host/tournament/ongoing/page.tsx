"use client";

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { getSocket } from '../../../../../lib/socket';
import { Users, LayoutGrid, Zap, Trophy, X, Clock, Plus, Target, Edit, Play, Coffee, Minus } from 'lucide-react';
import toast from 'react-hot-toast';

export default function TournamentOngoingPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [sessionId, setSessionId] = useState('');
  const [sessionState, setSessionState] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const sid = localStorage.getItem('session-id');
    if (!userStr || !sid) {
      router.push('/login');
      return;
    }
    setCurrentUser(JSON.parse(userStr));
    setSessionId(sid);
  }, [router]);

  useEffect(() => {
    if (!sessionId || !currentUser) return;
    const socket = getSocket();
    
    socket.emit('joinSession', { sessionId, userId: currentUser.id });
    
    socket.on('sessionState', (state) => {
      setSessionState(state);
    });

    socket.on('sessionEnded', () => {
      toast.error('Buổi đánh đã kết thúc');
      localStorage.removeItem('session-id');
      router.push('/');
    });

    return () => {
      socket.off('sessionState');
      socket.off('sessionEnded');
    };
  }, [sessionId, currentUser]);

  const addCourt = () => {
    getSocket().emit('addCourt', { sessionId, courtName: `Sân ${sessionState?.courts?.length + 1 || 1}` });
  };

  const removeCourt = (courtId: string) => {
    if (confirm("Xóa sân này?")) {
      getSocket().emit('removeCourt', { sessionId, courtId });
    }
  };

  const assignMatchToCourt = (matchId: string, courtId: string) => {
    getSocket().emit('assignMatchToCourt', { sessionId, matchId, courtId });
  };

  const endMatch = (matchId: string, score1: number, score2: number) => {
    // 1. Update scores
    getSocket().emit('updateMatchScore', { sessionId, matchId, team1Score: score1, team2Score: score2 });
    // 2. Finish match
    getSocket().emit('finishMatch', { sessionId, matchId });
  };

  const handleEndSession = () => {
    toast((t) => (
      <div>
        <p className="mb-4 text-sm font-semibold">Kết thúc giải đấu?</p>
        <div className="flex justify-end space-x-2">
          <button className="px-3 py-1 bg-slate-600 rounded" onClick={() => toast.dismiss(t.id)}>Hủy</button>
          <button className="px-3 py-1 bg-red-500 rounded" onClick={() => {
            toast.dismiss(t.id);
            getSocket().emit('endSession', { sessionId });
            localStorage.removeItem('session-id');
            router.push('/');
          }}>Đồng ý</button>
        </div>
      </div>
    ), { duration: Infinity });
  };

  // derived state
  const pendingMatches = sessionState?.matches?.filter((m: any) => m.status === 'PENDING') || [];
  const ongoingMatches = sessionState?.matches?.filter((m: any) => m.status === 'ONGOING') || [];
  const teams = sessionState?.tournamentTeams || [];
  const courts = sessionState?.courts || [];

  return (
    <div className="min-h-screen p-4 xl:p-8 flex flex-col space-y-6">
      <header className="glass-panel rounded-3xl p-6 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-3xl font-black bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">
            Điều Phối Giải Đấu
          </h1>
          <p className="text-slate-400 font-medium">Mã giải đấu: <span className="text-white font-mono bg-slate-800 px-2 py-1 rounded">{sessionId}</span></p>
        </div>
        <div className="flex space-x-2">
          <button onClick={addCourt} className="px-4 py-2 bg-slate-800 text-white font-semibold rounded-xl hover:bg-slate-700">
            <Plus className="w-4 h-4 inline-block mr-1" /> Thêm Sân ({courts.length})
          </button>
          <button onClick={handleEndSession} className="px-4 py-2 bg-red-500/20 text-red-400 font-semibold rounded-xl hover:bg-red-500/30">
            Kết Thúc Giải
          </button>
        </div>
      </header>

      <main className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Pending Matches */}
        <div className="col-span-1 glass-panel rounded-3xl p-6 flex flex-col h-[600px]">
          <h2 className="text-xl font-bold mb-4 text-white flex items-center">
            <Zap className="w-5 h-5 mr-2 text-yellow-400" /> Trận Chờ Xếp Sân
          </h2>
          <div className="flex-1 overflow-y-auto space-y-3 pr-2">
            {pendingMatches.map((match: any) => {
              const t1 = teams.find((t: any) => t.id === match.tournamentTeam1Id);
              const t2 = teams.find((t: any) => t.id === match.tournamentTeam2Id);
              return (
                <div key={match.id} className="p-4 bg-slate-800/80 rounded-xl border border-slate-700">
                  <div className="flex justify-between items-center mb-3 text-sm font-bold text-slate-300">
                    <span>{t1?.name || 'Đội 1'}</span>
                    <span className="text-xs text-yellow-400 border border-yellow-400/50 rounded px-2">VS</span>
                    <span>{t2?.name || 'Đội 2'}</span>
                  </div>
                  {/* Select court dropdown */}
                  <div className="flex space-x-2">
                    <select id={`select-court-${match.id}`} className="flex-1 bg-slate-900 border border-slate-700 rounded p-1 text-sm text-white">
                      <option value="">-- Chọn sân --</option>
                      {courts.filter((c: any) => !ongoingMatches.find((om: any) => om.courtId === c.id)).map((c: any) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <button 
                      onClick={() => {
                        const courtId = (document.getElementById(`select-court-${match.id}`) as HTMLSelectElement).value;
                        if (courtId) assignMatchToCourt(match.id, courtId);
                        else toast.error("Vui lòng chọn sân trống");
                      }}
                      className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-3 py-1 rounded font-bold"
                    >Lên sân</button>
                  </div>
                </div>
              );
            })}
            {pendingMatches.length === 0 && (
              <div className="text-center text-slate-400 mt-10">Không còn trận chờ nào</div>
            )}
          </div>
        </div>

        {/* Courts View */}
        <div className="col-span-1 xl:col-span-2 glass-panel rounded-3xl p-6 flex flex-col h-[600px]">
          <h2 className="text-xl font-bold mb-4 text-white flex items-center">
            <LayoutGrid className="w-5 h-5 mr-2 text-blue-400" /> Sân Thi Đấu
          </h2>
          <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
            {courts.map((court: any) => {
              const activeMatch = ongoingMatches.find((m: any) => m.courtId === court.id);
              const t1 = activeMatch ? teams.find((t: any) => t.id === activeMatch.tournamentTeam1Id) : null;
              const t2 = activeMatch ? teams.find((t: any) => t.id === activeMatch.tournamentTeam2Id) : null;
              return (
                <div key={court.id} className="relative p-4 bg-[#1a472a] rounded-xl border border-green-800/50 flex flex-col justify-between">
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-bold text-white px-2 py-1 bg-black/30 rounded">{court.name}</span>
                    <button onClick={() => removeCourt(court.id)} className="text-red-400 hover:text-red-300">
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {!activeMatch ? (
                    <div className="text-center text-green-300/50 py-8 text-sm font-bold uppercase tracking-widest">
                      TRỐNG
                    </div>
                  ) : (
                    <div className="flex flex-col space-y-4">
                      <div className="flex justify-between items-center bg-black/20 p-3 rounded-lg">
                        <span className="font-bold text-blue-300">{t1?.name}</span>
                        <input id={`score1-${activeMatch.id}`} type="number" defaultValue={activeMatch.score1} className="w-12 text-center bg-black/40 text-white font-bold rounded p-1" />
                      </div>
                      <div className="text-center text-xs font-bold text-yellow-500">VS</div>
                      <div className="flex justify-between items-center bg-black/20 p-3 rounded-lg">
                        <span className="font-bold text-red-300">{t2?.name}</span>
                        <input id={`score2-${activeMatch.id}`} type="number" defaultValue={activeMatch.score2} className="w-12 text-center bg-black/40 text-white font-bold rounded p-1" />
                      </div>
                      <button 
                        onClick={() => {
                          const s1 = parseInt((document.getElementById(`score1-${activeMatch.id}`) as HTMLInputElement).value) || 0;
                          const s2 = parseInt((document.getElementById(`score2-${activeMatch.id}`) as HTMLInputElement).value) || 0;
                          endMatch(activeMatch.id, s1, s2);
                        }}
                        className="mt-2 bg-yellow-600 hover:bg-yellow-500 text-white font-bold py-2 rounded-lg text-sm"
                      >KẾT THÚC TRẬN</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* Leaderboard & Knockout Button */}
      <footer className="glass-panel rounded-3xl p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white flex items-center">
            <Trophy className="w-5 h-5 mr-2 text-yellow-400" /> Bảng Xếp Hạng Vòng Bảng
          </h2>
          {pendingMatches.length === 0 && ongoingMatches.length === 0 && sessionState?.matches?.filter((m:any) => m.tournamentPhase === 'ROUND_ROBIN').length > 0 && (
            <button 
              onClick={() => {
                if (confirm("Chuyển sang Vòng Loại Trực Tiếp (Bán Kết / Chung Kết)?")) {
                  getSocket().emit('generateKnockout', { sessionId });
                }
              }}
              className="px-6 py-2 bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 text-white font-bold rounded-xl shadow-lg hover:scale-105 transition-transform flex items-center"
            >
              <Trophy className="w-4 h-4 mr-2" /> Tạo Vòng Loại Trực Tiếp
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {['A', 'B'].map(group => {
            const groupTeams = teams.filter((t: any) => t.group === group).sort((a: any, b: any) => b.points - a.points || b.pointDiff - a.pointDiff);
            if (groupTeams.length === 0) return null;
            return (
              <div key={group} className="bg-slate-800/50 rounded-xl p-4">
                <h3 className="font-bold text-lg mb-3 text-blue-400">Bảng {group}</h3>
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-400 border-b border-slate-700">
                    <tr>
                      <th className="pb-2">Đội</th>
                      <th className="pb-2 text-center">Trận</th>
                      <th className="pb-2 text-center">T/B</th>
                      <th className="pb-2 text-center">HS</th>
                      <th className="pb-2 text-center">Điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupTeams.map((team: any, idx: number) => (
                      <tr key={team.id} className="border-b border-slate-700/50 last:border-0">
                        <td className="py-3 font-semibold flex items-center">
                          <span className="w-5 h-5 flex items-center justify-center bg-slate-700 text-xs rounded-full mr-2">{idx + 1}</span>
                          {team.name}
                        </td>
                        <td className="py-3 text-center text-slate-300">{team.won + team.lost}</td>
                        <td className="py-3 text-center text-slate-300">{team.won}/{team.lost}</td>
                        <td className="py-3 text-center text-slate-300">{team.pointDiff > 0 ? `+${team.pointDiff}` : team.pointDiff}</td>
                        <td className="py-3 text-center font-bold text-yellow-400">{team.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      </footer>
    </div>
  );
}

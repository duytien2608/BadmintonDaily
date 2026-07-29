"use client";

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { getSocket } from '../../../../lib/socket';
import { Users, LayoutGrid, Zap, Trophy, X, Clock, Plus, Target, Edit, Play, Coffee, Minus, ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';

export default function TournamentOngoingPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [sessionId, setSessionId] = useState('');
  const [sessionState, setSessionState] = useState<any>(null);
  const [champion, setChampion] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const sid = localStorage.getItem('tournament-session-id');
    if (!userStr || !sid) {
      router.push('/login');
      return;
    }
    setCurrentUser(JSON.parse(userStr));
    setSessionId(sid);
  }, [router]);

  useEffect(() => {
    const s = getSocket();
    if (!s || !sessionId) return;
    s.emit('joinSession', { sessionId, userId: currentUser?.id });
    s.on('sessionState', (state: any) => {
      setSessionState(state);
      if (state.champion) setChampion(state.champion);
    });
    s.on('sessionEnded', () => {
      toast.error('Giải đấu đã kết thúc!');
      router.push('/');
    });
    s.on('tournamentChampion', (team) => {
      setChampion(team);
      toast.success('Đã tìm ra NHÀ VÔ ĐỊCH!');
    });
    return () => {
      s.off('sessionState');
      s.off('sessionEnded');
      s.off('tournamentChampion');
    };
  }, [sessionId, router, currentUser]);

  const addCourt = () => {
    getSocket().emit('addCourt', { sessionId, courtName: `Sân ${sessionState?.courts?.length + 1 || 1}` });
  };

  const removeCourt = (courtId: string) => {
    toast((t) => (
      <div>
        <p className="mb-4 text-sm font-semibold">Xóa sân này?</p>
        <div className="flex justify-end space-x-2">
          <button className="px-3 py-1 bg-slate-600 text-white rounded text-xs font-bold" onClick={() => toast.dismiss(t.id)}>Hủy</button>
          <button className="px-3 py-1 bg-red-500 text-white rounded text-xs font-bold" onClick={() => {
            toast.dismiss(t.id);
            getSocket().emit('removeCourt', { sessionId, courtId });
          }}>Xóa</button>
        </div>
      </div>
    ), { duration: Infinity });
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

  const updateLocalScore = (matchId: string, teamNum: 1|2, delta: number) => {
    const el = document.getElementById(`score${teamNum}-${matchId}`) as HTMLInputElement;
    if (el) {
      let val = parseInt(el.value) || 0;
      val += delta;
      if (val < 0) val = 0;
      el.value = val.toString();
      
      const maxScore = sessionState?.sessionDetails?.tournamentMaxScore || 21;
      const deuceMaxScore = sessionState?.sessionDetails?.tournamentDeuceMaxScore || 30;
      
      const otherEl = document.getElementById(`score${teamNum === 1 ? 2 : 1}-${matchId}`) as HTMLInputElement;
      const otherVal = parseInt(otherEl?.value || '0');
      
      if (val >= maxScore) {
         if (val - otherVal >= 2 || val >= deuceMaxScore) {
             endMatch(matchId, teamNum === 1 ? val : otherVal, teamNum === 2 ? val : otherVal);
         }
      }
    }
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
            localStorage.removeItem('tournament-session-id');
            router.push('/');
          }}>Đồng ý</button>
        </div>
      </div>
    ), { duration: Infinity });
  };

  // derived state
  const pendingMatches = sessionState?.matches?.filter((m: any) => m.status === 'PENDING') || [];
  const ongoingMatches = sessionState?.matches?.filter((m: any) => m.status === 'ONGOING') || [];
  const knockoutPhaseMatches = sessionState?.matches?.filter((m: any) => ['KNOCKOUT', 'SEMI_FINAL', 'FINAL'].includes(m.tournamentPhase)) || [];
  const isAllKnockoutFinished = knockoutPhaseMatches.length > 0 && knockoutPhaseMatches.every((m: any) => m.status === 'FINISHED');

  const teams = sessionState?.tournamentTeams || [];
  const courts = sessionState?.courts || [];

  return (
    <div className="min-h-screen p-4 xl:p-8 flex flex-col space-y-6">
      <header className="glass-panel rounded-3xl p-6 flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-start">
          <button onClick={() => router.back()} className="mt-1 mr-4 p-2 bg-slate-800/50 hover:bg-slate-700 rounded-full text-slate-300 hover:text-white transition-colors flex-shrink-0" title="Quay lại trang trước">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <h1 className="text-3xl font-black bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">
              Điều Phối Giải Đấu
            </h1>
            <p className="text-slate-400 font-medium">Mã giải đấu: <span className="text-white font-mono bg-slate-800 px-2 py-1 rounded">{sessionId}</span></p>
          </div>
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
                <div key={court.id} className="relative h-64 bg-[#1a472a] rounded-lg border-2 border-white/20 overflow-hidden flex flex-col shadow-inner mb-4">
                  {/* Court Lines */}
                  <div className="absolute inset-4 border border-white/30 pointer-events-none rounded-sm"></div>
                  <div className="absolute top-4 bottom-4 left-1/2 w-px bg-white/50 -translate-x-1/2 pointer-events-none"></div>
                  <div className="absolute top-1/2 left-4 right-4 h-px bg-white/20 -translate-y-1/2 pointer-events-none"></div>
                  <div className="absolute top-4 bottom-4 left-1/4 w-px bg-white/20 pointer-events-none"></div>
                  <div className="absolute top-4 bottom-4 right-1/4 w-px bg-white/20 pointer-events-none"></div>

                  {/* Net Circle (Court Name) */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-yellow-500/80 border-2 border-yellow-300 flex items-center justify-center z-0 shadow-[0_0_15px_rgba(234,179,8,0.5)]">
                    <span className="text-[10px] font-black text-yellow-900">{court.name.split(' ')[1] || court.name}</span>
                  </div>

                  {/* Top Bar (Actions/Scores) */}
                  <div className="relative z-10 flex justify-between items-start p-2">
                    <button onClick={() => removeCourt(court.id)} className="bg-red-500/80 hover:bg-red-600 text-white rounded p-1 backdrop-blur-sm shadow-sm transition-colors" title="Xóa sân">
                      <X className="w-3.5 h-3.5" />
                    </button>

                    {activeMatch ? (
                      <div key={activeMatch.id} className="flex items-center space-x-3 bg-black/40 px-3 py-1.5 rounded-lg border border-white/10 backdrop-blur-sm">
                        <div className="flex items-center space-x-1">
                          <button onClick={() => updateLocalScore(activeMatch.id, 1, -1)} className="p-1 hover:bg-white/10 rounded text-blue-400">
                            <Minus className="w-3 h-3" />
                          </button>
                          <input 
                            id={`score1-${activeMatch.id}`}
                            type="number" 
                            className="w-8 bg-transparent text-center font-black text-lg text-blue-400 focus:outline-none" 
                            defaultValue={activeMatch.team1Score} 
                            onChange={(e) => updateLocalScore(activeMatch.id, 1, 0)}
                          />
                          <button onClick={() => updateLocalScore(activeMatch.id, 1, 1)} className="p-1 hover:bg-white/10 rounded text-blue-400">
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        
                        <span className="text-white/40 text-sm">vs</span>
                        
                        <div className="flex items-center space-x-1">
                          <button onClick={() => updateLocalScore(activeMatch.id, 2, -1)} className="p-1 hover:bg-white/10 rounded text-red-400">
                            <Minus className="w-3 h-3" />
                          </button>
                          <input 
                            id={`score2-${activeMatch.id}`}
                            type="number" 
                            className="w-8 bg-transparent text-center font-black text-lg text-red-400 focus:outline-none" 
                            defaultValue={activeMatch.team2Score}
                            onChange={(e) => updateLocalScore(activeMatch.id, 2, 0)} 
                          />
                          <button onClick={() => updateLocalScore(activeMatch.id, 2, 1)} className="p-1 hover:bg-white/10 rounded text-red-400">
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <span className="bg-black/40 backdrop-blur-sm px-3 py-1.5 rounded-lg text-white/60 text-xs font-semibold border border-white/10">TRỐNG</span>
                    )}
                  </div>

                  {/* Two Sides */}
                  <div className="relative z-10 flex-1 flex px-3 pb-3">
                    {/* Team 1 (Left) */}
                    <div className="flex-1 flex flex-col justify-center items-center space-y-4">
                      {activeMatch && (
                        <div className="w-[85%] max-w-[140px] h-12 rounded-xl flex items-center justify-center text-sm font-bold truncate border-2 transition-all shadow-lg bg-blue-600 border-blue-400 text-white shadow-blue-500/30">
                          <span className="truncate px-2">{t1?.name || 'Đội (Trống)'}</span>
                        </div>
                      )}
                    </div>

                    <div className="w-8"></div> {/* Space for net */}

                    {/* Team 2 (Right) */}
                    <div className="flex-1 flex flex-col justify-center items-center space-y-4">
                      {activeMatch && (
                        <div className="w-[85%] max-w-[140px] h-12 rounded-xl flex items-center justify-center text-sm font-bold truncate border-2 transition-all shadow-lg bg-red-600 border-red-400 text-white shadow-red-500/30">
                          <span className="truncate px-2">{t2?.name || 'Đội (Trống)'}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {activeMatch && (
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20">
                      <button
                        onClick={() => {
                          const s1 = parseInt((document.getElementById(`score1-${activeMatch.id}`) as HTMLInputElement).value) || 0;
                          const s2 = parseInt((document.getElementById(`score2-${activeMatch.id}`) as HTMLInputElement).value) || 0;
                          endMatch(activeMatch.id, s1, s2);
                        }}
                        className="bg-yellow-600 hover:bg-yellow-500 text-white font-bold px-3 py-1 rounded shadow text-xs"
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
      {sessionState?.tournamentFormat === 'ROUND_ROBIN' && (
      <footer className="glass-panel rounded-3xl p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white flex items-center">
            <Trophy className="w-5 h-5 mr-2 text-yellow-400" /> Bảng Xếp Hạng Vòng Bảng
          </h2>
          {pendingMatches.length === 0 && ongoingMatches.length === 0 && sessionState?.matches?.filter((m: any) => m.tournamentPhase === 'ROUND_ROBIN').length > 0 && (
            <button
              onClick={() => {
                toast((t) => (
                  <div>
                    <p className="mb-4 text-sm font-semibold">Chuyển sang Vòng Loại Trực Tiếp (Bán Kết / Chung Kết)?</p>
                    <div className="flex space-x-3 justify-end">
                      <button className="px-3 py-1.5 bg-slate-600 text-white rounded text-xs font-bold" onClick={() => toast.dismiss(t.id)}>Hủy</button>
                      <button className="px-3 py-1.5 bg-primary text-white rounded text-xs font-bold" onClick={() => {
                        toast.dismiss(t.id);
                        getSocket().emit('generateKnockout', { sessionId });
                      }}>Tạo vòng</button>
                    </div>
                  </div>
                ), { duration: Infinity });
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
      )}

      {/* Knockout Bracket */}
      {(sessionState?.tournamentFormat === 'KNOCKOUT' || knockoutPhaseMatches.length > 0) && (
      <footer className="glass-panel rounded-3xl p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white flex items-center">
            <Trophy className="w-5 h-5 mr-2 text-yellow-400" /> Nhánh Thi Đấu (Loại Trực Tiếp)
          </h2>
          {isAllKnockoutFinished && !champion && (
            <button
              onClick={() => {
                toast((t) => (
                  <div>
                    <p className="mb-4 text-sm font-semibold">Tạo Vòng Tiếp Theo từ các đội chiến thắng?</p>
                    <div className="flex space-x-3 justify-end">
                      <button className="px-3 py-1.5 bg-slate-600 text-white rounded text-xs font-bold" onClick={() => toast.dismiss(t.id)}>Hủy</button>
                      <button className="px-3 py-1.5 bg-primary text-white rounded text-xs font-bold" onClick={() => {
                        toast.dismiss(t.id);
                        getSocket().emit('generateNextKnockoutRound', { sessionId });
                      }}>Tạo Vòng</button>
                    </div>
                  </div>
                ), { duration: Infinity });
              }}
              className="px-6 py-2 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 text-white font-bold rounded-xl shadow-lg hover:scale-105 transition-transform flex items-center animate-pulse"
            >
              <Zap className="w-4 h-4 mr-2" /> Tạo Vòng Tiếp Theo
            </button>
          )}
        </div>
        
        {champion && (
          <div className="mb-8 p-6 bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border-2 border-yellow-400/50 rounded-2xl flex flex-col items-center justify-center animate-bounce shadow-[0_0_50px_rgba(250,204,21,0.3)]">
            <Trophy className="w-16 h-16 text-yellow-400 mb-2 drop-shadow-[0_0_15px_rgba(250,204,21,0.8)]" />
            <h3 className="text-xl font-bold text-yellow-400 uppercase tracking-widest">NHÀ VÔ ĐỊCH</h3>
            <p className="text-3xl font-black text-white mt-1 drop-shadow-lg">{champion.name}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {knockoutPhaseMatches.map((match: any, idx: number) => {
            const t1 = teams.find((t: any) => t.id === match.tournamentTeam1Id);
            const t2 = teams.find((t: any) => t.id === match.tournamentTeam2Id);
            return (
              <div key={match.id} className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50 relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-slate-900/80 px-2 py-1 rounded-bl-lg text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  {match.tournamentPhase === 'FINAL' ? 'Chung Kết' : (match.tournamentPhase === 'BRONZE' ? 'Tranh Hạng 3' : (match.tournamentPhase === 'SEMI_FINAL' ? 'Bán Kết' : `Trận ${idx + 1}`))}
                </div>
                <div className="flex flex-col space-y-3 mt-2">
                  <div className={`flex justify-between items-center p-2 rounded ${match.team1Score > match.team2Score && match.status === 'FINISHED' ? 'bg-blue-900/40 text-white font-bold border border-blue-500/30' : 'text-slate-300'}`}>
                    <span className="truncate pr-2 flex items-center">
                      {match.status === 'FINISHED' && match.team1Score > match.team2Score && <Trophy className="w-3 h-3 mr-1 text-yellow-400 flex-shrink-0" />}
                      {match.status === 'FINISHED' && match.team1Score < match.team2Score && <X className="w-3 h-3 mr-1 text-red-500 flex-shrink-0" />}
                      {t1?.name || 'Đang cập nhật...'}
                    </span>
                    <span className="font-mono bg-slate-900/50 px-2 py-0.5 rounded text-blue-400">{match.team1Score ?? 0}</span>
                  </div>
                  <div className="w-full h-px bg-slate-700/50"></div>
                  <div className={`flex justify-between items-center p-2 rounded ${match.team2Score > match.team1Score && match.status === 'FINISHED' ? 'bg-red-900/40 text-white font-bold border border-red-500/30' : 'text-slate-300'}`}>
                    <span className="truncate pr-2 flex items-center">
                      {match.status === 'FINISHED' && match.team2Score > match.team1Score && <Trophy className="w-3 h-3 mr-1 text-yellow-400 flex-shrink-0" />}
                      {match.status === 'FINISHED' && match.team2Score < match.team1Score && <X className="w-3 h-3 mr-1 text-red-500 flex-shrink-0" />}
                      {t2?.name || 'Đang cập nhật...'}
                    </span>
                    <span className="font-mono bg-slate-900/50 px-2 py-0.5 rounded text-red-400">{match.team2Score ?? 0}</span>
                  </div>
                </div>
                {match.status === 'FINISHED' && (
                  <div className="mt-3 text-center text-[10px] font-bold text-green-400 bg-green-900/20 py-1 rounded uppercase tracking-wider">
                    Đã kết thúc
                  </div>
                )}
              </div>
            );
          })}
          {knockoutPhaseMatches.length === 0 && (
            <div className="col-span-full text-center text-slate-500 py-8">Chưa có trận đấu loại trực tiếp nào</div>
          )}
        </div>
      </footer>
      )}
    </div>
  );
}

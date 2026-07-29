"use client";

import { useEffect, useState } from 'react';
import { getSocket } from '../../lib/socket';
import { Users, LayoutGrid, Zap, Trophy, X, Clock, Plus, Target, Edit, Play, Coffee, Minus, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';

const CourtCard = ({ court, sessionState, selectedPlayerId, isSinglesGlobal, maxScore, onAssignPlayer, onRemovePlayer, onStartMatch, onRemoveCourt, onEditCourt, onUpdateScore, onFinishMatch, onSurrenderMatch }: any) => {
  const ongoingMatch = sessionState?.matches?.find((m: any) => m.courtId === court.id && m.status === 'ONGOING');
  const draftingMatch = sessionState?.matches?.find((m: any) => m.courtId === court.id && m.status === 'DRAFTING');
  
  const [viewMode, setViewMode] = useState<'CURRENT' | 'NEXT'>('CURRENT');
  const match = viewMode === 'CURRENT' && ongoingMatch ? ongoingMatch : draftingMatch;
  const isDrafting = !match || match.status === 'DRAFTING';
  
  useEffect(() => {
    if (!ongoingMatch) setViewMode('CURRENT');
  }, [ongoingMatch]);

  const [t1Score, setT1Score] = useState(match?.team1Score || 0);
  const [t2Score, setT2Score] = useState(match?.team2Score || 0);
  const [isSingles, setIsSingles] = useState(isSinglesGlobal);
  const [isEditingPlayers, setIsEditingPlayers] = useState(false);

  useEffect(() => {
    if (match) {
      setT1Score(match.team1Score);
      setT2Score(match.team2Score);
    }
  }, [match]);
  
  const team1Players = match ? match.players.filter((p: any) => p.team === 1) : [];
  const team2Players = match ? match.players.filter((p: any) => p.team === 2) : [];
  
  const actualIsSingles = match ? (isDrafting ? isSingles : match.players.length <= 2) : isSingles;
  const slotsPerTeam = actualIsSingles ? 1 : 2;

  const handleSlotClick = (team: number, existingPlayer: any) => {
    if (match && !isDrafting && !isEditingPlayers) return;
    if (existingPlayer) {
      onRemovePlayer(court.id, existingPlayer.userId, match?.id);
    } else if (selectedPlayerId) {
      onAssignPlayer(court.id, team, match?.id);
    }
  };

  const handleUpdateScore = () => {
    if (match) {
      onUpdateScore(match.id, t1Score, t2Score);
    }
  };

  const checkAutoFinish = (s1: number, s2: number) => {
    if (match && !isDrafting) {
      if ((s1 >= maxScore && s1 - s2 >= 2) || (s2 >= maxScore && s2 - s1 >= 2)) {
        setTimeout(() => {
          toast((t) => (
            <div>
              <p className="mb-4 text-sm font-semibold">Kết thúc trận đấu và lưu điểm?</p>
              <div className="flex space-x-3 justify-end">
                <button className="px-3 py-1.5 bg-slate-600 text-white rounded text-xs font-bold" onClick={() => toast.dismiss(t.id)}>Hủy</button>
                <button className="px-3 py-1.5 bg-primary text-white rounded text-xs font-bold" onClick={() => {
                  toast.dismiss(t.id);
                  onFinishMatch(match.id);
                }}>Lưu điểm</button>
              </div>
            </div>
          ), { duration: Infinity });
        }, 500);
      }
    }
  };

  const playersCount = (match?.players || []).length;
  const isReadyToStart = playersCount === (actualIsSingles ? 2 : 4);

  return (
    <div className="relative bg-[#164e32] rounded-2xl overflow-hidden shadow-xl flex flex-col h-[22rem] border-[6px] border-[#0e3b24]">
      {/* Lưới giữa sân (Net) */}
      <div className="absolute top-0 bottom-0 left-1/2 w-1.5 -ml-[3px] bg-white z-0 shadow-[0_0_10px_rgba(255,255,255,0.5)]"></div>
      
      {/* Vạch kẻ sân (Court lines) */}
      <div className="absolute inset-3 border-[3px] border-white/60 pointer-events-none z-0"></div>
      <div className="absolute top-1/2 left-3 right-3 h-0 border-b-[3px] border-white/60 pointer-events-none z-0"></div>
      <div className="absolute inset-y-3 left-1/4 w-0 border-r-[3px] border-white/60 pointer-events-none z-0"></div>
      <div className="absolute inset-y-3 right-1/4 w-0 border-l-[3px] border-white/60 pointer-events-none z-0"></div>

      {/* Số sân ở chính giữa */}
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-yellow-400 text-black font-black text-2xl px-4 py-2 flex items-center justify-center rounded-full z-20 border-[4px] border-[#164e32] shadow-[0_0_15px_rgba(0,0,0,0.5)] whitespace-nowrap">
        {court.name}
      </div>

      {/* Header Info */}
      <div className="relative z-20 flex justify-between items-start p-3">
        <div className="flex flex-col space-y-1">
          <div className="flex items-center space-x-2">
            <div className="bg-black/60 backdrop-blur-sm px-3 py-1 rounded-lg text-white font-bold text-sm border border-white/10 shadow-lg cursor-pointer hover:bg-black/80 flex items-center space-x-1" onClick={() => onEditCourt(court)}>
              <span>{court.name}</span>
              <Edit className="w-3 h-3 text-slate-400" />
            </div>
            <button onClick={() => onRemoveCourt(court.id)} className="bg-red-500/80 hover:bg-red-500 p-1 rounded text-white backdrop-blur-sm transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          {court.startTime && court.endTime && (
            <div className="text-[10px] bg-black/40 text-slate-300 px-2 py-0.5 rounded-full inline-flex w-max">
              {court.startTime} - {court.endTime}
            </div>
          )}
        </div>
        
        <div className="flex items-center space-x-2">
            <button 
              onClick={() => {
                if (ongoingMatch && viewMode === 'CURRENT') {
                  setViewMode('NEXT');
                } else if (ongoingMatch && viewMode === 'NEXT') {
                  setViewMode('CURRENT');
                } else {
                  setIsSingles(!isSingles);
                }
              }}
              className={`text-xs font-bold ${ongoingMatch && viewMode === 'CURRENT' ? 'bg-primary/40 hover:bg-primary/60 text-primary-200 border-primary/20' : ongoingMatch && viewMode === 'NEXT' ? 'bg-purple-500/40 hover:bg-purple-500/60 text-purple-200 border-purple-500/20' : 'bg-black/40 hover:bg-black/60 text-white border-white/10'} px-3 py-1.5 rounded-lg border transition-colors backdrop-blur-sm`}
            >
              {ongoingMatch && viewMode === 'CURRENT' ? 'XẾP TRẬN TIẾP' : ongoingMatch && viewMode === 'NEXT' ? 'TRẬN ĐANG ĐÁNH' : (isSingles ? 'ĐỔI ĐÁNH ĐÔI' : 'ĐỔI ĐÁNH ĐƠN')}
            </button>
            {match && !isDrafting ? (
          <div className="flex items-center space-x-3 bg-black/40 px-3 py-1.5 rounded-lg border border-white/10 backdrop-blur-sm">
            <div className="flex items-center space-x-1">
              <button onClick={() => { const val = Math.max(0, t1Score - 1); setT1Score(val); if (match) { onUpdateScore(match.id, val, t2Score); checkAutoFinish(val, t2Score); } }} className="p-1 hover:bg-white/10 rounded text-blue-400">
                <Minus className="w-3 h-3" />
              </button>
              <input 
                type="number" 
                className="w-8 bg-transparent text-center font-black text-lg text-blue-400 focus:outline-none" 
                value={t1Score} 
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 0;
                  setT1Score(val);
                  if (match) { onUpdateScore(match.id, val, t2Score); checkAutoFinish(val, t2Score); }
                }} 
              />
              <button onClick={() => { const val = t1Score + 1; setT1Score(val); if (match) { onUpdateScore(match.id, val, t2Score); checkAutoFinish(val, t2Score); } }} className="p-1 hover:bg-white/10 rounded text-blue-400">
                <Plus className="w-3 h-3" />
              </button>
            </div>
            
            <span className="text-white/40 text-sm">vs</span>
            
            <div className="flex items-center space-x-1">
              <button onClick={() => { const val = Math.max(0, t2Score - 1); setT2Score(val); if (match) { onUpdateScore(match.id, t1Score, val); checkAutoFinish(t1Score, val); } }} className="p-1 hover:bg-white/10 rounded text-red-400">
                <Minus className="w-3 h-3" />
              </button>
              <input 
                type="number" 
                className="w-8 bg-transparent text-center font-black text-lg text-red-400 focus:outline-none" 
                value={t2Score} 
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 0;
                  setT2Score(val);
                  if (match) { onUpdateScore(match.id, t1Score, val); checkAutoFinish(t1Score, val); }
                }} 
              />
              <button onClick={() => { const val = t2Score + 1; setT2Score(val); if (match) { onUpdateScore(match.id, t1Score, val); checkAutoFinish(t1Score, val); } }} className="p-1 hover:bg-white/10 rounded text-red-400">
                <Plus className="w-3 h-3" />
              </button>
            </div>
            <button 
              onClick={() => setIsEditingPlayers(!isEditingPlayers)} 
              className={`ml-2 p-1 rounded transition-colors ${isEditingPlayers ? 'bg-accent/80 text-white' : 'bg-white/10 text-white/50 hover:bg-white/20'}`}
              title={isEditingPlayers ? "Khóa người chơi" : "Sửa người chơi"}
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
            <span className="bg-black/40 backdrop-blur-sm px-3 py-1.5 rounded-lg text-white/60 text-xs font-semibold border border-white/10">
              {isDrafting ? 'ĐANG CHỌN...' : 'TRỐNG'}
            </span>
        )}
        </div>
      </div>

      {/* Two Sides */}
      <div className="relative z-10 flex-1 flex px-3 pb-3">
        {/* Team 1 (Left) */}
        <div className="flex-1 flex flex-col justify-center items-center space-y-4">
          {Array.from({ length: slotsPerTeam }).map((_, idx) => {
            const player = team1Players[idx];
            return (
              <div 
                key={`t1-${idx}`} 
                onClick={() => handleSlotClick(1, player)}
                className={`w-[85%] max-w-[140px] h-12 rounded-xl flex items-center justify-center text-sm font-bold truncate border-2 transition-all shadow-lg ${match && !isDrafting && !isEditingPlayers ? 'cursor-default' : 'cursor-pointer'} ${
                  player 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-blue-500/30 hover:bg-blue-500 hover:border-blue-300' 
                    : selectedPlayerId && (!match || isDrafting || isEditingPlayers)
                      ? 'bg-blue-500/50 border-blue-400 text-white animate-pulse'
                      : 'bg-black/30 border-white/30 text-white/50 border-dashed hover:bg-black/50 backdrop-blur-sm'
                }`}
                title={player ? (match && !isDrafting && !isEditingPlayers ? '' : 'Click để loại ra') : (match && !isDrafting && !isEditingPlayers ? '' : 'Click để thêm')}
              >
                {player ? (
                  <div className="flex items-center justify-center space-x-1.5 px-1 w-full overflow-hidden">
                    <div className="flex flex-col items-center space-y-0.5 shrink-0">
                      <span className="text-[10px] font-black bg-white/20 px-1.5 py-0.5 rounded shadow-sm">{player.user?.level}</span>
                      <span className={`text-[8px] font-black px-1.5 py-0.5 rounded shadow-sm ${player.user?.gender === 'NU' ? 'bg-pink-500/20 text-pink-300' : 'bg-blue-500/20 text-blue-300'}`}>
                        {player.user?.gender === 'NU' ? 'NỮ' : 'NAM'}
                      </span>
                    </div>
                    <span className="truncate">{player.user?.name}</span>
                    {isEditingPlayers && <X className="w-3 h-3 ml-1 opacity-50 shrink-0" />}
                  </div>
                ) : '+ Thêm'}
              </div>
            );
          })}
        </div>

        <div className="w-8"></div> {/* Space for net and center badge */}

        {/* Team 2 (Right) */}
        <div className="flex-1 flex flex-col justify-center items-center space-y-4">
          {Array.from({ length: slotsPerTeam }).map((_, idx) => {
            const player = team2Players[idx];
            return (
              <div 
                key={`t2-${idx}`} 
                onClick={() => handleSlotClick(2, player)}
                className={`w-[85%] max-w-[140px] h-12 rounded-xl flex items-center justify-center text-sm font-bold truncate border-2 transition-all shadow-lg ${match && !isDrafting && !isEditingPlayers ? 'cursor-default' : 'cursor-pointer'} ${
                  player 
                    ? 'bg-red-600 border-red-400 text-white shadow-red-500/30 hover:bg-red-500 hover:border-red-300' 
                    : selectedPlayerId && (!match || isDrafting || isEditingPlayers)
                      ? 'bg-red-500/50 border-red-400 text-white animate-pulse'
                      : 'bg-black/30 border-white/30 text-white/50 border-dashed hover:bg-black/50 backdrop-blur-sm'
                }`}
                title={player ? (match && !isDrafting && !isEditingPlayers ? '' : 'Click để loại ra') : (match && !isDrafting && !isEditingPlayers ? '' : 'Click để thêm')}
              >
                {player ? (
                  <div className="flex items-center justify-center space-x-1.5 px-1 w-full overflow-hidden">
                    <div className="flex flex-col items-center space-y-0.5 shrink-0">
                      <span className="text-[10px] font-black bg-white/20 px-1.5 py-0.5 rounded shadow-sm">{player.user?.level}</span>
                      <span className={`text-[8px] font-black px-1.5 py-0.5 rounded shadow-sm ${player.user?.gender === 'NU' ? 'bg-pink-500/20 text-pink-300' : 'bg-blue-500/20 text-blue-300'}`}>
                        {player.user?.gender === 'NU' ? 'NỮ' : 'NAM'}
                      </span>
                    </div>
                    <span className="truncate">{player.user?.name}</span>
                    {isEditingPlayers && <X className="w-3 h-3 ml-1 opacity-50 shrink-0" />}
                  </div>
                ) : '+ Thêm'}
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions (if match exists) */}
      {match && !isDrafting && (
        <div className="relative z-20 mt-auto flex justify-center bg-black/40 backdrop-blur-md p-2 border-t border-white/10">
          <button onClick={() => onFinishMatch(match.id)} className="text-xs font-bold text-red-400 hover:text-red-300 hover:bg-red-900/30 px-3 py-1.5 rounded transition-colors w-full">
            KẾT THÚC TRẬN
          </button>
        </div>
      )}

      {match && isDrafting && (
        <div className="relative z-20 mt-auto flex justify-center bg-black/60 backdrop-blur-md p-2 border-t border-white/10">
          <button 
            onClick={() => isReadyToStart && onStartMatch(court.id)} 
            disabled={!isReadyToStart}
            className={`flex items-center justify-center space-x-2 text-sm font-bold w-full py-2 rounded transition-colors ${isReadyToStart ? 'bg-primary hover:bg-primary/80 text-white' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}
          >
            <Play className="w-4 h-4" />
            <span>BẮT ĐẦU TRẬN</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default function HostDashboard() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState('');
  const [sessionState, setSessionState] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  
  const [maxScore, setMaxScore] = useState(21);
  const [settingsMaxScore, setSettingsMaxScore] = useState(21);
  const [showSurrenderModal, setShowSurrenderModal] = useState(false);
  const [surrenderMatchId, setSurrenderMatchId] = useState('');

  // Modals state
  const [showQRModal, setShowQRModal] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestLevel, setGuestLevel] = useState('TB');
  const [guestGender, setGuestGender] = useState('NAM');

  const [showCourtModal, setShowCourtModal] = useState(false);
  const [isEditingCourt, setIsEditingCourt] = useState(false);
  const [editingCourtId, setEditingCourtId] = useState('');
  const [courtName, setCourtName] = useState('');
  const [courtStartTime, setCourtStartTime] = useState('');
  const [courtEndTime, setCourtEndTime] = useState('');

  const [showTimeModal, setShowTimeModal] = useState(false);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) setCurrentUser(JSON.parse(userStr));
    
    let savedSession = localStorage.getItem('host-session-id');
    if (!savedSession) {
      savedSession = Math.floor(100000 + Math.random() * 900000).toString();
      localStorage.setItem('host-session-id', savedSession);
    }
    setSessionId(savedSession);
    
    const savedMaxScore = localStorage.getItem('host-max-score');
    if (savedMaxScore) {
      setMaxScore(parseInt(savedMaxScore));
      setSettingsMaxScore(parseInt(savedMaxScore));
    }
  }, []);

  useEffect(() => {
    if (!currentUser || !sessionId) return;

    const socket = getSocket();
    socket.emit('joinSession', { sessionId, userId: currentUser.id });

    socket.on('sessionState', (state) => {
      setSessionState(state);
      if (state.startTime) setStartTime(state.startTime);
      if (state.endTime) setEndTime(state.endTime);
    });

    socket.on('errorMessage', (msg) => {
      toast.error(msg);
    });

    return () => {
      socket.off('sessionState');
      socket.off('errorMessage');
    };
  }, [sessionId, currentUser]);

  const triggerMatchmaking = () => {
    getSocket().emit('triggerMatchmaking', { sessionId });
  };

  const handleEndSession = () => {
    toast((t) => (
      <div>
        <p className="mb-4 text-sm font-semibold">Bạn có chắc chắn muốn kết thúc buổi đánh này? Mọi người chơi sẽ được thông báo và trở về màn hình chờ.</p>
        <div className="flex space-x-3 justify-end">
          <button 
            className="px-4 py-2 bg-slate-600 text-white rounded-lg text-sm font-bold"
            onClick={() => toast.dismiss(t.id)}
          >
            Hủy
          </button>
          <button 
            className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-bold"
            onClick={() => {
              toast.dismiss(t.id);
              getSocket().emit('endSession', { sessionId });
              localStorage.removeItem('host-session-id');
              window.location.href = '/';
            }}
          >
            Đồng ý Kết Thúc
          </button>
        </div>
      </div>
    ), { duration: Infinity });
  };
  
  const joinAsPlayer = () => {
    if (currentUser && sessionId) {
      getSocket().emit('joinQueue', { sessionId, userId: currentUser.id });
    }
  };

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName) return;
    getSocket().emit('addGuest', { sessionId, name: guestName, level: guestLevel, gender: guestGender });
    setShowGuestModal(false);
    setGuestName('');
  };

  const handleAddOrEditCourt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courtName) return;
    
    if (isEditingCourt) {
      getSocket().emit('editCourt', { sessionId, courtId: editingCourtId, courtName, startTime: courtStartTime, endTime: courtEndTime });
    } else {
      getSocket().emit('addCourt', { sessionId, courtName });
    }
    setShowCourtModal(false);
    setCourtName('');
    setCourtStartTime('');
    setCourtEndTime('');
    setIsEditingCourt(false);
  };

  const handleEditCourtClick = (court: any) => {
    setIsEditingCourt(true);
    setEditingCourtId(court.id);
    setCourtName(court.name);
    setCourtStartTime(court.startTime || '');
    setCourtEndTime(court.endTime || '');
    setShowCourtModal(true);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    getSocket().emit('setSessionTime', { sessionId, startTime, endTime });
    setMaxScore(settingsMaxScore);
    localStorage.setItem('host-max-score', settingsMaxScore.toString());
    setShowTimeModal(false);
  };

  const assignPlayerToCourt = (courtId: string, team: number, matchId?: string) => {
    if (!selectedPlayerId) return;
    getSocket().emit('assignPlayerToCourt', { sessionId, courtId, userId: selectedPlayerId, team, matchId });
    setSelectedPlayerId(null);
  };

  const removePlayerFromCourt = (courtId: string, userId: string, matchId?: string) => {
    getSocket().emit('removePlayerFromCourt', { sessionId, courtId, userId, matchId });
  };

  const startMatch = (courtId: string) => {
    getSocket().emit('startMatch', { sessionId, courtId });
  };

  const removeCourt = (courtId: string) => {
    toast((t) => (
      <div>
        <p className="mb-4 text-sm font-semibold">Bạn có chắc chắn muốn xóa sân này?</p>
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

  const updateMatchScore = (matchId: string, team1Score: number, team2Score: number) => {
    getSocket().emit('updateMatchScore', { sessionId, matchId, team1Score, team2Score });
  };

  const finishMatch = (matchId: string) => {
    getSocket().emit('finishMatch', { sessionId, matchId });
  };

  const handleSurrender = (matchId: string) => {
    setSurrenderMatchId(matchId);
    setShowSurrenderModal(true);
  };

  // Sort Leaderboard
  const allPlayers = sessionState?.players || [];
  const leaderboard = [...allPlayers].sort((a: any, b: any) => {
    if (b.totalWins !== a.totalWins) return b.totalWins - a.totalWins;
    return b.totalPointsDiff - a.totalPointsDiff;
  });

  return (
    <div className="min-h-screen p-6 md:p-12 relative overflow-hidden">
      {/* Background styling */}
      <div className="absolute top-0 left-0 w-[40rem] h-[40rem] bg-primary/10 rounded-full blur-3xl -z-10" />
      
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 glass-panel p-6 rounded-2xl gap-4">
        <div className="flex items-start">
          <button onClick={() => router.back()} className="mt-1 mr-4 p-2 bg-slate-800/50 hover:bg-slate-700 rounded-full text-slate-300 hover:text-white transition-colors flex-shrink-0" title="Quay lại trang trước">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <h2 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent">
              Host Dashboard
            </h2>
          <div className="flex items-center space-x-4 mt-2">
            <p className="text-sm text-slate-400">Mã tham gia: <span className="font-mono bg-slate-800 px-2 py-1 rounded text-white">{sessionId}</span></p>
            {sessionState?.startTime && sessionState?.endTime && (
              <p className="text-sm bg-accent/20 text-accent px-3 py-1 rounded-full font-semibold flex items-center">
                <Clock className="w-4 h-4 mr-1" />
                {sessionState.startTime} - {sessionState.endTime}
              </p>
            )}
            <button onClick={() => setShowQRModal(true)} className="text-xs ml-3 px-3 py-1 bg-white text-black font-bold rounded hover:bg-gray-200">
              Mã QR
            </button>
            <button onClick={() => setShowTimeModal(true)} className="text-xs text-primary hover:underline font-bold">
              Cài đặt chung
            </button>
            <button onClick={handleEndSession} className="text-xs text-red-400 hover:text-red-300 hover:underline font-bold ml-2">
              Kết thúc buổi
            </button>
          </div>
        </div>
        </div>
        
        <div className="flex space-x-2 flex-wrap justify-end gap-y-2">
          <button onClick={() => setShowCourtModal(true)} className="flex items-center space-x-2 px-4 py-2 bg-slate-800 text-white font-semibold rounded-xl hover:bg-slate-700 transition-colors">
            <Plus className="w-4 h-4" />
            <span>Sân ({sessionState?.courts?.length || 0})</span>
          </button>

          <button onClick={() => setShowGuestModal(true)} className="flex items-center space-x-2 px-4 py-2 bg-slate-800 text-white font-semibold rounded-xl hover:bg-slate-700 transition-colors">
            <Users className="w-4 h-4" />
            <span>Vãng Lai</span>
          </button>
          
          <button onClick={triggerMatchmaking} className="flex items-center space-x-2 px-6 py-2 bg-gradient-to-r from-primary to-accent text-white font-bold rounded-xl shadow-[0_0_20px_rgba(59,130,246,0.3)] hover:scale-105 transition-transform">
            <Zap className="w-5 h-5" />
            <span>XẾP TRẬN</span>
          </button>
        </div>
      </header>

      <main className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        
        {/* Waiting Queue */}
        <div className="col-span-1 xl:col-span-1 glass-panel rounded-3xl p-6 flex flex-col h-[600px]">
          <h3 className="text-xl font-bold mb-4 flex items-center text-white">
            <Users className="w-5 h-5 mr-2 text-primary" /> Danh sách người chơi
            <span className="ml-auto bg-primary/20 text-primary text-sm px-2 py-1 rounded-full">
              {sessionState?.players?.length || 0}
            </span>
          </h3>
          <p className="text-xs text-slate-400 mb-4 italic">Bấm chọn người chơi sau đó bấm "+ Thêm" vào sân</p>
          
          <div className="space-y-3 overflow-y-auto flex-1 pr-2">
            {sessionState?.players?.map((player: any) => {
              const isSelected = selectedPlayerId === player.userId;
              const isPaused = player.status === 'PAUSED';
              const isPlaying = player.status === 'PLAYING';
              const isDrafting = sessionState?.matches?.some((m: any) => m.status === 'DRAFTING' && m.players?.some((mp: any) => mp.userId === player.userId));
              
              return (
                <div 
                  key={player.id} 
                  onClick={() => setSelectedPlayerId(isSelected ? null : player.userId)}
                  className={`flex justify-between items-center p-3 rounded-xl cursor-pointer transition-all border ${
                    isSelected ? 'bg-primary/20 border-primary shadow-[0_0_15px_rgba(59,130,246,0.3)]' : 
                    isDrafting ? 'bg-blue-900/40 border-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.2)]' :
                    'bg-slate-800/50 border-slate-700 hover:bg-slate-700/50'
                  } ${isPaused ? 'opacity-50 grayscale' : ''}`}
                >
                  <div className="flex items-center space-x-3">
                    <div className="flex flex-col items-center space-y-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                        isSelected ? 'bg-primary text-white' : 
                        isDrafting ? 'bg-blue-500 text-white shadow-[0_0_10px_rgba(59,130,246,0.5)]' :
                        isPaused ? 'bg-slate-600 text-slate-400' : 
                        isPlaying ? 'bg-success text-white' :
                        'bg-slate-700 text-slate-300'
                      }`}>
                        {player.user.level}
                      </div>
                      <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-sm ${player.user?.gender === 'NU' ? 'bg-pink-500/20 text-pink-300' : 'bg-blue-500/20 text-blue-300'}`}>
                        {player.user?.gender === 'NU' ? 'NỮ' : 'NAM'}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <p className={`font-semibold ${
                        isSelected ? 'text-white' : 
                        isDrafting ? 'text-blue-300' :
                        isPaused ? 'text-slate-400' :
                        isPlaying ? 'text-green-300' :
                        'text-slate-200'
                      }`}>{player.user.name}</p>
                      <p className="text-[10px] text-slate-500">Trận: {player.totalGames}</p>
                    </div>
                  </div>
                  
                  {isDrafting && !isPlaying && !isPaused && (
                    <div className="flex items-center space-x-1 text-blue-400 bg-blue-400/20 px-2 py-1 rounded animate-pulse">
                      <Zap className="w-3 h-3" />
                      <span className="text-[10px] font-bold">Đang xếp...</span>
                    </div>
                  )}
                  {isPaused && (
                    <div className="flex items-center space-x-1 text-warning bg-warning/20 px-2 py-1 rounded">
                      <Coffee className="w-3 h-3" />
                      <span className="text-[10px] font-bold">Xin nghỉ</span>
                    </div>
                  )}
                  {isPlaying && (
                    <div className="flex items-center space-x-1 text-success bg-success/20 px-2 py-1 rounded">
                      <Play className="w-3 h-3 animate-pulse" />
                      <span className="text-[10px] font-bold">Đang đánh</span>
                    </div>
                  )}
                </div>
              );
            })}
            
            {(!sessionState?.players || sessionState.players.length === 0) && (
              <p className="text-center text-slate-500 py-10">Chưa có người chơi</p>
            )}
          </div>
        </div>

        {/* Active Courts */}
        <div className="col-span-1 xl:col-span-2 glass-panel rounded-3xl p-6 h-[600px] overflow-y-auto">
          <h3 className="text-xl font-bold mb-6 flex items-center text-white">
            <LayoutGrid className="w-5 h-5 mr-2 text-accent" /> Sân cầu lông
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {sessionState?.courts?.map((court: any) => {
              return (
                <CourtCard 
                  key={court.id} 
                  court={court} 
                  sessionState={sessionState}
                  selectedPlayerId={selectedPlayerId}
                  maxScore={maxScore}
                  onAssignPlayer={assignPlayerToCourt}
                  onRemovePlayer={removePlayerFromCourt}
                  onRemoveCourt={removeCourt}
                  onEditCourt={handleEditCourtClick}
                  onUpdateScore={updateMatchScore}
                  onFinishMatch={finishMatch}
                  onStartMatch={startMatch}
                  onSurrenderMatch={handleSurrender}
                />
              );
            })}
            
            {(!sessionState?.courts || sessionState.courts.length === 0) && (
              <div className="col-span-full text-center py-20 text-slate-500 flex flex-col items-center">
                <Trophy className="w-12 h-12 mb-4 opacity-20" />
                <p>Chưa có sân nào được thêm</p>
                <p className="text-sm mt-1">Bấm "+ Sân" để thêm sân mới</p>
              </div>
            )}
          </div>
        </div>

        {/* Leaderboard */}
        <div className="col-span-1 xl:col-span-1 glass-panel rounded-3xl p-6 flex flex-col h-[600px]">
          <h3 className="text-xl font-bold mb-4 flex items-center text-white">
            <Target className="w-5 h-5 mr-2 text-yellow-400" /> Bảng xếp hạng
          </h3>
          <p className="text-xs text-slate-400 mb-4 italic">Xếp hạng theo điểm và số trận thắng</p>

          <div className="flex-1 overflow-y-auto pr-2 space-y-2">
            {leaderboard.map((player: any, idx: number) => (
              <div key={player.id} className="flex items-center justify-between p-3 bg-slate-800/30 rounded-lg border border-slate-700/50">
                <div className="flex items-center space-x-3">
                  <div className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold ${
                    idx === 0 ? 'bg-yellow-500 text-black shadow-[0_0_10px_rgba(234,179,8,0.5)]' 
                    : idx === 1 ? 'bg-gray-300 text-black shadow-[0_0_10px_rgba(209,213,219,0.5)]' 
                    : idx === 2 ? 'bg-amber-700 text-white shadow-[0_0_10px_rgba(180,83,9,0.5)]' 
                    : 'bg-slate-700 text-slate-400'
                  }`}>
                    {idx + 1}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{player.user.name}</p>
                    <p className="text-[10px] text-slate-400">Trận: {player.totalGames}</p>
                  </div>
                </div>
                <div className="text-right flex flex-col items-end">
                  <p className="text-xs font-bold text-accent">{player.totalWins} THẮNG</p>
                  <p className={`text-xs font-semibold px-2 py-0.5 rounded mt-1 ${
                    player.totalPointsDiff > 0 ? 'bg-green-900/50 text-green-400' 
                    : player.totalPointsDiff < 0 ? 'bg-red-900/50 text-red-400' 
                    : 'bg-slate-800 text-slate-400'
                  }`}>
                    HS: {player.totalPointsDiff > 0 ? '+' : ''}{player.totalPointsDiff}
                  </p>
                </div>
              </div>
            ))}
            
            {leaderboard.length === 0 && (
              <p className="text-center text-slate-500 py-10">Chưa có dữ liệu</p>
            )}
          </div>
        </div>
      </main>

      {/* MODALS */}
      {showGuestModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl w-full max-w-sm shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4">Thêm Vãng Lai</h3>
            <form onSubmit={handleAddGuest} className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Tên thành viên</label>
                <input type="text" required value={guestName} onChange={e => setGuestName(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary" placeholder="Ví dụ: Anh Tiến" />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Trình độ</label>
                <div className="flex space-x-2">
                  <select value={guestLevel} onChange={e => setGuestLevel(e.target.value)} className="w-2/3 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary">
                    <option value="Y">Y (Yếu)</option>
                    <option value="Y+">Y+ (Yếu cứng)</option>
                    <option value="TB-">TB- (Trung bình yếu)</option>
                    <option value="TB">TB (Trung bình)</option>
                    <option value="TB+">TB+ (Trung bình khá)</option>
                    <option value="TBK">TBK (Khá)</option>
                  </select>
                  <select value={guestGender} onChange={e => setGuestGender(e.target.value)} className="w-1/3 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary">
                    <option value="NAM">Nam</option>
                    <option value="NU">Nữ</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end space-x-3 mt-6">
                <button type="button" onClick={() => setShowGuestModal(false)} className="px-4 py-2 text-slate-400 hover:text-white transition-colors">Hủy</button>
                <button type="submit" className="px-4 py-2 bg-primary text-white font-bold rounded-lg hover:bg-blue-600 transition-colors">Thêm vào chờ</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCourtModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl w-full max-w-sm shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4">{isEditingCourt ? 'Sửa Sân' : 'Thêm Sân Mới'}</h3>
            <form onSubmit={handleAddOrEditCourt} className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Tên/Số sân</label>
                <input type="text" required value={courtName} onChange={e => setCourtName(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary" placeholder="Ví dụ: Sân 4, Sân VIP..." autoFocus />
              </div>
              <div className="flex space-x-4">
                <div className="flex-1">
                  <label className="block text-sm text-slate-400 mb-1">Giờ bắt đầu</label>
                  <input type="time" value={courtStartTime} onChange={e => setCourtStartTime(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary" />
                </div>
                <div className="flex-1">
                  <label className="block text-sm text-slate-400 mb-1">Giờ kết thúc</label>
                  <input type="time" value={courtEndTime} onChange={e => setCourtEndTime(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary" />
                </div>
              </div>
              <p className="text-[10px] text-slate-500 mt-1 italic">Bạn có thể bỏ trống phần giờ nếu không giới hạn.</p>
              <div className="flex justify-end space-x-3 mt-6">
                <button type="button" onClick={() => { setShowCourtModal(false); setIsEditingCourt(false); }} className="px-4 py-2 text-slate-400 hover:text-white transition-colors">Hủy</button>
                <button type="submit" className="px-4 py-2 bg-primary text-white font-bold rounded-lg hover:bg-blue-600 transition-colors">Lưu</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showTimeModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl w-full max-w-sm shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4">Cài Đặt Chung</h3>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="flex space-x-4">
                <div className="flex-1">
                  <label className="block text-sm text-slate-400 mb-1">Từ giờ</label>
                  <input type="time" required value={startTime} onChange={e => setStartTime(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary" />
                </div>
                <div className="flex-1">
                  <label className="block text-sm text-slate-400 mb-1">Đến giờ</label>
                  <input type="time" required value={endTime} onChange={e => setEndTime(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary" />
                </div>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Điểm tối đa 1 trận</label>
                <select value={settingsMaxScore} onChange={e => setSettingsMaxScore(parseInt(e.target.value))} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary">
                  <option value={15}>15 Điểm</option>
                  <option value={21}>21 Điểm</option>
                  <option value={30}>30 Điểm</option>
                  <option value={31}>31 Điểm</option>
                </select>
              </div>
              <div className="flex justify-end space-x-3 mt-6">
                <button type="button" onClick={() => setShowTimeModal(false)} className="px-4 py-2 text-slate-400 hover:text-white transition-colors">Hủy</button>
                <button type="submit" className="px-4 py-2 bg-primary text-white font-bold rounded-lg hover:bg-blue-600 transition-colors">Lưu cài đặt</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSurrenderModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
          <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl w-full max-w-sm shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4 text-center">Trận chưa đủ điểm</h3>
            <p className="text-slate-300 text-sm mb-6 text-center">Xác nhận có đội bỏ cuộc?</p>
            <div className="flex flex-col space-y-3">
              <button onClick={() => { getSocket().emit('finishMatch', { sessionId, matchId: surrenderMatchId, surrenderTeam: 1 }); setShowSurrenderModal(false); }} className="w-full py-3 bg-blue-600/80 hover:bg-blue-600 text-white font-bold rounded-xl text-sm">Bên Xanh bỏ cuộc (Đỏ thắng)</button>
              <button onClick={() => { getSocket().emit('finishMatch', { sessionId, matchId: surrenderMatchId, surrenderTeam: 2 }); setShowSurrenderModal(false); }} className="w-full py-3 bg-red-600/80 hover:bg-red-600 text-white font-bold rounded-xl text-sm">Bên Đỏ bỏ cuộc (Xanh thắng)</button>
              <button onClick={() => { getSocket().emit('finishMatch', { sessionId, matchId: surrenderMatchId }); setShowSurrenderModal(false); }} className="w-full py-3 bg-emerald-600/80 hover:bg-emerald-600 text-white font-bold rounded-xl text-sm">Giữ nguyên tỉ số (Không ai bỏ cuộc)</button>
              <button onClick={() => setShowSurrenderModal(false)} className="w-full py-3 bg-slate-700/80 hover:bg-slate-700 text-white font-bold rounded-xl text-sm">Hủy</button>
            </div>
          </div>
        </div>
      )}

      {showQRModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 p-8 rounded-2xl w-full max-w-sm shadow-2xl flex flex-col items-center">
            <h3 className="text-xl font-bold text-white mb-2">Mã Tham Gia</h3>
            <p className="text-sm text-slate-400 mb-6 text-center">Người chơi có thể nhập mã này hoặc quét QR để tham gia.</p>
            
            <div className="bg-white p-4 rounded-xl mb-6">
              <QRCodeSVG value={sessionId} size={200} />
            </div>
            
            <div className="text-4xl font-black text-accent tracking-[0.2em] mb-8">{sessionId}</div>

            <button onClick={() => setShowQRModal(false)} className="w-full px-4 py-3 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-700 transition-colors">Đóng</button>
          </div>
        </div>
      )}
    </div>
  );
}

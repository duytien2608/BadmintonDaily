"use client";

import { useEffect, useState, useRef } from 'react';
import { getSocket } from '../../lib/socket';
import { Activity, Clock, Coffee, Play, User as UserIcon, QrCode, X, Target, Trophy, BellRing, ArrowLeft } from 'lucide-react';
import { Scanner } from '@yudiel/react-qr-scanner';
import toast from 'react-hot-toast';

export default function PlayerDashboard() {
  const [status, setStatus] = useState<'WAITING' | 'PLAYING' | 'PAUSED'>('WAITING');
  const [sessionId, setSessionId] = useState('');
  const [hasJoined, setHasJoined] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [sessionState, setSessionState] = useState<any>(null);
  const [showTurnNotification, setShowTurnNotification] = useState(false);
  const [assignedCourt, setAssignedCourt] = useState<any>(null);

  const sessionStateRef = useRef<any>(null);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) setCurrentUser(JSON.parse(userStr));
    
    const savedSessionId = sessionStorage.getItem("currentSessionId");
    if (savedSessionId) {
      setSessionId(savedSessionId);
      setHasJoined(true);
    }
  }, []);

  useEffect(() => {
    if (!currentUser || !hasJoined || !sessionId) return;

    const socket = getSocket();

    socket.emit('joinSession', { sessionId, userId: currentUser.id });
    socket.emit('joinQueue', { sessionId, userId: currentUser.id });

    socket.on('sessionState', (state) => {
      setSessionState(state);
      sessionStateRef.current = state;
      const me = state.players?.find((p: any) => p.userId === currentUser.id);
      if (me) setStatus(me.status);
    });

    socket.on('matchStarted', (data) => {
      const isMe = data.players.some((p: any) => p.userId === currentUser.id);
      if (isMe) {
        const court = sessionStateRef.current?.courts?.find((c: any) => c.id === data.courtId);
        setAssignedCourt(court);
        setShowTurnNotification(true);
        // Play notification sound if possible
        try {
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
          audio.play();
        } catch (e) {
          console.error('Could not play sound');
        }
      }
    });

    socket.on('sessionEnded', () => {
      toast.error('Buổi đánh đã được kết thúc bởi Host. Cảm ơn bạn đã tham gia!', { duration: 5000 });
      sessionStorage.removeItem("currentSessionId");
      setHasJoined(false);
      setSessionId('');
      setTimeout(() => {
        window.location.href = '/';
      }, 3000);
    });

    socket.on('errorMessage', (msg) => {
      toast.error(msg);
      sessionStorage.removeItem("currentSessionId");
      setHasJoined(false);
      setSessionId('');
    });

    return () => {
      socket.off('sessionState');
      socket.off('matchStarted');
      socket.off('sessionEnded');
      socket.off('errorMessage');
    };
  }, [sessionId, currentUser, hasJoined]);

  const togglePause = () => {
    if (!currentUser) return;
    const newStatus = status === 'PAUSED' ? 'WAITING' : 'PAUSED';
    setStatus(newStatus);
    getSocket().emit('toggleStatus', { sessionId, userId: currentUser.id, status: newStatus });
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (sessionId.trim()) {
      sessionStorage.setItem("currentSessionId", sessionId.trim());
      setHasJoined(true);
    }
  };

  if (!hasJoined) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 relative">
        <button onClick={() => window.history.back()} className="absolute top-6 left-6 md:top-8 md:left-8 p-3 bg-slate-800/50 hover:bg-slate-700 rounded-full text-slate-300 hover:text-white transition-colors z-10 shadow-lg border border-slate-700" title="Quay lại trang trước">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div className="absolute top-0 right-0 w-[40rem] h-[40rem] bg-accent/10 rounded-full blur-3xl -z-10" />
        <div className="glass-panel p-8 rounded-3xl w-full max-w-md text-center">
          <div className="w-16 h-16 bg-accent/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <UserIcon className="text-accent w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Tham gia buổi đánh</h1>
          <p className="text-slate-400 mb-8">Nhập mã tham gia từ Host hoặc quét mã QR</p>

          <form onSubmit={handleJoin} className="flex flex-col space-y-4">
            <input
              type="text"
              placeholder="Ví dụ: 123456"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              className="w-full px-4 py-3 bg-slate-900/50 border border-slate-700 rounded-xl focus:outline-none focus:border-accent text-white font-black tracking-widest text-center text-xl"
              required
            />
            <button
              type="submit"
              className="w-full py-3 bg-accent hover:bg-accent/90 text-white font-bold rounded-xl transition-all shadow-[0_0_15px_rgba(59,130,246,0.3)]"
            >
              Vào Hàng Chờ
            </button>
            <button
              type="button"
              onClick={() => setShowScanner(true)}
              className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl flex justify-center items-center space-x-2 transition-all"
            >
              <QrCode className="w-5 h-5" />
              <span>Quét mã QR</span>
            </button>
          </form>
        </div>

        {showScanner && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-sm overflow-hidden relative shadow-2xl">
              <button
                onClick={() => setShowScanner(false)}
                className="absolute top-4 right-4 z-10 bg-black/50 p-2 rounded-full text-white hover:bg-black"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="p-4 bg-slate-800 text-center">
                <h3 className="text-lg font-bold text-white">Quét mã QR Host</h3>
              </div>

              <div className="aspect-square bg-black">
                <Scanner
                  onScan={(result) => {
                    if (result && result.length > 0) {
                      const text = result[0].rawValue;
                      setSessionId(text);
                      sessionStorage.setItem("currentSessionId", text);
                      setHasJoined(true);
                      setShowScanner(false);
                    }
                  }}
                  onError={(error) => console.log(error?.message)}
                />
              </div>

              <div className="p-4 bg-slate-800 text-center text-sm text-slate-400">
                Hãy đưa mã QR vào khung hình
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Calculate Leaderboard & Player Stats
  const allPlayers = sessionState?.players || [];
  const leaderboard = [...allPlayers].sort((a: any, b: any) => {
    if (b.totalWins !== a.totalWins) return b.totalWins - a.totalWins;
    return b.totalPointsDiff - a.totalPointsDiff;
  });

  const myStats = allPlayers.find((p: any) => p.userId === currentUser?.id);
  const myRank = leaderboard.findIndex((p: any) => p.userId === currentUser?.id) + 1;

  return (
    <div className="min-h-screen p-6 md:p-12 relative overflow-hidden">
      {/* Background styling */}
      <div className="absolute top-0 right-0 w-[40rem] h-[40rem] bg-accent/10 rounded-full blur-3xl -z-10" />

      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 glass-panel p-4 md:p-6 rounded-2xl gap-4 relative">
        <div className="flex items-center space-x-4">
          <button onClick={() => window.history.back()} className="p-2 bg-slate-800/50 hover:bg-slate-700 rounded-full text-slate-300 hover:text-white transition-colors" title="Quay lại trang trước">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-accent to-primary p-0.5">
            <div className="w-full h-full bg-slate-900 rounded-full flex items-center justify-center">
              <UserIcon className="w-7 h-7 text-white" />
            </div>
          </div>
          <div>
            <h2 className="text-2xl font-bold">{currentUser?.name}</h2>
            <div className="flex items-center space-x-2 mt-1">
              <span className="text-xs bg-slate-800 px-2 py-1 rounded text-slate-300 font-semibold border border-slate-700">Trình độ: {currentUser?.level}</span>
              <span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded font-mono border border-primary/20">Mã: {sessionId}</span>
            </div>
          </div>
        </div>

        <div className={`px-5 py-2.5 rounded-full font-bold flex items-center space-x-2 shadow-lg border ${status === 'PLAYING' ? 'bg-success/20 text-success border-success/30 shadow-success/20' :
            status === 'PAUSED' ? 'bg-warning/20 text-warning border-warning/30 shadow-warning/20' :
              'bg-primary/20 text-primary border-primary/30 shadow-primary/20'
          }`}>
          {status === 'PLAYING' && <Play className="w-5 h-5 animate-pulse" />}
          {status === 'PAUSED' && <Coffee className="w-5 h-5" />}
          {status === 'WAITING' && <Clock className="w-5 h-5 animate-pulse" />}
          <span className="tracking-wide">{status === 'WAITING' ? 'ĐANG CHỜ' : status === 'PLAYING' ? 'ĐANG ĐÁNH' : 'ĐANG NGHỈ'}</span>
        </div>
      </header>

      <main className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Left Column: Stats & Controls */}
        <div className="col-span-1 space-y-6">
          <div className="glass-panel rounded-3xl p-6">
            <h3 className="text-xl font-bold mb-6 flex items-center">
              <Activity className="w-5 h-5 mr-2 text-accent" /> Thống kê cá nhân
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700 text-center">
                <p className="text-xs text-slate-400 mb-1 font-semibold uppercase">Số trận</p>
                <p className="text-3xl font-black text-white">{myStats?.totalGames || 0}</p>
              </div>
              <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700 text-center">
                <p className="text-xs text-slate-400 mb-1 font-semibold uppercase">Trận thắng</p>
                <p className="text-3xl font-black text-accent">{myStats?.totalWins || 0}</p>
              </div>
              <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700 text-center">
                <p className="text-xs text-slate-400 mb-1 font-semibold uppercase">Hiệu số</p>
                <p className={`text-3xl font-black ${myStats?.totalPointsDiff > 0 ? 'text-green-400' : myStats?.totalPointsDiff < 0 ? 'text-red-400' : 'text-slate-300'}`}>
                  {myStats?.totalPointsDiff > 0 ? '+' : ''}{myStats?.totalPointsDiff || 0}
                </p>
              </div>
              <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700 text-center">
                <p className="text-xs text-slate-400 mb-1 font-semibold uppercase">Hạng</p>
                <p className="text-3xl font-black text-yellow-400">#{myRank || '-'}</p>
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-6">
            <h3 className="text-lg font-bold mb-3 flex items-center">
              <Coffee className="w-5 h-5 mr-2 text-warning" /> Nghỉ ngơi
            </h3>
            <p className="text-xs text-slate-400 mb-5 leading-relaxed">
              Bạn có thể tạm dừng xếp trận nếu đang mệt hoặc có việc bận. Khi bật lại, bạn sẽ được xếp vào hàng chờ.
            </p>

            <button
              onClick={togglePause}
              className={`w-full py-4 rounded-xl font-bold transition-all flex items-center justify-center space-x-2 ${status === 'PAUSED'
                  ? 'bg-primary hover:bg-primary/90 text-white shadow-[0_0_20px_rgba(59,130,246,0.4)]'
                  : 'bg-slate-700 hover:bg-slate-600 text-white'
                }`}
              disabled={status === 'PLAYING'}
            >
              {status === 'PAUSED' ? 'SẴN SÀNG ĐÁNH TIẾP' : 'XIN NGHỈ LƯỢT SAU'}
            </button>
          </div>
        </div>

        {/* Middle Column: Active Courts */}
        <div className="col-span-1 xl:col-span-1 glass-panel rounded-3xl p-6 h-[600px] overflow-y-auto">
          <h3 className="text-xl font-bold mb-6 text-white flex items-center">
            <Trophy className="w-5 h-5 mr-2 text-success" /> Sân đang đánh
          </h3>

          <div className="space-y-4">
            {sessionState?.courts?.map((court: any) => {
              const match = sessionState?.matches?.find((m: any) => m.courtId === court.id);
              if (!match || match.status !== 'ONGOING') return null; // Only show ongoing on player side

              const t1Players = match.players.filter((p: any) => p.team === 1);
              const t2Players = match.players.filter((p: any) => p.team === 2);

              return (
                <div key={court.id} className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 shadow-lg relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-success"></div>
                  <div className="flex justify-between items-center mb-4 pl-3">
                    <span className="font-bold text-white">{court.name}</span>
                    <span className="text-[10px] uppercase font-bold px-2 py-1 bg-success/20 text-success rounded-full flex items-center">
                      <span className="w-2 h-2 rounded-full bg-success mr-1 animate-pulse"></span>
                      ONGOING
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm pl-3">
                    <div className="flex flex-col space-y-1.5 flex-1">
                      {t1Players.map((p: any) => (
                        <span key={p.id} className={`px-2 py-1.5 rounded font-semibold text-xs truncate ${p.userId === currentUser?.id ? 'bg-primary/40 text-white border border-primary/50' : 'bg-slate-700 text-slate-300'}`}>
                          {p.user?.name}
                        </span>
                      ))}
                    </div>
                    <div className="flex flex-col items-center px-4">
                      <span className="text-lg font-black text-slate-500 mb-1">VS</span>
                      <div className="flex items-center space-x-2 bg-black/50 px-2 py-1 rounded">
                        <span className="font-bold text-blue-400">{match.team1Score}</span>
                        <span className="text-slate-600">-</span>
                        <span className="font-bold text-red-400">{match.team2Score}</span>
                      </div>
                    </div>
                    <div className="flex flex-col space-y-1.5 flex-1 items-end">
                      {t2Players.map((p: any) => (
                        <span key={p.id} className={`px-2 py-1.5 rounded font-semibold text-xs truncate ${p.userId === currentUser?.id ? 'bg-primary/40 text-white border border-primary/50' : 'bg-slate-700 text-slate-300'}`}>
                          {p.user?.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

            {(!sessionState?.matches?.some((m: any) => m.status === 'ONGOING')) && (
              <div className="text-center py-10 text-slate-500 flex flex-col items-center justify-center h-40">
                <p>Chưa có trận đấu nào diễn ra</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Leaderboard */}
        <div className="col-span-1 glass-panel rounded-3xl p-6 flex flex-col h-[600px]">
          <h3 className="text-xl font-bold mb-4 flex items-center text-white">
            <Target className="w-5 h-5 mr-2 text-yellow-400" /> Bảng xếp hạng
          </h3>
          <p className="text-xs text-slate-400 mb-4 italic">Cập nhật liên tục sau mỗi trận</p>

          <div className="flex-1 overflow-y-auto pr-2 space-y-2">
            {leaderboard.map((player: any, idx: number) => {
              const isMe = player.userId === currentUser?.id;
              return (
                <div key={player.id} className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${isMe ? 'bg-primary/20 border-primary/50 shadow-[0_0_15px_rgba(59,130,246,0.2)]' : 'bg-slate-800/30 border-slate-700/50 hover:bg-slate-800/70'
                  }`}>
                  <div className="flex items-center space-x-3">
                    <div className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold ${idx === 0 ? 'bg-yellow-500 text-black shadow-[0_0_10px_rgba(234,179,8,0.5)]'
                        : idx === 1 ? 'bg-gray-300 text-black shadow-[0_0_10px_rgba(209,213,219,0.5)]'
                          : idx === 2 ? 'bg-amber-700 text-white shadow-[0_0_10px_rgba(180,83,9,0.5)]'
                            : 'bg-slate-700 text-slate-400'
                      }`}>
                      {idx + 1}
                    </div>
                    <div>
                      <p className={`text-sm font-semibold ${isMe ? 'text-primary' : 'text-white'}`}>{player.user.name} {isMe && '(Bạn)'}</p>
                      <p className="text-[10px] text-slate-400">Trận: {player.totalGames}</p>
                    </div>
                  </div>
                  <div className="text-right flex flex-col items-end">
                    <p className="text-xs font-bold text-accent">{player.totalWins} THẮNG</p>
                    <p className={`text-[10px] font-semibold px-2 py-0.5 rounded mt-1 ${player.totalPointsDiff > 0 ? 'bg-green-900/50 text-green-400'
                        : player.totalPointsDiff < 0 ? 'bg-red-900/50 text-red-400'
                          : 'bg-slate-800 text-slate-400'
                      }`}>
                      HS: {player.totalPointsDiff > 0 ? '+' : ''}{player.totalPointsDiff}
                    </p>
                  </div>
                </div>
              );
            })}

            {leaderboard.length === 0 && (
              <p className="text-center text-slate-500 py-10">Chưa có dữ liệu</p>
            )}
          </div>
        </div>

      </main>

      {/* Turn Notification Modal */}
      {showTurnNotification && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-gradient-to-b from-slate-800 to-slate-900 border-2 border-accent p-8 rounded-3xl w-full max-w-md shadow-[0_0_50px_rgba(59,130,246,0.5)] flex flex-col items-center text-center transform transition-all scale-100">
            <div className="w-20 h-20 bg-accent/20 rounded-full flex items-center justify-center mb-6 animate-pulse">
              <BellRing className="w-10 h-10 text-accent" />
            </div>

            <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent mb-2">ĐẾN LƯỢT CHƠI!</h2>

            <p className="text-slate-300 mb-8 text-lg">
              Bạn đã được xếp vào <span className="font-bold text-white text-xl bg-slate-800 px-3 py-1 rounded-lg border border-slate-700 inline-block mt-2">{assignedCourt?.name || 'sân'}</span>
            </p>

            <button
              onClick={() => setShowTurnNotification(false)}
              className="w-full py-4 bg-accent hover:bg-accent/80 text-white font-black text-lg rounded-xl transition-all shadow-[0_0_20px_rgba(59,130,246,0.4)]"
            >
              VÀO SÂN NGAY
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

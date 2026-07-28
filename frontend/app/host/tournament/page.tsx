"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import { Users, Trophy, Zap, Shield, Target } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

let socket: Socket;
const getSocket = () => {
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001');
  }
  return socket;
};

export default function TournamentDashboard() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState<string>('');
  const [sessionState, setSessionState] = useState<any>(null);
  const [showQRModal, setShowQRModal] = useState(false);

  // Tournament settings
  const [format, setFormat] = useState('KNOCKOUT'); // or 'ROUND_ROBIN'
  const [maxScore, setMaxScore] = useState(21);
  const [generationType, setGenerationType] = useState('RANDOM_ANY'); // RANDOM_MENS, RANDOM_MIXED

  useEffect(() => {
    let savedSession = localStorage.getItem('tournament-session-id');
    if (!savedSession) {
      savedSession = 'T' + Math.floor(100000 + Math.random() * 900000).toString();
      localStorage.setItem('tournament-session-id', savedSession);
    }
    setSessionId(savedSession);
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    const s = getSocket();
    s.emit('createTournamentSession', { sessionId, userId: 'host', format, maxScore });
    
    s.on('sessionState', (state) => {
      setSessionState(state);
    });
    
    return () => {
      s.off('sessionState');
    };
  }, [sessionId, format, maxScore]);

  const generateTeams = () => {
    if(confirm("Tạo đội thi đấu từ danh sách hiện tại?")) {
      getSocket().emit('generateTournamentTeams', { sessionId, method: generationType });
    }
  };

  const startTournament = () => {
    if(confirm("Bắt đầu giải đấu? Không thể thêm người sau khi bắt đầu!")) {
      getSocket().emit('startTournament', { sessionId });
      toast.success("Giải đấu bắt đầu!");
      router.push('/host/tournament/ongoing');
    }
  };

  return (
    <div className="min-h-screen p-6 md:p-12 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[40rem] h-[40rem] bg-purple-600/10 rounded-full blur-3xl -z-10" />
      
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 glass-panel p-6 rounded-2xl gap-4 border border-purple-500/20">
        <div>
          <h2 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-accent">
            Tổ Chức Giải Đấu
          </h2>
          <div className="flex items-center space-x-4 mt-2">
            <p className="text-sm text-slate-400">Mã giải đấu: <span className="font-mono bg-slate-800 px-2 py-1 rounded text-white">{sessionId}</span></p>
            <button onClick={() => setShowQRModal(true)} className="text-xs px-3 py-1 bg-white text-black font-bold rounded hover:bg-gray-200">
              Mã QR Tham Gia
            </button>
          </div>
        </div>
      </header>

      <main className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Setup Panel */}
        <div className="col-span-1 glass-panel rounded-3xl p-6 h-[600px] flex flex-col">
          <h3 className="text-xl font-bold mb-4 flex items-center text-white">
            <Shield className="w-5 h-5 mr-2 text-purple-400" /> Cài Đặt Giải
          </h3>
          
          <div className="space-y-4 flex-1">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Thể thức thi đấu</label>
              <select value={format} onChange={e => setFormat(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white">
                <option value="KNOCKOUT">Loại trực tiếp</option>
                <option value="ROUND_ROBIN">Đấu vòng tròn</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm text-slate-400 mb-1">Điểm tối đa</label>
              <select value={maxScore} onChange={e => setMaxScore(parseInt(e.target.value))} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white">
                <option value={15}>15 Điểm</option>
                <option value={21}>21 Điểm</option>
                <option value={31}>31 Điểm</option>
              </select>
            </div>

            <div className="pt-4 border-t border-white/10">
              <label className="block text-sm text-slate-400 mb-2">Bốc thăm ghép cặp</label>
              <select value={generationType} onChange={e => setGenerationType(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white mb-3">
                <option value="RANDOM_ANY">Ngẫu nhiên tự do</option>
                <option value="RANDOM_MENS">Đôi Nam / Đôi Nữ</option>
                <option value="RANDOM_MIXED">Đôi Nam Nữ</option>
              </select>
              <button onClick={generateTeams} className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-lg transition-colors">
                Tạo Đội Tự Động
              </button>
            </div>
          </div>

          <button onClick={startTournament} className="w-full mt-4 py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold rounded-xl shadow-lg hover:scale-[1.02] transition-transform">
            BẮT ĐẦU GIẢI ĐẤU
          </button>
        </div>

        {/* Players & Teams View */}
        <div className="col-span-1 xl:col-span-2 grid grid-cols-2 gap-6 h-[600px]">
          {/* Waiting Players */}
          <div className="glass-panel rounded-3xl p-6 flex flex-col h-full overflow-hidden">
            <h3 className="text-lg font-bold mb-4 flex items-center text-white">
              <Users className="w-5 h-5 mr-2 text-blue-400" /> Đã tham gia ({sessionState?.players?.length || 0})
            </h3>
            <div className="flex-1 overflow-y-auto pr-2 space-y-2">
              {sessionState?.players?.map((player: any) => (
                <div key={player.id} className="flex justify-between items-center p-3 rounded-xl bg-slate-800/50 border border-slate-700">
                  <div className="flex flex-col">
                    <p className="font-semibold text-white">{player.user?.name}</p>
                    <p className="text-[10px] text-slate-400">{player.user?.gender === 'NU' ? 'Nữ' : 'Nam'} - {player.user?.level}</p>
                  </div>
                </div>
              ))}
              {(!sessionState?.players || sessionState.players.length === 0) && (
                <p className="text-center text-slate-500 py-10 text-sm">Chưa có ai tham gia</p>
              )}
            </div>
          </div>

          {/* Generated Teams */}
          <div className="glass-panel rounded-3xl p-6 flex flex-col h-full overflow-hidden">
            <h3 className="text-lg font-bold mb-4 flex items-center text-white">
              <Target className="w-5 h-5 mr-2 text-green-400" /> Các Đội ({sessionState?.tournamentTeams?.length || 0})
            </h3>
            <div className="flex-1 overflow-y-auto pr-2 space-y-2">
              {sessionState?.tournamentTeams?.map((team: any, index: number) => (
                <div key={team.id} className="flex flex-col p-3 rounded-xl bg-green-900/20 border border-green-500/30">
                  <p className="font-bold text-green-400 mb-1">{team.name || `Đội ${index + 1}`}</p>
                  <p className="text-sm text-slate-300">1. {team.player1?.name}</p>
                  {team.player2 && <p className="text-sm text-slate-300">2. {team.player2?.name}</p>}
                </div>
              ))}
              {(!sessionState?.tournamentTeams || sessionState.tournamentTeams.length === 0) && (
                <p className="text-center text-slate-500 py-10 text-sm">Chưa có đội nào được tạo</p>
              )}
            </div>
          </div>
        </div>

      </main>

      {/* QR Modal */}
      {showQRModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 p-8 rounded-2xl w-full max-w-sm shadow-2xl flex flex-col items-center">
            <h3 className="text-xl font-bold text-white mb-2">Mã Tham Gia Giải</h3>
            <div className="bg-white p-4 rounded-xl mb-6 mt-4">
              <QRCodeSVG value={sessionId} size={200} />
            </div>
            <div className="text-4xl font-black text-purple-400 tracking-[0.2em] mb-8">{sessionId}</div>
            <button onClick={() => setShowQRModal(false)} className="w-full px-4 py-3 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-700 transition-colors">Đóng</button>
          </div>
        </div>
      )}
    </div>
  );
}

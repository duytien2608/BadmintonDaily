"use client";

import Link from "next/link";
import { ArrowRight, User, Shield, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const [user, setUser] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      router.push("/login");
    } else {
      setUser(JSON.parse(storedUser));
    }
  }, [router]);

  if (!user) return null; // Hoặc loading spinner

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 relative overflow-hidden">
      
      {/* Decorative Circles */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-1/4 right-1/4 w-[30rem] h-[30rem] bg-accent/20 rounded-full blur-3xl -z-10" />

      <div className="text-center z-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
        <Link href="/profile">
          <div className="inline-flex items-center justify-center px-4 py-2 mb-6 rounded-full glass-panel text-sm font-medium text-accent hover:bg-slate-800/80 transition-colors cursor-pointer border border-accent/20 hover:border-accent/50 shadow-[0_0_15px_rgba(59,130,246,0.2)]">
            <User className="w-4 h-4 mr-2" /> 
            Xin chào, {user.name} ({user.level})
          </div>
        </Link>
        
        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6 bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent">
          Quản Lý Cầu Lông <br /> Real-time
        </h1>
        
        <p className="max-w-2xl text-lg md:text-xl text-slate-300 mb-12 mx-auto leading-relaxed">
          Nền tảng sắp xếp trận đấu thông minh, cân bằng trình độ tự động. Bắt đầu ngay bằng cách chọn vai trò của bạn.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto w-full">
          {/* Host Card */}
          <Link href="/host">
            <div className="glass-panel rounded-3xl p-8 text-left h-full border border-primary/20 hover:border-primary/50 transition-all group cursor-pointer hover:bg-slate-800/50">
              <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <Shield className="text-primary w-7 h-7" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Host / Quản lý</h2>
              <p className="text-slate-400 mb-6 line-clamp-2">
                Tạo buổi đánh mới, quản lý số sân, và kích hoạt chia trận đấu tự động.
              </p>
              <div className="flex items-center text-primary font-semibold">
                Bắt đầu <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>

          {/* Player Card */}
          <Link href="/player">
            <div className="glass-panel rounded-3xl p-8 text-left h-full border border-accent/20 hover:border-accent/50 transition-all group cursor-pointer hover:bg-slate-800/50">
              <div className="w-14 h-14 rounded-2xl bg-accent/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <User className="text-accent w-7 h-7" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Player / Người chơi</h2>
              <p className="text-slate-400 mb-6 line-clamp-2">
                Quét QR check-in, xem hàng chờ và bật trạng thái xin nghỉ lượt.
              </p>
              <div className="flex items-center text-accent font-semibold">
                Tham gia <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>

          {/* Tournament Host Card */}
          <Link href="/host/tournament">
            <div className="glass-panel rounded-3xl p-8 text-left h-full border border-purple-500/20 hover:border-purple-500/50 transition-all group cursor-pointer hover:bg-slate-800/50">
              <div className="w-14 h-14 rounded-2xl bg-purple-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <Trophy className="text-purple-400 w-7 h-7" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Tổ Chức Giải</h2>
              <p className="text-slate-400 mb-6 line-clamp-3">
                Tạo giải đấu vòng tròn hoặc loại trực tiếp, bốc thăm chia nhánh tự động.
              </p>
              <div className="flex items-center text-purple-400 font-semibold">
                Tạo giải <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>
        </div>
      </div>
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, User as UserIcon } from "lucide-react";
import { API_ENDPOINTS } from "../../lib/api";
import toast from "react-hot-toast";

const LEVELS = ["Y", "Y+", "TB-", "TB", "TB+", "TBK"];

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [name, setName] = useState("");
  const [level, setLevel] = useState("TB");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const router = useRouter();

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      router.push("/login");
    } else {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
      setName(parsedUser.name || "");
      setLevel(parsedUser.level || "TB");
      
      // Fetch history
      fetch(API_ENDPOINTS.GET_HISTORY(parsedUser.id))
        .then(res => res.json())
        .then(data => {
          if (data.history) setHistory(data.history);
        })
        .catch(console.error);
    }
  }, [router]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    
    setLoading(true);
    try {
      const res = await fetch(API_ENDPOINTS.UPDATE_PROFILE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id, name, level }),
      });
      const data = await res.json();
      
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
        toast.success("Cập nhật thành công!");
        router.push("/");
      }
    } catch (err) {
      console.error(err);
      toast.error("Cập nhật thất bại.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    // Nếu dùng NextAuth, cần signOut nữa nhưng user object chính là trong localStorage
    router.push("/login");
  };

  if (!user) return null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-8 relative overflow-hidden">
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full blur-3xl -z-10" />
      
      <div className="glass-panel p-8 rounded-3xl w-full max-w-2xl animate-in fade-in slide-in-from-bottom-8 relative z-10 my-8">
        <button 
          onClick={() => router.push("/")}
          className="absolute top-6 left-6 text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>

        <div className="flex justify-center mb-6 mt-4">
          <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-accent to-primary p-0.5">
            <div className="w-full h-full bg-slate-900 rounded-full flex items-center justify-center overflow-hidden">
              {user.avatar ? (
                <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <UserIcon className="text-white w-8 h-8" />
              )}
            </div>
          </div>
        </div>
        
        <h2 className="text-3xl font-extrabold text-center text-white mb-2">Hồ sơ cá nhân</h2>
        <p className="text-slate-400 text-center mb-8">{user.email || "Tài khoản vãng lai"}</p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8 pt-8 border-t border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-white mb-6">Thông tin cá nhân</h2>
            <form onSubmit={handleUpdate} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Tên hiển thị</label>
                <input 
                  type="text" 
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-primary transition-colors"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Trình độ của bạn</label>
                <select 
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-primary transition-colors appearance-none"
                >
                  {LEVELS.map(l => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              
              <button 
                type="submit"
                disabled={loading}
                className="w-full flex justify-center items-center px-6 py-3 bg-gradient-to-r from-primary to-accent text-white font-bold rounded-xl shadow-[0_0_20px_rgba(59,130,246,0.3)] hover:scale-105 transition-transform disabled:opacity-50"
              >
                {loading ? "Đang xử lý..." : (
                  <>Lưu thông tin <Save className="ml-2 w-4 h-4" /></>
                )}
              </button>
            </form>

            <button 
              onClick={handleLogout}
              className="w-full mt-4 flex justify-center items-center px-6 py-3 bg-red-900/30 text-red-400 font-bold rounded-xl hover:bg-red-900/50 transition-colors"
            >
              Đăng xuất
            </button>
          </div>

          <div>
            <h2 className="text-xl font-bold text-white mb-6">Lịch sử tham gia</h2>
            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
              {history.length > 0 ? history.map((item: any) => (
                <div key={item.id} className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 hover:border-slate-600 transition-colors">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-sm font-medium text-slate-400">{new Date(item.session?.date || Date.now()).toLocaleDateString('vi-VN')}</span>
                    <span className="text-xs bg-slate-700 px-2 py-1 rounded text-white font-mono">{item.sessionId}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-slate-900/50 p-2 rounded-lg">
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Số trận</p>
                      <p className="text-lg font-black text-white">{item.totalGames}</p>
                    </div>
                    <div className="bg-slate-900/50 p-2 rounded-lg">
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Thắng</p>
                      <p className="text-lg font-black text-accent">{item.totalWins}</p>
                    </div>
                    <div className="bg-slate-900/50 p-2 rounded-lg">
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Hiệu số</p>
                      <p className={`text-lg font-black ${item.totalPointsDiff > 0 ? 'text-green-400' : item.totalPointsDiff < 0 ? 'text-red-400' : 'text-slate-300'}`}>
                        {item.totalPointsDiff > 0 ? '+' : ''}{item.totalPointsDiff}
                      </p>
                    </div>
                  </div>
                </div>
              )) : (
                <div className="text-center py-10 text-slate-500">
                  <p>Chưa có lịch sử tham gia</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

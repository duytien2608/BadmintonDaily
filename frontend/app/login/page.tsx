"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, User } from "lucide-react";
import toast from "react-hot-toast";
import { signIn, useSession } from "next-auth/react";
import { API_ENDPOINTS } from "../../lib/api";

const LEVELS = ["Y", "Y+", "TB-", "TB", "TB+", "TBK"];

export default function LoginPage() {
  const [name, setName] = useState("");
  const [level, setLevel] = useState("TB");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  
  const { data: session, status } = useSession();
  
  // State for the Level Selection Popup
  const [showLevelPopup, setShowLevelPopup] = useState(false);
  const [tempUser, setTempUser] = useState<any>(null);
  const [hasProcessedSession, setHasProcessedSession] = useState(false);

  useEffect(() => {
    if (status === "authenticated" && session?.user && !hasProcessedSession) {
      setHasProcessedSession(true);
      handleGoogleLoginSuccess(session.user);
    }
  }, [status, session, hasProcessedSession]);

  const handleGoogleLoginSuccess = async (googleUser: any) => {
    setLoading(true);
    try {
      const res = await fetch(API_ENDPOINTS.LOGIN_GOOGLE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: googleUser.email,
          name: googleUser.name,
          avatar: googleUser.image,
          googleId: (googleUser as any).id || googleUser.email,
        }),
      });
      const data = await res.json();
      
      if (data.requireLevel) {
        setTempUser(data.tempUser);
        setShowLevelPopup(true);
      } else if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
        router.push("/");
      }
    } catch (err) {
      console.error(err);
      toast.error("Lỗi khi kết nối với máy chủ.");
    } finally {
      setLoading(false);
    }
  };

  const submitGoogleLevel = async () => {
    if (!tempUser) return;
    setLoading(true);
    try {
      const res = await fetch(API_ENDPOINTS.REGISTER_GOOGLE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...tempUser,
          level,
        }),
      });
      const data = await res.json();
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
        setShowLevelPopup(false);
        router.push("/");
      } else {
        toast.error("Đăng ký thất bại");
      }
    } catch (err) {
      console.error(err);
      toast.error("Đăng ký thất bại");
    } finally {
      setLoading(false);
    }
  };

  const handleLegacyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    
    setLoading(true);
    try {
      const res = await fetch(API_ENDPOINTS.LOGIN, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, level }),
      });
      const data = await res.json();
      
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
        router.push("/");
      } else {
        toast.error("Đăng nhập thất bại");
      }
    } catch (err) {
      console.error(err);
      toast.error("Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-8 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl -z-10" />
      
      {/* Level Selection Modal */}
      {showLevelPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className="bg-slate-900 border border-slate-700 p-8 rounded-3xl w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-200">
            <h3 className="text-2xl font-bold text-white mb-2 text-center">Hoàn tất hồ sơ</h3>
            <p className="text-slate-400 text-sm text-center mb-6">
              Xin chào {tempUser?.name}, vui lòng chọn trình độ của bạn để tiếp tục.
            </p>
            
            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-300 mb-2">Trình độ</label>
              <select 
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-600 text-white focus:outline-none focus:border-primary transition-colors appearance-none"
              >
                {LEVELS.map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            
            <button 
              onClick={submitGoogleLevel}
              disabled={loading}
              className="w-full flex justify-center items-center px-6 py-3 bg-gradient-to-r from-primary to-accent text-white font-bold rounded-xl hover:scale-105 transition-transform disabled:opacity-50"
            >
              {loading ? "Đang xử lý..." : "Hoàn tất đăng ký"}
            </button>
          </div>
        </div>
      )}

      <div className="glass-panel p-8 rounded-3xl w-full max-w-md animate-in fade-in slide-in-from-bottom-8 relative z-10">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center">
            <User className="text-primary w-8 h-8" />
          </div>
        </div>
        
        <h2 className="text-3xl font-extrabold text-center text-white mb-2">Đăng Nhập</h2>
        <p className="text-slate-400 text-center mb-8">Bắt đầu bằng tài khoản Google của bạn</p>
        
        <button 
          type="button"
          onClick={() => signIn('google')}
          disabled={loading || status === "loading"}
          className="w-full mb-6 flex justify-center items-center px-6 py-3 bg-white text-black font-bold rounded-xl hover:bg-slate-100 transition-colors disabled:opacity-50"
        >
          <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
            <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            <path fill="none" d="M1 1h22v22H1z" />
          </svg>
          Đăng nhập bằng Google
        </button>

        <div className="relative flex py-2 items-center mb-6">
          <div className="flex-grow border-t border-slate-700"></div>
          <span className="flex-shrink-0 mx-4 text-slate-500 text-xs uppercase">Hoặc dùng tên tạm thời</span>
          <div className="flex-grow border-t border-slate-700"></div>
        </div>

        <form onSubmit={handleLegacyLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Tên hiển thị</label>
            <input 
              type="text" 
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-primary transition-colors"
              placeholder="Nhập tên của bạn..."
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
            className="w-full flex justify-center items-center px-6 py-3 bg-slate-800 text-white font-bold rounded-xl border border-slate-700 hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            {loading ? "Đang xử lý..." : "Vào xem thử"}
          </button>
        </form>
      </div>
    </div>
  );
}

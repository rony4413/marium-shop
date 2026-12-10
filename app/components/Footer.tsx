'use client';

export default function Footer() {
  return (
    <footer className="relative z-10 py-2 flex items-center w-full bg-black/40 backdrop-blur-md border-t border-white/10 overflow-hidden mt-auto">
      {/* বাম দিকের লাইন */}
      <div className="flex-1 h-[1px] bg-gradient-to-r from-transparent to-gray-400 opacity-50 ml-4"></div>

      <p className="footer-rgb-text text-center px-4 text-xl font-extrabold whitespace-nowrap">
        Marium Computer hamar dokan 🥺
      </p>

      {/* ডান দিকের লাইন */}
      <div className="flex-1 h-[1px] bg-gradient-to-l from-transparent to-gray-400 opacity-50 mr-4"></div>

      <style jsx global>{`
        @keyframes footer-rgb {
          0% { color: #ef4444; }
          20% { color: #eab308; }
          40% { color: #22c55e; }
          60% { color: #06b6d4; }
          80% { color: #3b82f6; }
          100% { color: #d946ef; }
        }
        .footer-rgb-text {
          animation: footer-rgb 7s linear infinite !important;
        }
      `}</style>
    </footer>
  );
}
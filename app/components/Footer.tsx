'use client';

export default function Footer() {
  return (
    <footer className="relative z-10 w-full py-3 flex items-center justify-between bg-black/50 backdrop-blur-md border-t border-white/10 mt-auto">
      {/* বাম দিকের লাইন */}
      <div className="flex-1 border-t-2 border-dashed border-gray-400 opacity-60 ml-4"></div>
      
      {/* মাঝখানের লেখা */}
      <p className="footer-rgb-text text-center px-6 text-xl font-extrabold whitespace-nowrap text-white">
        Marium Computer hamar dokan 🥺
      </p>
      
      {/* ডান দিকের লাইন */}
      <div className="flex-1 border-t-2 border-dashed border-gray-400 opacity-60 mr-4"></div>
      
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
'use client';

export default function Footer() {
  return (
    <footer className="relative z-10 w-full bg-black/60 backdrop-blur-md border-t border-white/10 mt-auto py-2 overflow-hidden flex items-center">
      <div className="w-full overflow-hidden whitespace-nowrap">
        {/* এখানে শুধু একটাই লাইন রাখা হয়েছে, যা ডান থেকে বামে যাবে */}
        <p className="footer-text-animated inline-block font-extrabold text-xl">
          Marium Computer hamar dokan 🥺
        </p>
      </div>

      <style jsx global>{`
        /* ডান থেকে বামে যাওয়ার অ্যানিমেশন (100% থেকে -100%) */
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
        
        /* রঙ পরিবর্তনের অ্যানিমেশন */
        @keyframes rgb-color {
          0% { color: #ef4444; }
          20% { color: #eab308; }
          40% { color: #22c55e; }
          60% { color: #06b6d4; }
          80% { color: #3b82f6; }
          100% { color: #d946ef; }
        }

        .footer-text-animated {
          /* 12 সেকেন্ডে একবার পুরো স্ক্রিন পার হবে এবং 7 সেকেন্ডে রঙ বদলাবে */
          animation: 
            marquee 12s linear infinite, 
            rgb-color 7s linear infinite;
          padding-left: 100%; /* লেখাটা একদম ডান কোণা থেকে শুরু হবে */
        }
      `}</style>
    </footer>
  );
}
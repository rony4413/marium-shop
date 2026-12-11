'use client';

export default function Footer() {
  return (
    <footer className="relative z-10 w-full bg-black/60 backdrop-blur-md border-t border-white/10 mt-auto py-2 overflow-hidden flex items-center">
      <div className="w-full overflow-hidden whitespace-nowrap">
        <p className="footer-text-animated inline-block font-extrabold text-xl px-4">
          Marium Computer hamar dokan 🥺 | Marium Computer hamar dokan 🥺 | Marium Computer hamar dokan 🥺
        </p>
      </div>

      <style jsx global>{`
        /* লেখা ডান থেকে বামে যাওয়ার অ্যানিমেশন */
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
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
          /* প্রথমে ১৫ সেকেন্ডে একবার ঘুরবে, আর ৭ সেকেন্ডে একবার রঙ বদলাবে */
          animation: 
            marquee 15s linear infinite, 
            rgb-color 7s linear infinite;
        }
      `}</style>
    </footer>
  );
}
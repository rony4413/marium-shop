'use client';

export default function Footer() {
  return (
    <footer className="relative z-10 w-full bg-black/60 backdrop-blur-md border-t border-white/10 mt-auto py-2 overflow-hidden flex items-center">
      <div className="w-full overflow-hidden whitespace-nowrap flex">
        {/* লেখাটা একাধিকবার বসানো হলো যাতে কোনো ফাঁকা জায়গা না থাকে */}
        <div className="footer-track flex">
          <span className="footer-text-animated inline-block font-extrabold text-xl px-8">
            Marium Computer hamar dokan 🥺
          </span>
          <span className="footer-text-animated inline-block font-extrabold text-xl px-8">
            Marium Computer hamar dokan 🥺
          </span>
          <span className="footer-text-animated inline-block font-extrabold text-xl px-8">
            Marium Computer hamar dokan 🥺
          </span>
          <span className="footer-text-animated inline-block font-extrabold text-xl px-8">
            Marium Computer hamar dokan 🥺
          </span>
        </div>
      </div>

      <style jsx global>{`
        /* গড়িয়ে যাওয়ার অ্যানিমেশন (0 থেকে -50%) */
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

        /* ৩০ সেকেন্ডে একবার পুরো স্ক্রিন পার হবে (খুবই স্লো) */
        .footer-track {
          animation: marquee 30s linear infinite;
        }

        /* ৭ সেকেন্ডে একবার রঙ বদলাবে */
        .footer-text-animated {
          animation: rgb-color 7s linear infinite;
        }
      `}</style>
    </footer>
  );
}
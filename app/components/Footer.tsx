'use client';

export default function Footer() {
  return (
    <footer className="mt-auto py-4 flex items-center justify-between w-full px-4 mt-8 bg-black/40 backdrop-blur-md border-t border-white/10 rounded-lg relative z-10">
      <div className="flex-grow border-t border-dashed border-gray-500 opacity-50"></div>
      <p className="footer-text-animated text-center px-4 text-xl font-extrabold whitespace-nowrap">
        Marium Computer hamar dokan 🥺
      </p>
      <div className="flex-grow border-t border-dashed border-gray-500 opacity-50"></div>
      
      {/* ফুটারের নিজস্ব স্টাইল - যা সব পেজে কাজ করবে */}
      <style jsx global>{`
        @keyframes footer-rgb {
          0% { color: #ef4444; }
          20% { color: #eab308; }
          40% { color: #22c55e; }
          60% { color: #06b6d4; }
          80% { color: #3b82f6; }
          100% { color: #d946ef; }
        }

        .footer-text-animated {
          animation: footer-rgb 7s linear infinite !important; /* স্পিড ৭ সেকেন্ড */
          font-size: 1.3rem !important; /* ফন্ট সাইজ বড় */
        }
      `}</style>
    </footer>
  );
}
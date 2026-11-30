'use client';

import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex-grow flex items-center justify-center p-6 text-center">
      <div className="bg-white/90 backdrop-blur-md max-w-md w-full p-8 rounded-3xl shadow-xl border border-slate-200 animate-fadeIn">
        <div className="w-16 h-16 bg-sky-100 text-sky-600 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 shadow-sm">
          <i className="fa-solid fa-compass"></i>
        </div>
        <h2 className="text-2xl font-black text-slate-800 font-heading mb-2">
          ไม่พบหน้าที่คุณต้องการ
        </h2>
        <p className="text-sm text-slate-500 mb-6 leading-relaxed">
          หน้าเว็บที่คุณกำลังเรียกดูอาจไม่มีอยู่ในระบบ หรือถูกเปลี่ยนที่อยู่<br />
          กรุณาเลือกเมนูด้านล่างเพื่อเข้าสู่หน้าที่ต้องการ
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-md transition-all hover:scale-105"
          >
            <i className="fa-solid fa-house"></i>
            <span>หน้าหลัก</span>
          </Link>
          <Link
            href="/lecturers"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition-all"
          >
            <i className="fa-solid fa-graduation-cap text-sky-600"></i>
            <span>คณาอาจารย์</span>
          </Link>
          <Link
            href="/staff"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition-all"
          >
            <i className="fa-solid fa-users text-sky-600"></i>
            <span>สายสนับสนุน</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

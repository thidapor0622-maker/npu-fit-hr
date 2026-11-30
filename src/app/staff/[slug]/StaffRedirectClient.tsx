'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function StaffRedirectClient() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/staff');
    }, 100);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div className="flex-grow flex items-center justify-center p-8 text-center">
      <div className="flex flex-col items-center gap-3 text-slate-500">
        <i className="fa-solid fa-spinner fa-spin text-3xl text-sky-600"></i>
        <p className="text-sm font-medium">กำลังนำท่านไปยังหน้าฝ่ายงานบุคลากร...</p>
        <Link href="/staff" className="text-xs text-sky-600 underline hover:text-sky-800">
          คลิกที่นี่ หากระบบไม่เปลี่ยนหน้าอัตโนมัติ
        </Link>
      </div>
    </div>
  );
}

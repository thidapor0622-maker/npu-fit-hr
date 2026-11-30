'use client';

import { useEffect } from 'react';
import { getAssetPath } from '@/lib/assetHelper';

export default function LecturersRedirectClient() {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.location.replace(getAssetPath('/lecturers/'));
    }
  }, []);

  return (
    <div className="flex-grow flex items-center justify-center p-8 text-center">
      <div className="flex flex-col items-center gap-3 text-slate-500">
        <i className="fa-solid fa-spinner fa-spin text-3xl text-sky-600"></i>
        <p className="text-sm font-medium">กำลังนำท่านไปยังหน้าทำเนียบคณาอาจารย์...</p>
      </div>
    </div>
  );
}

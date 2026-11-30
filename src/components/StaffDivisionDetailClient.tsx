'use client';

// Version 1.0.1 - Staff Division Detail with full Admin Edit capabilities
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { StaffDivision, STAFF_DIVISIONS_DATA } from '@/data/staff-divisions';
import { Personnel } from '@/data/departments';
import { usePersonnelData } from '@/hooks/usePersonnelData';
import { isSamePersonnel, getResearchInterests } from '@/lib/personnelHelper';
import PersonnelCard from '@/components/PersonnelCard';
import CalendarModal from '@/components/CalendarModal';
import ProfileModal from '@/components/ProfileModal';

interface StaffDivisionDetailClientProps {
  division: StaffDivision;
}

function getLoggedInUserInfo(): { email: string; user: string; name: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('hr_user_session');
    if (raw) {
      if (raw.startsWith('{')) {
        const parsed = JSON.parse(raw);
        return {
          email: String(parsed.email || '').toLowerCase().trim(),
          user: String(parsed.user || parsed.username || parsed.id || '').toLowerCase().trim(),
          name: String(parsed.name || parsed.nameTh || '').trim(),
        };
      } else {
        const str = raw.toLowerCase().trim();
        return {
          email: str.includes('@') ? str : `${str}@npu.ac.th`,
          user: str.includes('@') ? str.split('@')[0] : str,
          name: str,
        };
      }
    }
  } catch {}
  return null;
}

function checkIsAdmin(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (localStorage.getItem('hr_admin_session') === 'true') return true;
    const userStr = localStorage.getItem('hr_user_session');
    if (userStr && userStr.includes('admin')) return true;
  } catch {}
  return false;
}

export default function StaffDivisionDetailClient({
  division: initialDivision,
}: StaffDivisionDetailClientProps) {
  const { staffDivisions: liveDivisions, isLiveSheet } = usePersonnelData();
  const [searchTerm, setSearchTerm] = useState('');
  const [calendarModalName, setCalendarModalName] = useState<string | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<Personnel | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Auth State (instant synchronous detection)
  const [isAdmin, setIsAdmin] = useState<boolean>(() => checkIsAdmin());
  const [userEmail, setUserEmail] = useState('');
  const [currentUser, setCurrentUser] = useState<{ email?: string; user?: string; name?: string } | null>(() => {
    return getLoggedInUserInfo();
  });

  // Edit / Add Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Personnel | null>(null);
  const [formData, setFormData] = useState({
    nameTh: '',
    nameEn: '',
    position: 'เจ้าหน้าที่บริหารงานทั่วไป',
    isHead: false,
    divisionTitle: initialDivision.title || '',
    email: '',
    phone: '',
    location: '',
    imageUrl: '',
    calendarUrl: '',
    researchInterests: '',
    education: '',
    skills: '',
  });
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState({ text: '', ok: true });
  const [previewZoomUrl, setPreviewZoomUrl] = useState<string | null>(null);

  const getResolvedImageUrl = (url: string) => {
    if (!url) return '/img/avatar-placeholder.svg';
    const cleanUrl = url.trim();
    if (cleanUrl.includes('drive.google.com')) {
      const match = cleanUrl.match(/\/d\/([a-zA-Z0-9_-]+)/) || cleanUrl.match(/id=([a-zA-Z0-9_-]+)/);
      return match && match[1] ? `https://lh3.googleusercontent.com/d/${match[1]}` : cleanUrl;
    }
    return cleanUrl;
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const admin = localStorage.getItem('hr_admin_session') === 'true';
      if (admin) setIsAdmin(true);

      const userStr = localStorage.getItem('hr_user_session');
      if (userStr) {
        try {
          if (userStr.startsWith('{')) {
            const u = JSON.parse(userStr);
            setCurrentUser(u);
            setUserEmail((u.email || '').toLowerCase().trim());
          } else {
            const clean = userStr.replace(/^"|"$/g, '').trim();
            const u = { user: clean, email: clean.includes('@') ? clean : `${clean}@npu.ac.th`, name: clean };
            setCurrentUser(u);
            setUserEmail((u.email || '').toLowerCase().trim());
          }
        } catch {
          const clean = userStr.replace(/^"|"$/g, '').trim();
          const u = { user: clean, email: clean.includes('@') ? clean : `${clean}@npu.ac.th`, name: clean };
          setCurrentUser(u);
          setUserEmail((u.email || '').toLowerCase().trim());
        }
      }

      // Check /api/auth as well to ensure admin status is always recognized
      fetch('/api/auth')
        .then((r) => r.json())
        .then((d) => {
          if (d?.authenticated) {
            if (d.role === 'admin') {
              setIsAdmin(true);
              localStorage.setItem('hr_admin_session', 'true');
            }
            if (d.email || d.user || d.name) {
              setCurrentUser(d);
              setUserEmail((d.email || '').toLowerCase().trim());
            }
          }
        })
        .catch(() => {});
      // Listen for open edit/delete from ProfileModal or external triggers
      const handleCustomEdit = (e: any) => {
        if (e.detail) openEditStaff(e.detail);
      };
      const handleCustomDelete = (e: any) => {
        if (e.detail) handleDeleteStaff(e.detail);
      };
      window.addEventListener('hr:open-edit-staff', handleCustomEdit);
      window.addEventListener('hr:open-delete-staff', handleCustomDelete);

      return () => {
        window.removeEventListener('hr:open-edit-staff', handleCustomEdit);
        window.removeEventListener('hr:open-delete-staff', handleCustomDelete);
      };
    }
  }, []);

  // Smooth scroll to logged in user's card so they immediately see their card highlighted
  useEffect(() => {
    if (currentUser) {
      const timer = setTimeout(() => {
        const el = document.getElementById('current-user-card');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [currentUser]);

  // Automatically purge any corrupted Boonlert record or corrupted images from localStorage for staff
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('hr_personnel_overrides');
        if (raw) {
          const parsed = JSON.parse(raw);
          let changed = false;
          Object.keys(parsed).forEach((k) => {
            const v = parsed[k];
            const name = String(v?.nameTh || v?.name || '');
            const email = String(v?.email || '').toLowerCase();
            const img = String(v?.imageUrl || v?.img || '');
            const dept = String(v?.departmentSlug || v?.divisionSlug || v?.department || '').toLowerCase();
            
            // Delete Boonlert from staff
            if ((name.includes('บุญเลิศ') || email.includes('boonlert')) && (dept.includes('admin') || dept.includes('บริหาร') || dept.includes('dept-'))) {
              delete parsed[k];
              changed = true;
            }
            // Fix Weeratham having wrong image or name
            if (k.includes('weeratham') || k.includes('วีรธรรม') || name.includes('วีรธรรม')) {
              if (name.includes('บุญเลิศ') || email.includes('boonlert') || img.includes('คณบดี')) {
                delete parsed[k];
                changed = true;
              }
            }
          });
          if (changed) {
            localStorage.setItem('hr_personnel_overrides', JSON.stringify(parsed));
            window.dispatchEvent(new Event('hr_personnel_updated'));
          }
        }
      } catch {}
      // Listen for open edit/delete from ProfileModal or external triggers
      const handleCustomEdit = (e: any) => {
        if (e.detail) openEditStaff(e.detail);
      };
      const handleCustomDelete = (e: any) => {
        if (e.detail) handleDeleteStaff(e.detail);
      };
      window.addEventListener('hr:open-edit-staff', handleCustomEdit);
      window.addEventListener('hr:open-delete-staff', handleCustomDelete);

      return () => {
        window.removeEventListener('hr:open-edit-staff', handleCustomEdit);
        window.removeEventListener('hr:open-delete-staff', handleCustomDelete);
      };
    }
  }, []);

  const division =
    liveDivisions.find((d) => d.slug === initialDivision.slug) || initialDivision;

  // Guard staff divisions to guarantee Head is NEVER Dr. Boonlert and Head of dept-admin is Asst. Prof. Weeratham
  let currentHead = division.head;
  if (division.slug === 'dept-admin') {
    if (!currentHead || currentHead.name.includes('บุญเลิศ') || currentHead.email?.toLowerCase().includes('boonlert') || currentHead.img?.includes('คณบดี')) {
      currentHead = {
        name: 'ผศ.วีรธรรม ไชยยงค์',
        nameEn: 'Asst. Prof. Weeratham Chaiyong',
        position: 'รองคณบดีฝ่ายบริหาร',
        img: '/img/รอง1.png',
        email: 'weeratham@npu.ac.th',
        phone: '042-XXX-XXXX ต่อ 101',
        location: 'สำนักงานคณบดี',
        calendarName: 'ผศ.วีรธรรม ไชยยงค์',
        isHead: true,
      } as any;
    } else if (currentHead.name.includes('วีรธรรม') && (currentHead.img?.includes('คณบดี') || !currentHead.img)) {
      currentHead = {
        ...currentHead,
        img: '/img/รอง1.png',
        position: 'รองคณบดีฝ่ายบริหาร',
        email: 'weeratham@npu.ac.th',
      };
    }
  } else if (!currentHead || currentHead.name.includes('บุญเลิศ') || currentHead.email?.toLowerCase().includes('boonlert')) {
    const defaultDiv = STAFF_DIVISIONS_DATA.find((d) => d.slug === division.slug);
    if (defaultDiv && defaultDiv.head) {
      currentHead = { ...defaultDiv.head };
    }
  }

  const isCurrentUserPerson = (p: Personnel | null): boolean => {
    if (!p) return false;
    let info = currentUser || getLoggedInUserInfo();
    if (!info && typeof window !== 'undefined') {
      const raw = localStorage.getItem('hr_user_session');
      if (raw) {
        const clean = raw.replace(/^"|"$/g, '').trim();
        info = { user: clean, email: clean.includes('@') ? clean : `${clean}@npu.ac.th`, name: clean };
      }
    }
    if (!info) return false;

    const curEmail = (info.email || '').toLowerCase().trim();
    const curUser = (info.user || '').toLowerCase().trim();
    const curName = (info.name || '').toLowerCase().trim();

    const pEmail = String(p.email || '').toLowerCase().trim();
    const pName = String(p.name || '').trim();
    const pCalName = String(p.calendarName || p.nameEn || '').trim();
    const pFull = `${pEmail} ${pName} ${pCalName}`.toLowerCase();

    // 1. Direct email matching
    if (curEmail && pEmail && (curEmail === pEmail || curEmail.split('@')[0] === pEmail.split('@')[0])) return true;

    // 2. Username matching (e.g. 'suwat', 'sunanta')
    if (curUser && curUser.length >= 3) {
      if (pEmail && (pEmail === `${curUser}@npu.ac.th` || pEmail.startsWith(`${curUser}@`))) return true;
      if (pFull.includes(curUser)) return true;
    }

    // 3. Name matching
    if (curName) {
      const cleanCur = curName.replace(/^(ผศ\.|รศ\.|ศ\.|ดร\.|นาย|นาง|นางสาว|อาจารย์)\s*/g, '').trim().toLowerCase();
      const cleanP = pName.replace(/^(ผศ\.|รศ\.|ศ\.|ดร\.|นาย|นาง|นางสาว|อาจารย์)\s*/g, '').trim().toLowerCase();
      if (cleanCur && cleanP && (cleanP.includes(cleanCur) || cleanCur.includes(cleanP))) return true;
      if (isSamePersonnel(p, { name: curName, email: curEmail })) return true;
    }

    return false;
  };

  const term = searchTerm.trim().toLowerCase();

  const isPersonMatch = (p: Personnel | null) => {
    if (!p) return false;
    if (!term) return true;
    return (
      p.name.toLowerCase().includes(term) ||
      p.position.toLowerCase().includes(term) ||
      p.email.toLowerCase().includes(term) ||
      p.phone.toLowerCase().includes(term) ||
      p.location.toLowerCase().includes(term)
    );
  };

  const isHeadVisible = currentHead ? isPersonMatch(currentHead) : false;

  // Filter out head from members (using both reference and identity) to ensure head NEVER appears in members
  // Also guarantee Dr. Boonlert NEVER appears in staff divisions
  const safeMembers = (division.members || []).filter((p) => {
    if (p.name.includes('บุญเลิศ') || p.email?.toLowerCase().includes('boonlert')) return false;
    if (division.slug === 'dept-admin') {
      if (p.name.includes('วีรธรรม') || p.email?.toLowerCase().includes('weeratham')) return false;
    }
    if (!currentHead) return true;
    if (p === currentHead) return false;
    if (isSamePersonnel(p, currentHead)) return false;
    return true;
  });

  const matchedMembers = safeMembers.filter(isPersonMatch);

  // Deduplicate matched members by identity to ensure 100% unique cards
  const uniqueMatchedMembers = matchedMembers.filter((person, index, arr) => {
    return arr.findIndex((item) => isSamePersonnel(item, person)) === index;
  });

  const isMembersVisible = uniqueMatchedMembers.length > 0;
  const hasResults = isHeadVisible || isMembersVisible;

  // ─── Modal Openers ───
  const openAddStaff = () => {
    setEditingPerson(null);
    let defaultPos = 'เจ้าหน้าที่บริหารงานทั่วไป';
    if (division.slug === 'dept-academic') defaultPos = 'เจ้าหน้าที่ฝ่ายวิชาการ';
    else if (division.slug === 'dept-finance') defaultPos = 'เจ้าหน้าที่ฝ่ายวิจัยและประกันคุณภาพฯ';
    else if (division.slug === 'dept-facility') defaultPos = 'เจ้าหน้าที่งานบริการและอาคารสถานที่';

    setFormData({
      nameTh: '',
      nameEn: '',
      position: defaultPos,
      isHead: false,
      divisionTitle: division.title || '',
      email: '',
      phone: '042-503-777',
      location: division.title,
      imageUrl: '/img/avatar-placeholder.svg',
      calendarUrl: '',
      researchInterests: '',
      education: '',
      skills: '',
    });
    setSaveMsg({ text: '', ok: true });
    setShowEditModal(true);
  };

  const openEditStaff = (p: Personnel) => {
    setEditingPerson(p);
    const isHead = (division.head && isSamePersonnel(division.head, p)) || (p as any).isHead === true;
    const currentDivTitle = (p as any).division || (p as any).department || division.title || '';
    setFormData({
      nameTh: p.name || '',
      nameEn: (p as any).nameEn || p.calendarName || '',
      position: p.position || 'เจ้าหน้าที่บริหารงานทั่วไป',
      isHead: Boolean(isHead),
      divisionTitle: currentDivTitle,
      email: p.email || '',
      phone: p.phone || '',
      location: p.location || currentDivTitle || division.title,
      imageUrl: p.img || '',
      calendarUrl: (p as any).calendarUrl || '',
      researchInterests: (p as any).researchInterests || getResearchInterests(p, division.slug) || '',
      education: Array.isArray(p.education) ? p.education.join('\n') : (p.education || ''),
      skills: Array.isArray(p.skills) ? p.skills.join('\n') : (p.skills || ''),
    });
    setSaveMsg({ text: '', ok: true });
    setShowEditModal(true);
  };

  // ─── Save to Local Overrides & Google Sheets ───
  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg({ text: '', ok: true });

    const emailTrimmed = formData.email.toLowerCase().trim();
    const nameTrimmed = formData.nameTh.trim();
    const key = emailTrimmed || (editingPerson ? ((editingPerson as any).id || (editingPerson.email ? editingPerson.email.toLowerCase().trim() : editingPerson.name.trim())) : (nameTrimmed || `staff-${Date.now()}`));
    const selectedDivisionTitle = formData.divisionTitle?.trim() || division.title;

    const payload = {
      id: key,
      divisionSlug: division.slug,
      departmentSlug: division.slug,
      department: selectedDivisionTitle,
      division: selectedDivisionTitle,
      nameTh: nameTrimmed,
      name: nameTrimmed,
      nameEn: formData.nameEn.trim(),
      calendarName: formData.nameEn.trim() || nameTrimmed,
      position: formData.position.trim(),
      isHead: formData.isHead,
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      location: formData.location.trim() || selectedDivisionTitle,
      imageUrl: formData.imageUrl.trim() || '/img/avatar-placeholder.svg',
      img: formData.imageUrl.trim() || '/img/avatar-placeholder.svg',
      calendarUrl: formData.calendarUrl.trim(),
      researchInterests: formData.researchInterests.trim(),
      education: formData.education.split('\n').map((s) => s.trim()).filter(Boolean),
      skills: formData.skills.split('\n').map((s) => s.trim()).filter(Boolean),
      updatedAt: new Date().toISOString(),
    };

    // 1. Update localStorage overrides cleanly
    if (typeof window !== 'undefined') {
      let overrides: Record<string, any> = {};
      try { overrides = JSON.parse(localStorage.getItem('hr_personnel_overrides') || '{}'); } catch {}

      // If editing an existing person, remove old alias keys
      if (editingPerson) {
        Object.keys(overrides).forEach((k) => {
          const item = overrides[k];
          if (isSamePersonnel(editingPerson, item) || isSamePersonnel(editingPerson, { name: k, email: k })) {
            delete overrides[k];
          }
        });
      }

      // Also remove any existing key that matches the new email or new name
      Object.keys(overrides).forEach((k) => {
        const item = overrides[k];
        if (isSamePersonnel(payload, item) || isSamePersonnel(payload, { name: k, email: k })) {
          delete overrides[k];
        }
      });

      overrides[key] = payload;
      localStorage.setItem('hr_personnel_overrides', JSON.stringify(overrides));
      window.dispatchEvent(new Event('hr_personnel_updated'));
    }

    // 2. Sync to Google Apps Script Web App
    const defaultApiUrl = 'https://script.google.com/macros/s/AKfycbwlkKm94MbwsFcL0s-KTqnEV3hIyEbo-1GSXd7tIQKM-uAW1lpKbfs4sSXimK-ZQaOCrQ/exec';
    const scriptUrl = (typeof window !== 'undefined' && localStorage.getItem('hr_sheet_api_url')) || process.env.NEXT_PUBLIC_SHEET_API_URL || defaultApiUrl;

    if (scriptUrl) {
      try {
        await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: editingPerson ? 'updateProfile' : 'savePersonnel',
            sheet: 'Staff',
            originalEmail: editingPerson?.email || '',
            originalName: editingPerson?.name || '',
            email: formData.email.trim(),
            name: formData.nameTh.trim(),
            nameTh: formData.nameTh.trim(),
            nameEn: formData.nameEn.trim(),
            divisionSlug: division.slug,
            departmentSlug: division.slug,
            department: selectedDivisionTitle,
            division: selectedDivisionTitle,
            isHead: payload.isHead,
            data: payload,
          }),
        });
      } catch {}
    }

    setSaving(false);
    setSaveMsg({ text: 'บันทึกข้อมูลสำเร็จ! ข้อมูลบุคลากรได้รับการอัปเดตเรียบร้อยแล้ว', ok: true });
    setSelectedProfile(payload as any);

    setTimeout(() => {
      setShowEditModal(false);
      setSaveMsg({ text: '', ok: true });
    }, 1200);
  };

  // ─── Delete Staff ───
  const handleDeleteStaff = async (personToDelete?: Personnel) => {
    const target = personToDelete || editingPerson;
    if (!target) return;
    const displayName = target.name || (target as any).nameTh || 'บุคลากรท่านนี้';
    if (!confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลของ "${displayName}" ออกจากหน้ารายชื่อฝ่ายงาน?`)) {
      return;
    }

    setSaving(true);
    const delEmail = (target.email || '').toLowerCase().trim();
    const delName = (target.name || '').trim();
    const delId = ((target as any).id || '').trim();

    if (typeof window !== 'undefined') {
      let overrides: Record<string, any> = {};
      try { overrides = JSON.parse(localStorage.getItem('hr_personnel_overrides') || '{}'); } catch {}

      Object.keys(overrides).forEach((k) => {
        const item = overrides[k];
        if (isSamePersonnel(target, item) || isSamePersonnel(target, { name: k, email: k })) {
          delete overrides[k];
        }
      });

      const mainKey = delEmail || delId || delName || `del-${Date.now()}`;
      overrides[mainKey] = { deleted: true, email: delEmail, nameTh: delName };
      if (delEmail) overrides[delEmail] = { deleted: true };
      if (delName) overrides[delName] = { deleted: true };

      localStorage.setItem('hr_personnel_overrides', JSON.stringify(overrides));
      window.dispatchEvent(new Event('hr_personnel_updated'));
    }

    const defaultApiUrl = 'https://script.google.com/macros/s/AKfycbwlkKm94MbwsFcL0s-KTqnEV3hIyEbo-1GSXd7tIQKM-uAW1lpKbfs4sSXimK-ZQaOCrQ/exec';
    const scriptUrl = (typeof window !== 'undefined' && localStorage.getItem('hr_sheet_api_url')) || process.env.NEXT_PUBLIC_SHEET_API_URL || defaultApiUrl;
    if (scriptUrl) {
      try {
        await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'deletePersonnel',
            sheet: 'Staff',
            email: delEmail,
            name: delName,
            originalEmail: delEmail,
            originalName: delName,
            divisionSlug: division.slug,
            departmentSlug: division.slug,
          }),
        });
      } catch {}
    }

    setSaving(false);
    setSelectedProfile(null);
    setShowEditModal(false);
  };

  const handleClearDuplicates = () => {
    if (typeof window !== 'undefined') {
      if (confirm('ต้องการล้างข้อมูลแคชที่ซ้ำในระบบ และรีเฟรชดึงข้อมูลล่าสุดจาก Google Sheet ใช่หรือไม่?')) {
        localStorage.removeItem('hr_personnel_overrides');
        window.dispatchEvent(new Event('hr_personnel_updated'));
        window.location.reload();
      }
    }
  };

  return (
    <div className="w-full flex-grow flex flex-col">
      {/* Sub-header navigation with Admin Controls */}
      <div className="bg-slate-900 border-b border-slate-800 text-white py-2.5 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <Link
            href="/staff"
            className="inline-flex items-center gap-2 text-xs font-semibold text-sky-400 hover:text-white transition-colors"
          >
            <i className="fa-solid fa-arrow-left"></i>
            <span>กลับหน้าฝ่ายงานบุคลากร</span>
          </Link>

          <div className="flex items-center gap-2.5">
            {/* Admin Controls */}
            <button
              onClick={handleClearDuplicates}
              className="bg-amber-600/30 hover:bg-amber-600 text-amber-200 hover:text-white border border-amber-400/30 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-sm cursor-pointer"
              title="ล้างข้อมูลที่ซ้ำและดึงข้อมูลล่าสุดจาก Google Sheets"
            >
              <i className="fa-solid fa-arrows-rotate text-xs"></i>
              <span>ล้างรายชื่อซ้ำ/รีเฟรช</span>
            </button>
            <button
              onClick={openAddStaff}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition shadow-sm cursor-pointer"
              title="เพิ่มบุคลากรประจำฝ่ายงานนี้"
            >
              <i className="fa-solid fa-user-plus text-xs"></i>
              <span>เพิ่มบุคลากรในฝ่ายนี้</span>
            </button>

            {/* Division switcher dropdown */}
            <div className="relative">
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="bg-white/10 hover:bg-white/20 border border-white/20 text-white px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition shadow-sm"
              >
                <i className="fa-solid fa-briefcase text-sky-400"></i>
                <span className="hidden sm:inline">เปลี่ยนฝ่ายงาน</span>
                <i
                  className={`fa-solid fa-chevron-down text-[10px] transition-transform ${
                    dropdownOpen ? 'rotate-180' : ''
                  }`}
                ></i>
              </button>

              {dropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-50 text-slate-700 text-xs"
                  onClick={() => setDropdownOpen(false)}
                >
                  <div className="px-4 py-2 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    ฝ่ายงานทั้งหมด
                  </div>
                  {(liveDivisions.length > 0 ? liveDivisions : STAFF_DIVISIONS_DATA).map((d) => (
                    <Link
                      key={d.slug}
                      href={`/staff/${d.slug}`}
                      className={`flex items-center gap-2 px-4 py-2.5 hover:bg-sky-50 transition ${
                        d.slug === division.slug
                          ? 'bg-sky-50 text-sky-900 font-bold border-l-4 border-sky-600'
                          : 'text-slate-700'
                      }`}
                    >
                      <i className={`${d.icon} w-5 text-sky-600`}></i>
                      <span className="truncate">{d.title}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Hero / Banner Section */}
      <section className="bg-gradient-to-b from-slate-900 via-sky-950 to-slate-900 border-b border-sky-900/40 py-8 px-4 relative shadow-md">
        <div className="max-w-7xl mx-auto px-4 text-center space-y-3">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-sky-900/90 to-blue-900/90 border border-sky-400/30 text-sky-300 text-xs px-3.5 py-1 rounded-full font-bold uppercase tracking-wider shadow-md">
              <i className={division.icon}></i> {division.badge || division.title}
            </span>
          </div>

          {currentUser && (
            <div className="pt-1 flex items-center justify-center gap-2">
              <Link
                href="/profile/edit"
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-4 py-2 rounded-xl font-bold shadow-md transition hover:scale-105"
              >
                <i className="fa-solid fa-user-pen" />
                <span>แก้ไขข้อมูลโปรไฟล์ของฉัน ({currentUser.name || currentUser.user || currentUser.email})</span>
              </Link>
            </div>
          )}

          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white font-heading">
            ทำเนียบบุคลากร
          </h2>
          <h3 className="text-xl sm:text-2xl font-bold text-sky-200 font-heading">
            {division.title}
          </h3>
          <p className="text-sky-200/80 text-xs sm:text-sm max-w-lg mx-auto">
            {division.description}
          </p>

          {/* Search Box */}
          <div className="max-w-sm mx-auto relative pt-1">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหาชื่อ, ตำแหน่ง, อีเมล..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl text-slate-800 text-xs sm:text-sm shadow-md bg-white border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 translate-y-[-30%] text-slate-400 text-sm"></i>
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 translate-y-[-30%] text-slate-400 hover:text-slate-600"
              >
                <i className="fa-solid fa-circle-xmark text-sm"></i>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="w-full flex-grow py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-14">
        {!hasResults ? (
          <div className="text-center py-16 animate-fadeIn">
            <div className="bg-white/80 backdrop-blur-md max-w-md mx-auto p-8 rounded-3xl shadow-md border border-slate-200">
              <i className="fa-solid fa-triangle-exclamation text-amber-500 text-4xl mb-3"></i>
              <h3 className="text-base font-bold text-slate-800 font-heading">
                ไม่พบข้อมูลบุคลากรที่ค้นหา
              </h3>
              <p className="text-xs text-slate-500 mt-1">กรุณาตรวจสอบคำสะกดใหม่อีกครั้ง</p>
              <div className="flex justify-center gap-2 mt-4">
                <button
                  onClick={() => setSearchTerm('')}
                  className="px-4 py-2 bg-sky-50 text-sky-700 hover:bg-sky-100 rounded-xl text-xs font-semibold border border-sky-200 transition-colors"
                >
                  ล้างการค้นหา
                </button>
                {isAdmin && (
                  <button
                    onClick={openAddStaff}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    + เพิ่มบุคลากรใหม่
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Head of Division */}
            {isHeadVisible && currentHead && (
              <section className="flex flex-col items-center">
                <div className="mb-4 text-center">
                  <span className="inline-flex items-center gap-2 bg-sky-800 text-white font-bold text-xs sm:text-sm px-6 py-2 rounded-full shadow-md">
                    หัวหน้า{division.title}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center w-full">
                  <PersonnelCard
                    person={currentHead}
                    deptTitle={division.title}
                    deptSlug={division.slug}
                    index={0}
                    isCurrentUser={isCurrentUserPerson(currentHead)}
                    onOpenProfile={(p) => setSelectedProfile(p)}
                    onOpenCalendar={(name) => setCalendarModalName(name)}
                  />
                </div>
              </section>
            )}

            {currentHead &&
              uniqueMatchedMembers.length > 0 &&
              isHeadVisible &&
              isMembersVisible && <hr className="border-sky-200/60 max-w-5xl mx-auto" />}

            {/* Division Staff Members */}
            {isMembersVisible && (
              <section className="space-y-8">
                <div className="text-center">
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 inline-block relative font-heading after:content-[''] after:block after:w-16 after:h-1 after:bg-gradient-to-r after:from-sky-500 after:to-blue-600 after:mx-auto after:mt-2.5 after:rounded-full">
                    เจ้าหน้าที่และบุคลากร
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-stretch justify-items-center max-w-6xl mx-auto">
                  {uniqueMatchedMembers.map((person, idx) => (
                    <div key={person.email || person.name || idx} className="flex flex-col items-center w-full max-w-[280px]">
                      <PersonnelCard
                        person={person}
                        deptTitle={division.title}
                        deptSlug={division.slug}
                        index={idx + 1}
                        isCurrentUser={isCurrentUserPerson(person)}
                        onOpenProfile={(p) => setSelectedProfile(p)}
                        onOpenCalendar={(name) => setCalendarModalName(name)}
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Profile Modal */}
      <ProfileModal
        isOpen={!!selectedProfile}
        person={selectedProfile}
        deptTitle={division.title}
        deptSlug={division.slug}
        onClose={() => setSelectedProfile(null)}
        onOpenCalendar={(name) => setCalendarModalName(name)}
        onEdit={(p) => openEditStaff(p)}
        onDelete={(p) => handleDeleteStaff(p)}
      />

      {/* Calendar Modal */}
      <CalendarModal
        isOpen={!!calendarModalName}
        officerName={calendarModalName || ''}
        onClose={() => setCalendarModalName(null)}
      />

      {/* ─── In-Page Add / Edit Staff Modal ─── */}
      {showEditModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 text-white px-5 py-4 flex items-center justify-between sticky top-0 z-10 flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300">
                  <i className={`fa-solid ${editingPerson ? 'fa-pen-to-square text-sm' : 'fa-user-plus text-sm'}`} />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-white">
                    {editingPerson ? 'แก้ไขข้อมูลบุคลากร' : 'เพิ่มบุคลากรใหม่'}
                  </h3>
                  <p className="text-[11px] text-sky-300 line-clamp-1">{division.title}</p>
                </div>
              </div>
              <button
                onClick={() => setShowEditModal(false)}
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white transition"
                title="ปิดหน้าต่าง"
              >
                <i className="fa-solid fa-xmark text-sm" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveStaff} className="flex flex-col flex-grow overflow-hidden">
              <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-grow">
                {/* Section 1: Basic Information */}
                <div className="bg-slate-50/80 rounded-2xl p-3.5 border border-slate-200/80 space-y-3">
                  <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 pb-1.5">
                    <i className="fa-solid fa-id-card text-sky-600" /> ข้อมูลทั่วไป
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        ชื่อ-นามสกุล (ภาษาไทย) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.nameTh}
                        onChange={(e) => setFormData({ ...formData, nameTh: e.target.value })}
                        placeholder="นายสุวัฒน์ วงค์ตาผา"
                        className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        ชื่อ-นามสกุล (ภาษาอังกฤษ)
                      </label>
                      <input
                        type="text"
                        value={formData.nameEn}
                        onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                        placeholder="Suwat Wongtapha"
                        className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        ตำแหน่ง <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.position}
                        onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                        placeholder="เจ้าหน้าที่บริหารงานทั่วไป / บุคลากร / นักวิชาการคอมพิวเตอร์"
                        className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white"
                      />
                    </div>
                    {/* ตั้งเป็นหัวหน้าฝ่ายงาน + ช่องพิมพ์ชื่อฝ่าย (ปรับขนาดพอดี & เอาไอคอนมงกุฎออก) */}
                    <div className="md:col-span-2 bg-white rounded-xl p-2.5 sm:p-3 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-slate-800">ตั้งเป็นหัวหน้าฝ่ายงาน</span>
                          <p className="text-[11px] text-slate-500">เลือกหากบุคลากรท่านนี้ดำรงตำแหน่งหัวหน้า{formData.divisionTitle || division.title}</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer flex-shrink-0" title="เปิด/ปิดสถานะหัวหน้าฝ่ายงาน">
                          <input
                            type="checkbox"
                            checked={formData.isHead}
                            onChange={(e) => setFormData({ ...formData, isHead: e.target.checked })}
                            className="sr-only peer"
                          />
                          <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-sky-600"></div>
                        </label>
                      </div>

                      <div className="pt-2 border-t border-slate-100">
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          ชื่อฝ่ายงาน / ข้อความระบุฝ่าย
                        </label>
                        <input
                          type="text"
                          value={formData.divisionTitle}
                          onChange={(e) => setFormData({ ...formData, divisionTitle: e.target.value })}
                          placeholder={division.title}
                          className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-slate-50/50 text-slate-800"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 2: Contact Info */}
                <div className="bg-slate-50/80 rounded-2xl p-3.5 border border-slate-200/80 space-y-3">
                  <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 pb-1.5">
                    <i className="fa-solid fa-address-book text-emerald-600" /> ข้อมูลติดต่อ & สถานที่
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        อีเมล (@npu.ac.th) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="suwat@npu.ac.th"
                        className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">เบอร์โทรศัพท์ / ภายใน</label>
                      <input
                        type="text"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="042-503-777 หรือ ต่อ 101"
                        className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1">ห้องทำงาน / สถานที่ติดต่อ</label>
                      <input
                        type="text"
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        placeholder="สำนักงานคณบดี ชั้น 2 อาคารคณะเทคโนโลยีอุตสาหกรรม"
                        className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Media & URLs */}
                <div className="bg-slate-50/80 rounded-2xl p-3.5 border border-slate-200/80 space-y-3">
                  <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 pb-1.5">
                    <i className="fa-solid fa-image text-purple-600" /> รูปภาพ & ปฏิทิน
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        URL รูปภาพประจำตัว (ลิงก์ตรง / Google Drive / หรือ /img/...)
                      </label>
                      <div className="flex gap-3 items-center">
                        <input
                          type="text"
                          value={formData.imageUrl}
                          onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                          placeholder="https://drive.google.com/... หรือ /img/นายสุวัฒน์ วงค์ตาผา.jpg"
                          className="flex-grow border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white"
                        />
                        {formData.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewZoomUrl(getResolvedImageUrl(formData.imageUrl))}
                            title="คลิกเพื่อดูรูปภาพขนาดใหญ่"
                            className="relative group w-14 h-14 rounded-xl overflow-hidden border-2 border-slate-200 hover:border-sky-500 bg-slate-100 flex-shrink-0 cursor-pointer shadow-sm transition-all hover:scale-105"
                          >
                            <img
                              src={getResolvedImageUrl(formData.imageUrl)}
                              alt="preview"
                              className="w-full h-full object-cover"
                              onError={(e: any) => { (e.target as any).src = '/img/avatar-placeholder.svg'; }}
                            />
                            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs">
                              <i className="fa-solid fa-magnifying-glass-plus" />
                            </div>
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                        <span>* รองรับลิงก์แชร์จาก Google Drive หรือรูปภาพจากอินเทอร์เน็ต</span>
                        {formData.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewZoomUrl(getResolvedImageUrl(formData.imageUrl))}
                            className="text-sky-600 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <i className="fa-solid fa-expand text-[9px]" /> คลิกที่รูปเพื่อดูขนาดใหญ่
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        ลิงก์ปฏิทิน Google Calendar (ถ้ามี)
                      </label>
                      <input
                        type="text"
                        value={formData.calendarUrl}
                        onChange={(e) => setFormData({ ...formData, calendarUrl: e.target.value })}
                        placeholder="https://calendar.google.com/calendar/embed?src=..."
                        className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 4: Responsibilities, Education & Skills */}
                <div className="bg-slate-50/80 rounded-2xl p-3.5 border border-slate-200/80 space-y-3">
                  <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 pb-1.5">
                    <i className="fa-solid fa-graduation-cap text-amber-600" /> งานที่รับผิดชอบ / ประวัติ / ทักษะ
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        ความเชี่ยวชาญ / ภาระหน้าที่รับผิดชอบ
                      </label>
                      <textarea
                        rows={2}
                        value={formData.researchInterests}
                        onChange={(e) => setFormData({ ...formData, researchInterests: e.target.value })}
                        placeholder="งานสารบรรณอิเล็กทรอนิกส์, การบริหารงานบุคคล, การจัดการเอกสารราชการ"
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white resize-y"
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          ประวัติการศึกษา (1 บรรทัดต่อ 1 วุฒิ)
                        </label>
                        <textarea
                          rows={3}
                          value={formData.education}
                          onChange={(e) => setFormData({ ...formData, education: e.target.value })}
                          placeholder="บธ.บ. (การจัดการทั่วไป)&#10;ศศ.บ. (รัฐประศาสนศาสตร์)"
                          className="w-full border border-slate-200 rounded-xl p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white resize-y font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          ทักษะและความเชี่ยวชาญ (1 บรรทัดต่อ 1 ทักษะ)
                        </label>
                        <textarea
                          rows={3}
                          value={formData.skills}
                          onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                          placeholder="ระบบ E-Document&#10;Microsoft Office Automation&#10;การประสานงานราชการ"
                          className="w-full border border-slate-200 rounded-xl p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400 bg-white resize-y font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Save Feedback */}
                {saveMsg.text && (
                  <div
                    className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 ${
                      saveMsg.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    <i className={`fa-solid ${saveMsg.ok ? 'fa-circle-check text-emerald-600' : 'fa-circle-exclamation text-red-600'}`} />
                    <span>{saveMsg.text}</span>
                  </div>
                )}
              </div>

              {/* Modal Footer Actions */}
              <div className="bg-slate-50 border-t border-slate-200 px-5 py-3.5 flex items-center justify-between gap-2 flex-shrink-0">
                <div>
                  {editingPerson && isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteStaff()}
                      disabled={saving}
                      className="px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-red-200 disabled:opacity-50"
                    >
                      <i className="fa-solid fa-trash-can" />
                      <span className="hidden sm:inline">ลบข้อมูลนี้</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    disabled={saving}
                    className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-md hover:shadow-lg disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <i className="fa-solid fa-circle-notch fa-spin text-xs" />
                        <span>กำลังบันทึก...</span>
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-cloud-arrow-up text-xs" />
                        <span>บันทึกข้อมูลบุคลากร</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Image Zoom Lightbox Modal ─── */}
      {previewZoomUrl && (
        <div
          className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setPreviewZoomUrl(null)}
        >
          <div
            className="relative bg-white rounded-3xl p-4 shadow-2xl max-w-sm sm:max-w-md w-full border border-slate-200 overflow-hidden flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between pb-2.5 border-b border-slate-100">
              <span className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-2">
                <i className="fa-solid fa-image text-sky-600" />
                รูปภาพประจำตัว (ขนาดขยาย)
              </span>
              <button
                type="button"
                onClick={() => setPreviewZoomUrl(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition"
                title="ปิด"
              >
                <i className="fa-solid fa-xmark text-xs" />
              </button>
            </div>
            <div className="p-2 w-full flex items-center justify-center bg-slate-50/80 rounded-2xl mt-3 overflow-hidden max-h-[60vh] border border-slate-100">
              <img
                src={previewZoomUrl}
                alt="Zoom Preview"
                className="max-h-[55vh] w-auto max-w-full rounded-xl object-contain shadow-sm"
                onError={(e: any) => { (e.target as any).src = '/img/avatar-placeholder.svg'; }}
              />
            </div>
            <div className="pt-3 w-full flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewZoomUrl(null)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

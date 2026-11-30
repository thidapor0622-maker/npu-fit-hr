import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { STAFF_DIVISIONS_DATA, getStaffDivisionBySlug } from '@/data/staff-divisions';
import StaffDivisionDetailClient from '@/components/StaffDivisionDetailClient';
import StaffRedirectClient from './StaffRedirectClient';

interface PageProps {
  params: {
    slug: string;
  };
}

export function generateStaticParams() {
  const params = STAFF_DIVISIONS_DATA.map((div) => ({
    slug: div.slug,
  }));
  // Also generate static page for /staff/staff/ to gracefully redirect to /staff/
  params.push({ slug: 'staff' });
  return params;
}

export function generateMetadata({ params }: PageProps): Metadata {
  if (params.slug === 'staff') {
    return {
      title: 'บุคลากร / สายสนับสนุน - คณะเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยนครพนม',
    };
  }
  const division = getStaffDivisionBySlug(params.slug);
  if (!division) {
    return {
      title: 'ไม่พบฝ่ายงาน - คณะเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยนครพนม',
    };
  }
  return {
    title: `${division.title} - คณะเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยนครพนม`,
    description: `ทำเนียบบุคลากรสายสนับสนุนประจำ${division.title} คณะเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยนครพนม`,
  };
}

export default function Page({ params }: PageProps) {
  if (params.slug === 'staff') {
    return <StaffRedirectClient />;
  }

  const division = getStaffDivisionBySlug(params.slug);
  if (!division) {
    notFound();
  }

  return <StaffDivisionDetailClient division={division} />;
}

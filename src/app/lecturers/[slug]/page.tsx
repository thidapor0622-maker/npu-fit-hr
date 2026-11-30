import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { DEPARTMENTS_DATA, getDepartmentBySlug } from '@/data/departments';
import DepartmentDetailClient from '@/components/DepartmentDetailClient';
import LecturersRedirectClient from './LecturersRedirectClient';

interface PageProps {
  params: {
    slug: string;
  };
}

export function generateStaticParams() {
  return [
    ...DEPARTMENTS_DATA.map((dept) => ({
      slug: dept.slug,
    })),
    { slug: 'lecturers' },
  ];
}

export function generateMetadata({ params }: PageProps): Metadata {
  if (params.slug === 'lecturers') {
    return {
      title: 'ทำเนียบคณะอาจารย์ประจำสาขาวิชา - คณะเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยนครพนม',
    };
  }
  const department = getDepartmentBySlug(params.slug);
  if (!department) {
    return {
      title: 'ไม่พบสาขาวิชา - คณะเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยนครพนม',
    };
  }
  return {
    title: `${department.title} - คณะเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยนครพนม`,
    description: `ทำเนียบอาจารย์และบุคลากรผู้สอนประจำ${department.title} คณะเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยนครพนม`,
  };
}

export default function Page({ params }: PageProps) {
  if (params.slug === 'lecturers') {
    return <LecturersRedirectClient />;
  }

  const department = getDepartmentBySlug(params.slug);
  if (!department) {
    notFound();
  }

  return <DepartmentDetailClient department={department} />;
}

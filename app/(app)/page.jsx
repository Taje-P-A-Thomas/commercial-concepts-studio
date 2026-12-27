import { requireUser } from '@pillar/core/auth';
import { db, getSites } from '@/lib/db';
import Sites from '@/components/Sites';
export const dynamic = 'force-dynamic';
/** @param {Pick<import('@pillar/core/meta').PageProps, 'searchParams'>} props */
export default async function Page({ searchParams }) {
  const user = await requireUser(db);
  const sp = await searchParams;
  return <Sites initial={await getSites(user.id)} initialSite={Number(sp?.site) || null} />;
}

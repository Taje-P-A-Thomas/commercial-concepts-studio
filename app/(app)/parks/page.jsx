import { requireUser } from '@pillar/core/auth';
import { db, getParks, plain } from '@/lib/db';
import Parks from '@/components/Parks';
export const dynamic = 'force-dynamic';
/** @param {Pick<import('@pillar/core/meta').PageProps, 'searchParams'>} props */
export default async function Page({ searchParams }) {
  const user = await requireUser(db);
  const sp = await searchParams;
  const sites = await db.q('SELECT id, name FROM cc_sites WHERE user_id = $1 ORDER BY id', [
    user.id,
  ]);
  return (
    <Parks
      initial={await getParks(user.id)}
      sites={plain(sites)}
      initialPark={Number(sp?.park) || null}
    />
  );
}

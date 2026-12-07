import { isAccountEnabled } from "@/lib/env";
import { currentUser, getRepo, handle, json } from "@/server/context";
import { getSettings, publicUser } from "@/server/services";

export const dynamic = "force-dynamic";

/** 지금 로그인한 사용자. 저장 기능이 꺼져 있으면 enabled: false. allowTrial = 로그인 없이 체험하기 허용(관리자 설정) */
export const GET = handle(async () => {
  if (!isAccountEnabled()) return json({ enabled: false, user: null, allowTrial: true });
  const repo = await getRepo();
  const user = await currentUser(repo);
  const { allowTrial } = await getSettings(repo);
  return json({ enabled: true, user: user ? publicUser(user) : null, acting: user?.actingAdmin ? { adminSchool: user.actingAdmin.schoolName } : null, allowTrial });
});

import { getRepo, handle, json, requireAdmin } from "@/server/context";
import { getSettings, updateSettingsByAdmin } from "@/server/services";

export const dynamic = "force-dynamic";

/** 앱 설정 (관리자): 로그인 없이 체험하기 허용 여부 */
export const GET = handle(async () => {
  const repo = await getRepo();
  await requireAdmin(repo);
  return json(await getSettings(repo));
});

export const PUT = handle(async (req: Request) => {
  const repo = await getRepo();
  const admin = await requireAdmin(repo);
  return json(await updateSettingsByAdmin(repo, admin, await req.json().catch(() => null)));
});

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Modal } from "./Modal";
import { loadMe, useMe } from "./useMe";
import { countStat, type Me } from "@/lib/api";

/** 로그인하지 않았을 때의 제한 (팝업·상단 경고에 같이 씀) */
export const GUEST_LIMIT = "로그인하지 않으면 설계·시수 점검은 할 수 있지만, 이 브라우저에만 임시 저장되고 문서로 내려받을 수 없어요.";

/** 로그인하지 않았고, 관리자가 '로그인 없이 체험하기'를 꺼 두었는지 */
export function trialBlocked(me: Me | null): boolean {
  return !!me?.enabled && !me.user && !me.allowTrial;
}

/** '로그인하세요' 팝업 (체험하기를 막아 두었을 때). 닫기를 누르면 onClose */
export function LoginRequiredModal({ next, onClose }: { next: string; onClose: () => void }) {
  const router = useRouter();
  return (
    <Modal
      title="로그인하세요"
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2 font-semibold text-gray-700 hover:bg-gray-50">
            닫기
          </button>
          <button
            type="button"
            onClick={() => {
              // 상단 메뉴는 화면이 바뀌어도 남아 있으므로 팝업을 먼저 닫는다
              onClose();
              router.push(`/login?next=${encodeURIComponent(next)}`);
            }}
            className="rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
          >
            로그인
          </button>
        </>
      }
    >
      <p>
        설계와 시수 점검은 <b className="text-red-600">로그인한 학교만</b> 쓸 수 있어요. 가입하지 않았다면 로그인 화면에서 학교 가입을 먼저 해 주세요.
      </p>
    </Modal>
  );
}

/**
 * 새 설계·시수 점검으로 가는 링크. 로그인하지 않았으면 먼저 팝업을 띄운다.
 * - 체험하기 허용(관리자 설정): [체험하기] → 그대로 이동, [로그인] → 로그인 화면
 * - 체험하기 막음(기본): '로그인하세요' 팝업 → [로그인] 또는 [닫기]
 */
export function LoginGateLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const [open, setOpen] = useState<null | "trial" | "login">(null);
  const guest = !!me?.enabled && !me.user;
  const ask = (m: Me) => setOpen(m.allowTrial ? "trial" : "login");
  return (
    <>
      <Link
        href={href}
        className={className}
        onClick={(e) => {
          if (me && !guest) return;
          e.preventDefault();
          if (me && guest) return ask(me);
          // 아직 로그인 여부를 확인하는 중이면 기다렸다가 판단
          void loadMe().then((m) => (m.enabled && !m.user ? ask(m) : router.push(href)));
        }}
      >
        {children}
      </Link>
      {open === "login" && <LoginRequiredModal next={href} onClose={() => setOpen(null)} />}
      {open === "trial" && (
        <Modal
          title="로그인하지 않았어요"
          onClose={() => setOpen(null)}
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  setOpen(null);
                  countStat("trial");
                  router.push(href);
                }}
                className="rounded-lg border border-gray-300 px-4 py-2 font-semibold text-gray-700 hover:bg-gray-50"
              >
                체험하기
              </button>
              <button
                type="button"
                onClick={() => {
                  // 상단 메뉴는 화면이 바뀌어도 남아 있으므로 팝업을 먼저 닫는다
                  setOpen(null);
                  router.push(`/login?next=${encodeURIComponent(href)}`);
                }}
                className="rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
              >
                로그인
              </button>
            </>
          }
        >
          <p>
            로그인하지 않으면 설계·시수 점검은 할 수 있지만, <b className="text-red-600">이 브라우저에만 임시 저장</b>되고{" "}
            <b className="text-red-600">문서로 내려받을 수 없어요.</b>
          </p>
        </Modal>
      )}
    </>
  );
}

/**
 * 주소를 직접 쳐서 들어온 경우: 체험하기를 막아 두었으면 화면 대신 '로그인하세요' 팝업을 띄운다.
 * 닫기를 누르면 첫 화면으로 간다. (사용자 결정, 2026-12-07)
 */
export function TrialGate({ next, children }: { next: string; children: React.ReactNode }) {
  const me = useMe();
  const router = useRouter();
  if (!me) return <p className="text-gray-500">불러오는 중…</p>;
  if (trialBlocked(me)) return <LoginRequiredModal next={next} onClose={() => router.push("/")} />;
  return <>{children}</>;
}

/** 로그인하지 않았을 때 화면 위에 빨간 경고 줄 */
export function GuestBanner() {
  const me = useMe();
  if (!me?.enabled || me.user) return null;
  return (
    <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
      ⚠ {GUEST_LIMIT}{" "}
      <Link href="/login" className="underline">
        로그인
      </Link>
    </p>
  );
}

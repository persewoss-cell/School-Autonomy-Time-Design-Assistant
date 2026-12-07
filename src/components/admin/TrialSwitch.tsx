"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Settings {
  allowTrial: boolean;
}

/**
 * 관리자 대시보드: '로그인 없이 체험하기' 켜기/끄기 스위치.
 * 끄면 로그인하지 않은 사람이 새 설계·시수 점검을 누를 때 '로그인하세요' 팝업이 뜬다. (사용자 결정, 2026-12-07)
 */
export function TrialSwitch() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Settings>("/api/admin/settings")
      .then((s) => setOn(s.allowTrial))
      .catch((e) => setError((e as Error).message));
  }, []);
  const toggle = async () => {
    if (on === null) return;
    const next = !on;
    if (!confirm(next ? "로그인하지 않은 사람도 '체험하기'로 설계·시수 점검을 쓸 수 있게 열까요?" : "'체험하기'를 막을까요? 로그인하지 않으면 '로그인하세요' 팝업이 떠요.")) return;
    setBusy(true);
    setError("");
    try {
      setOn((await api<Settings>("/api/admin/settings", { method: "PUT", body: { allowTrial: next } })).allowTrial);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">로그인 없이 체험하기</p>
        <p className="text-xs text-gray-500">
          {on === null
            ? "불러오는 중…"
            : on
              ? "켜짐: 로그인하지 않아도 '체험하기'로 설계·시수 점검을 써 볼 수 있어요(저장·내려받기는 안 됨)."
              : "꺼짐: 로그인하지 않으면 새 설계·시수 점검을 누를 때 '로그인하세요' 팝업이 떠요."}
        </p>
        {error && <p className="text-xs text-red-700">{error}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!!on}
        aria-label="로그인 없이 체험하기"
        disabled={on === null || busy}
        onClick={toggle}
        className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${on ? "bg-brand-600" : "bg-gray-300"}`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[1.4rem]" : "left-0.5"}`} />
      </button>
      <span className={`w-10 text-sm font-semibold ${on ? "text-brand-700" : "text-gray-500"}`}>{on === null ? "" : on ? "켜짐" : "꺼짐"}</span>
    </div>
  );
}

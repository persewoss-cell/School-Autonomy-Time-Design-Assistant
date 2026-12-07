import { NewDesign } from "@/components/account/DesignEditor";
import { TrialGate } from "@/components/LoginGate";

export const metadata = { title: "새 설계 · 학교자율시간 설계 도우미 앱" };

export default function NewDesignPage() {
  return (
    <TrialGate next="/designs/new">
      <NewDesign />
    </TrialGate>
  );
}

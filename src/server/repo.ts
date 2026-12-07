import { nameKey } from "@/validation/names";
import type { DesignDoc } from "@/domain/types";

/**
 * 저장소 인터페이스. 실제 서비스는 MongoDB(mongoRepo), 테스트는 메모리(memoryRepo)를 쓴다.
 * 학생 개인정보는 저장하지 않는다. 프롬프트·AI 답 원문도 저장하지 않는다.
 */

export type Role = "teacher" | "admin";
export type UserStatus = "pending" | "active" | "blocked";

/** 계정은 학교 단위: 한 학교당 1개. 로그인은 학교명 + 비밀번호. */
export interface User {
  id: string;
  /** 지역 (전남, 광주) */
  region: string;
  /** 학교 정식 명칭 (띄어쓰기 없이 저장) */
  schoolName: string;
  /** 중복 확인·로그인용 키 (= 띄어쓰기 없는 학교명) */
  schoolKey: string;
  passwordHash: string;
  role: Role;
  status: UserStatus;
  /** 임시 비밀번호로 바꾼 뒤 첫 로그인에서 새 비밀번호로 바꾸게 함 */
  mustChangePassword: boolean;
  /** 비밀번호 재설정 요청 (관리자가 처리하면 지움) */
  resetRequest: { requestedAt: Date; contact: string } | null;
  createdAt: Date;
  lastLoginAt: Date | null;
  /** (저장 안 함) 관리자가 이 학교로 들어가 보는 중이면 그 관리자 */
  actingAdmin?: { id: string; schoolName: string };
}

export interface DesignRecord {
  id: string;
  ownerId: string;
  doc: DesignDoc;
  /** 목록·검색용으로 doc에서 뽑아 둔 값 */
  name: string;
  type: "subject" | "activity";
  grade: number;
  semester: number;
  /** 운영 시수 (학년·학기별 합계 계산용. 예전 저장본에는 없을 수 있음) */
  hours?: number;
  /** 편성 교과 (시수 점검에 쓰임. 예전 저장본에는 없을 수 있음) */
  subjectGroup?: string;
  schoolName: string;
  schoolYear: string;
  errorCount: number;
  warningCount: number;
  /** warningCount 중 '운영 시수' 경고 수 (목록을 볼 때 같은 학기 설계에 맞춰 다시 계산하려고. 예전 저장본에는 없음) */
  hoursWarnings?: number;
  /** 무시한 확인 필요 점검 (doc.dismissed 복사본, 목록에서 다시 셀 때 씀) */
  dismissed?: string[];
  /** 아직 ○가 아닌 체크리스트 항목 수 (0이면 문서를 내려받을 수 있음. 예전 저장본에는 없을 수 있음) */
  checklistLeft?: number;
  /** 어디까지 작성했는지 (doc.progress 복사본, 목록 표시용) */
  progress: { stepKey: string; maxIndex: number } | null;
  createdAt: Date;
  updatedAt: Date;
}

export type LogKind =
  | "signup"
  | "login"
  | "login_fail"
  | "save"
  | "delete"
  | "download"
  | "worksheet_download"
  | "import"
  | "parse_fail"
  | "reset_request"
  | "password_reset"
  | "password_change"
  | "admin";

/** 로그인 없이도 세는 하루 숫자 (방문자·체험하기). 누가 했는지는 남기지 않는다 */
export type CounterKey = "visit" | "trial";
export interface DailyCounter {
  /** 날짜 (한국 시간, 2026-11-13) */
  day: string;
  key: CounterKey;
  n: number;
}

export interface LogEntry {
  id: string;
  kind: LogKind;
  userId?: string;
  /** 누가 (학교명) */
  school?: string;
  designId?: string;
  /** 짧은 설명 (예: 답 읽기 실패 단계와 이유). 원문은 저장하지 않음 */
  detail?: string;
  createdAt: Date;
}

export type DesignSummary = Omit<DesignRecord, "doc">;

/**
 * 앱 전체 설정 (관리자 화면에서 바꿈).
 * allowTrial: 로그인하지 않은 사람도 '체험하기'로 설계·시수 점검을 써 볼 수 있는지.
 * 2026-12-07 사용자 결정: 기본은 막음(로그인해야 씀), 관리자가 스위치로 다시 열 수 있음.
 */
export interface AppSettings {
  allowTrial: boolean;
}
export const DEFAULT_SETTINGS: AppSettings = { allowTrial: false };

/** 학교(계정)별 시수 점검 화면 저장본. 학년도 × 학년 화면(3~6)마다 하나 */
export interface HourCheckRecord {
  ownerId: string;
  grade: number;
  /** 점검 학년도 (예전 저장본에는 없을 수 있어 data.schoolYear로 대신함) */
  schoolYear?: number;
  /** 화면 내용 (src/domain/hoursView.ts HourCheck) */
  data: unknown;
  updatedAt: Date;
}

/** 첫 화면 '예시안 보기'에 올리는 파일 (관리자가 올림, 누구나 내려받음) */
export interface ExampleFile {
  id: string;
  schoolYear: string;
  type: "subject" | "activity";
  grade: number;
  semester: number;
  name: string;
  fileName: string;
  contentType: string;
  size: number;
  uploadedAt: Date;
}

export interface Repo {
  users: {
    findBySchoolKey(schoolKey: string): Promise<User | null>;
    findById(id: string): Promise<User | null>;
    create(u: Omit<User, "id">): Promise<User>;
    update(id: string, patch: Partial<Omit<User, "id" | "schoolKey">>): Promise<void>;
    list(): Promise<User[]>;
    delete(id: string): Promise<void>;
  };
  designs: {
    create(d: Omit<DesignRecord, "id">): Promise<DesignRecord>;
    get(id: string): Promise<DesignRecord | null>;
    update(id: string, patch: Partial<Omit<DesignRecord, "id" | "ownerId" | "createdAt">>): Promise<void>;
    delete(id: string): Promise<void>;
    listByOwner(ownerId: string): Promise<DesignSummary[]>;
    listAll(): Promise<DesignSummary[]>;
    /** 같은 학교·같은 학년도에 같은 이름(띄어쓰기 무시)의 과목·활동이 있는지 */
    findSameActivity(schoolName: string, schoolYear: string, name: string, excludeId?: string): Promise<DesignSummary | null>;
    saveVersion(designId: string, doc: DesignDoc): Promise<void>;
    deleteByOwner(ownerId: string): Promise<number>;
  };
  hourChecks: {
    listByOwner(ownerId: string): Promise<HourCheckRecord[]>;
    upsert(r: HourCheckRecord): Promise<void>;
    deleteByOwner(ownerId: string): Promise<void>;
  };
  logs: {
    add(l: Omit<LogEntry, "id" | "createdAt">): Promise<void>;
    /** 최근 것부터 skip개 건너뛰고 limit개 */
    list(limit: number, skip?: number): Promise<LogEntry[]>;
    count(): Promise<number>;
    /** 이 시각 이후 기록 (이용 통계용) */
    since(from: Date): Promise<LogEntry[]>;
  };
  counters: {
    inc(day: string, key: CounterKey): Promise<void>;
    /** 모든 날짜 (하루 2개뿐이라 작음) */
    all(): Promise<DailyCounter[]>;
  };
  settings: {
    get(): Promise<AppSettings>;
    set(patch: Partial<AppSettings>): Promise<AppSettings>;
  };
  /** DB 사용량(바이트): 데이터 + 인덱스 */
  storageBytes(): Promise<number>;
  examples: {
    list(): Promise<ExampleFile[]>;
    getFile(id: string): Promise<{ meta: ExampleFile; data: Buffer } | null>;
    create(meta: Omit<ExampleFile, "id">, data: Buffer): Promise<ExampleFile>;
    delete(id: string): Promise<void>;
  };
}

/**
 * 설계마다 남기는 이전 판 사본 수. 저장 실수에 대비한 최소한만 남긴다.
 * (무료 DB 512MB에서 오래 쓰려고 20 → 3, 사용자 결정 2026-10-31)
 */
export const MAX_VERSIONS = 3;

/** 무료 DB(MongoDB Atlas M0) 저장 한도 */
export const DB_LIMIT_BYTES = 512 * 1024 * 1024;

/** 메모리 저장소 (테스트용) */
export function memoryRepo(): Repo {
  const users: User[] = [];
  const designs: DesignRecord[] = [];
  const versions: { designId: string; doc: DesignDoc; savedAt: Date }[] = [];
  const logs: LogEntry[] = [];
  const counters: DailyCounter[] = [];
  const hourChecks: HourCheckRecord[] = [];
  const examples: { meta: ExampleFile; data: Buffer }[] = [];
  let settings: AppSettings = { ...DEFAULT_SETTINGS };
  let seq = 0;
  const id = () => `m${++seq}`;
  const summary = ({ doc: _doc, ...rest }: DesignRecord): DesignSummary => rest;
  const byUpdated = (a: { updatedAt: Date }, b: { updatedAt: Date }) => b.updatedAt.getTime() - a.updatedAt.getTime();

  return {
    users: {
      findBySchoolKey: async (key) => users.find((u) => u.schoolKey === key) ?? null,
      findById: async (uid) => users.find((u) => u.id === uid) ?? null,
      create: async (u) => {
        const user = { ...u, id: id() };
        users.push(user);
        return user;
      },
      update: async (uid, patch) => {
        const u = users.find((x) => x.id === uid);
        if (u) Object.assign(u, patch);
      },
      list: async () => [...users].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
      delete: async (uid) => {
        const i = users.findIndex((u) => u.id === uid);
        if (i >= 0) users.splice(i, 1);
      },
    },
    designs: {
      create: async (d) => {
        const rec = structuredClone({ ...d, id: id() });
        designs.push(rec);
        return structuredClone(rec);
      },
      get: async (did) => structuredClone(designs.find((d) => d.id === did) ?? null),
      update: async (did, patch) => {
        const d = designs.find((x) => x.id === did);
        if (d) Object.assign(d, structuredClone(patch));
      },
      delete: async (did) => {
        const i = designs.findIndex((d) => d.id === did);
        if (i >= 0) designs.splice(i, 1);
      },
      listByOwner: async (ownerId) => designs.filter((d) => d.ownerId === ownerId).map(summary).sort(byUpdated),
      listAll: async () => designs.map(summary).sort(byUpdated),
      findSameActivity: async (schoolName, schoolYear, name, excludeId) => {
        const d = designs.find(
          (x) => x.schoolName === schoolName && x.schoolYear === schoolYear && nameKey(x.name) === nameKey(name) && x.id !== excludeId,
        );
        return d ? summary(d) : null;
      },
      saveVersion: async (designId, doc) => {
        versions.push({ designId, doc: structuredClone(doc), savedAt: new Date() });
        const mine = versions.filter((v) => v.designId === designId);
        for (const v of mine.slice(0, Math.max(0, mine.length - MAX_VERSIONS))) versions.splice(versions.indexOf(v), 1);
      },
      deleteByOwner: async (ownerId) => {
        const before = designs.length;
        for (let i = designs.length - 1; i >= 0; i--) if (designs[i].ownerId === ownerId) designs.splice(i, 1);
        return before - designs.length;
      },
    },
    hourChecks: {
      listByOwner: async (ownerId) => structuredClone(hourChecks.filter((h) => h.ownerId === ownerId)),
      upsert: async (r) => {
        const i = hourChecks.findIndex((h) => h.ownerId === r.ownerId && h.grade === r.grade && h.schoolYear === r.schoolYear);
        if (i >= 0) hourChecks[i] = structuredClone(r);
        else hourChecks.push(structuredClone(r));
      },
      deleteByOwner: async (ownerId) => {
        for (let i = hourChecks.length - 1; i >= 0; i--) if (hourChecks[i].ownerId === ownerId) hourChecks.splice(i, 1);
      },
    },
    logs: {
      add: async (l) => {
        logs.push({ ...l, id: id(), createdAt: new Date() });
      },
      list: async (limit, skip = 0) => [...logs].reverse().slice(skip, skip + limit),
      count: async () => logs.length,
      since: async (from) => logs.filter((l) => l.createdAt >= from),
    },
    counters: {
      inc: async (day, key) => {
        const c = counters.find((x) => x.day === day && x.key === key);
        if (c) c.n++;
        else counters.push({ day, key, n: 1 });
      },
      all: async () => counters.map((c) => ({ ...c })),
    },
    settings: {
      get: async () => ({ ...settings }),
      set: async (patch) => {
        settings = { ...settings, ...patch };
        return { ...settings };
      },
    },
    storageBytes: async () =>
      JSON.stringify({ users, designs, versions, logs, hourChecks }).length + examples.reduce((t, e) => t + e.data.length, 0),
    examples: {
      list: async () => examples.map((e) => ({ ...e.meta })).sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime()),
      getFile: async (eid) => examples.find((e) => e.meta.id === eid) ?? null,
      create: async (meta, data) => {
        const m = { ...meta, id: id() };
        examples.push({ meta: m, data });
        return { ...m };
      },
      delete: async (eid) => {
        const i = examples.findIndex((e) => e.meta.id === eid);
        if (i >= 0) examples.splice(i, 1);
      },
    },
  };
}

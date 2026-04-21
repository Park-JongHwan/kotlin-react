import api from "@/lib/api";

/** Spring 등 백엔드와 맞출 상태 값 (JSON 필드명은 서버에 맞게 조정) */
export const KANBAN_STATUSES = ["LOW", "MEDIUM", "HIGH"] as const;
export type KanbanTaskStatus = (typeof KANBAN_STATUSES)[number];

/** UI 컬럼 순서 (페이지에서 동일하게 사용) */
export const BOARD_ORDER = KANBAN_STATUSES;

export type KanbanTaskDto = {
  id: string;
  title: string;
  content: string;
  priority: KanbanTaskStatus;
  createdAt: string;
  /** 열 안 정렬 (없으면 createdAt 등으로 정렬) */
  sortOrder?: number;
};

export type CreateKanbanTaskPayload = {
  title: string;
  content: string;
  priority: KanbanTaskStatus;
  sortOrder?: number;
};

export type UpdateKanbanTaskPayload = {
  title: string;
  content: string;
  priority: KanbanTaskStatus;
  sortOrder?: number;
};

const BASE = "/tasks";

/**
 * 조회 — 전체 작업 목록
 */
export async function fetchKanbanTasks(): Promise<{success: boolean; resultCode: string; data: KanbanTaskDto[]; message: string}> {
  const { data } = await api.get<{success: boolean; resultCode: string; data: KanbanTaskDto[]; message: string}>(BASE);
  return data;
}

/**
 * 등록
 */
export async function createKanbanTask(payload: CreateKanbanTaskPayload): Promise<{success: boolean; resultCode: string; data: KanbanTaskDto; message: string}> {
  const { data } = await api.post<{success: boolean; resultCode: string; data: KanbanTaskDto; message: string}>(BASE, payload);
  return data;
}

/**
 * 수정
 */
export async function updateKanbanTask(
  id: string,
  payload: UpdateKanbanTaskPayload,
): Promise<{success: boolean; resultCode: string; data: KanbanTaskDto; message: string}> {
  const { data } = await api.patch<{success: boolean; resultCode: string; data: KanbanTaskDto; message: string}>(`${BASE}/${id}`, payload);
  return data;
}

/**
 * 삭제
 */
export async function deleteKanbanTask(id: string): Promise<{success: boolean; resultCode: string; message: string}> {
  const { data } = await api.delete<{success: boolean; resultCode: string; message: string}>(`${BASE}/${id}`);
  return data;
}

const COLUMN_TITLES: Record<KanbanTaskStatus, string> = {
  LOW: "할 일",
  MEDIUM: "진행 중",
  HIGH: "완료",
};

export type KanbanBoardItem = {
  id: string;
  title: string;
  content: string;
  priority: KanbanTaskStatus;
  createdAt: string;
  sortOrder?: number;
};

export type KanbanBoardView = {
  title: string;
  items: KanbanBoardItem[];
};

/** 조회 응답을 칸반 3열 구조로 변환 */
export function mapTasksToBoards(tasks: KanbanTaskDto[]): Record<KanbanTaskStatus, KanbanBoardView> {
  const boards: Record<KanbanTaskStatus, KanbanBoardView> = {
    LOW: { title: COLUMN_TITLES.LOW, items: [] as KanbanBoardItem[] },
    MEDIUM: { title: COLUMN_TITLES.MEDIUM, items: [] as KanbanBoardItem[] },
    HIGH: { title: COLUMN_TITLES.HIGH, items: [] as KanbanBoardItem[] },
  };

  for (const t of tasks) {
    if (!KANBAN_STATUSES.includes(t.priority)) continue;
    
    boards[t.priority].items.push({
      id: String(t.id),
      title: t.title,
      content: t.content ?? "",
      priority: t.priority,
      createdAt: t.createdAt,
      sortOrder: t.sortOrder,
    });
  }

  for (const key of KANBAN_STATUSES) {
    boards[key].items.sort((a, b) => {
      const sa = a.sortOrder ?? 0;
      const sb = b.sortOrder ?? 0;
      if (sa !== sb) return sa - sb;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  }

  return boards;
}

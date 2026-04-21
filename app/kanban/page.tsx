"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import {
  BOARD_ORDER,
  createKanbanTask,
  deleteKanbanTask as deleteKanbanTaskApi,
  fetchKanbanTasks,
  mapTasksToBoards,
  updateKanbanTask,
  type KanbanBoardItem,
  type KanbanBoardView,
  type KanbanTaskStatus,
} from "@/lib/kanbanApi";
import { useAuth } from "@/app/contexts/AuthContext";
import { useToast, ToastContainer } from "@/app/components/Toast";

type BoardKey = KanbanTaskStatus;
type Board = KanbanBoardView;

const DRAG_MIME = "application/x-kanban-task";

function readDragPayload(e: DragEvent): { taskId: string; from: BoardKey } | null {
  const raw = e.dataTransfer.getData(DRAG_MIME) || e.dataTransfer.getData("text/plain");
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as { taskId?: string; from?: BoardKey };
    if (parsed.taskId && parsed.from && (BOARD_ORDER as readonly string[]).includes(parsed.from)) {
      return { taskId: parsed.taskId, from: parsed.from as BoardKey };
    }
  } catch (error) {
    console.log(error);
  }
  return null;
}

function formatTaskRegisteredDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function insertIndexAfterRemoval(
  fromIndex: number,
  targetIndex: number,
  placeAfter: boolean,
): number {
  if (placeAfter) {
    if (fromIndex < targetIndex) return targetIndex;
    return targetIndex + 1;
  }
  if (fromIndex < targetIndex) return targetIndex - 1;
  return targetIndex;
}

function findTaskLocation(
  boards: Record<BoardKey, Board>,
  taskId: string,
): { task: KanbanBoardItem; boardKey: BoardKey; index: number } | null {
  for (const key of BOARD_ORDER) {
    const idx = boards[key].items.findIndex((t) => t.id === taskId);
    if (idx !== -1) {
      return { task: boards[key].items[idx], boardKey: key, index: idx };
    }
  }
  return null;
}

function applyDropPure(
  current: Record<BoardKey, Board>,
  taskId: string,
  fromBoardKey: BoardKey,
  toBoardKey: BoardKey,
  targetIndex: number | "end",
  placeAfter: boolean,
): Record<BoardKey, Board> | null {
  const fromItems = current[fromBoardKey].items;
  const toItems = current[toBoardKey].items;
  const fromIndex = fromItems.findIndex((t) => t.id === taskId);
  if (fromIndex === -1) {
    return null;
  }

  if (fromBoardKey === toBoardKey) {
    const items = [...toItems];
    if (targetIndex === "end") {
      if (fromIndex === items.length - 1) return null;
      const [removed] = items.splice(fromIndex, 1);
      items.splice(items.length, 0, removed);
      return {
        ...current,
        [toBoardKey]: { ...current[toBoardKey], items },
      };
    }

    const ti = targetIndex;
    const insertIndex = insertIndexAfterRemoval(fromIndex, ti, placeAfter);
    const [removed] = items.splice(fromIndex, 1);
    let at = insertIndex;
    if (at < 0) at = 0;
    if (at > items.length) at = items.length;
    items.splice(at, 0, removed);
    return {
      ...current,
      [toBoardKey]: { ...current[toBoardKey], items },
    };
  }

  const task = fromItems[fromIndex];
  if (!task) return null;

  const items = [...toItems];
  let at: number;
  if (targetIndex === "end") {
    at = items.length;
  } else {
    at = placeAfter ? targetIndex + 1 : targetIndex;
    if (at < 0) at = 0;
    if (at > items.length) at = items.length;
  }

  const newFrom = fromItems.filter((t) => t.id !== taskId);
  
  const updatedTask = fromBoardKey !== toBoardKey ? { ...task, priority: toBoardKey } : task;
  items.splice(at, 0, updatedTask);

  return {
    ...current,
    [fromBoardKey]: { ...current[fromBoardKey], items: newFrom },
    [toBoardKey]: { ...current[toBoardKey], items: items },
  };
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  );
}

function PencilIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </svg>
  );
}

type DropHint = {
  boardKey: BoardKey;
  insertIndex: number;
};

export default function KanbanPage() {
  const { isLoggedIn } = useAuth();
  const router = useRouter();
  const { toasts, addToast, removeToast } = useToast();
  const [boards, setBoards] = useState<Record<BoardKey, Board>>(() => mapTasksToBoards([]));
  const [loading, setLoading] = useState(true);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [editTask, setEditTask] = useState<{ task: KanbanBoardItem; boardKey: BoardKey } | null>(null);
  const [dragOverKey, setDragOverKey] = useState<BoardKey | null>(null);
  const [dropHint, setDropHint] = useState<DropHint | null>(null);
  const dropHintRef = useRef<DropHint | null>(null);
  dropHintRef.current = dropHint;
  const dialogTitleId = useId();
  const editTitleId = useId();

  
  const reindexSortOrder = useCallback((b: Record<BoardKey, Board>, keys: BoardKey[]) => {
    const next: Record<BoardKey, Board> = { ...b };
    for (const k of keys) {
      console.log(`reindexSortOrder - Board ${k} before:`, next[k].items);
      next[k] = {
        ...next[k],
        items: next[k].items.map((item, idx) => ({
          ...item,
          sortOrder: idx,
        })),
      };
      console.log(`reindexSortOrder - Board ${k} after:`, next[k].items);
    }
    return next;
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!isLoggedIn && !token) {
      router.push('/auth/login');
    }
  }, [isLoggedIn, router]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const response = await fetchKanbanTasks();
        const tasks = response.data || [];
        const mappedBoards = mapTasksToBoards(tasks);
        if (!cancelled) setBoards(mappedBoards);
      } catch (error) {
        if (!cancelled) addToast("API response was not found. Please check API address and server status.", "error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const applyDrop = useCallback(
    (taskId: string, fromBoardKey: BoardKey, toBoardKey: BoardKey, targetIndex: number | "end", placeAfter: boolean) => {
      console.log('applyDrop called:', { taskId, fromBoardKey, toBoardKey, targetIndex, placeAfter });
      
      setBoards((current) => {
        console.log('Current boards before drop:', current);
        const next = applyDropPure(current, taskId, fromBoardKey, toBoardKey, targetIndex, placeAfter);
        if (!next) {
          console.log('applyDropPure returned null/undefined');
          return current;
        }
        console.log('Boards after applyDropPure:', next);
        
        const affectedKeys = fromBoardKey === toBoardKey ? [toBoardKey] : [fromBoardKey, toBoardKey];
        console.log('Affected keys:', affectedKeys);
        
        const reindexed = reindexSortOrder(next, affectedKeys);
        console.log('Boards after reindexSortOrder:', reindexed);

        const updates: Array<{ id: string; payload: { title: string; content: string; priority: BoardKey; sortOrder: number } }> = [];

        for (const k of affectedKeys) {
          console.log(`\nProcessing board ${k}:`);
          console.log(`Current board ${k} items:`, current[k].items);
          console.log(`Reindexed board ${k} items:`, reindexed[k].items);
          
          reindexed[k].items.forEach((item, idx) => {
            const originalItem = current[k].items.find(origItem => origItem.id === item.id);
            console.log(`Item ${item.id} (idx: ${idx}):`, {
              original: originalItem ? {
                id: originalItem.id,
                sortOrder: originalItem.sortOrder,
                priority: originalItem.priority
              } : 'NOT FOUND',
              reindexed: {
                id: item.id,
                sortOrder: item.sortOrder,
                priority: item.priority
              }
            });
            
            // Check if this is the moved item or if sortOrder/priority changed
            const isMovedItem = item.id === taskId;
            const hasChanged = originalItem && (
              originalItem.sortOrder !== item.sortOrder ||
              originalItem.priority !== item.priority
            );
            const shouldUpdate = isMovedItem || hasChanged;
            
            console.log(`Is moved item: ${isMovedItem}, Has changed: ${hasChanged}, Should update: ${shouldUpdate}`);
            
            if (shouldUpdate) {
              const update = {
                id: item.id,
                payload: {
                  title: item.title,
                  content: item.content,
                  priority: item.priority, // Use the priority from reindexed item (already correct)
                  sortOrder: idx,
                },
              };
              updates.push(update);
              console.log('Added update:', update);
            }
          });
        }

        console.log('\n=== FINAL UPDATES ===');
        console.log('Updates array:', updates);
        console.log('Updates length:', updates.length);
        
        if (updates.length > 0) {
          console.log('Making API calls...');
          void Promise.allSettled(updates.map((u) => {
            console.log('Calling updateKanbanTask with:', u);
            return updateKanbanTask(u.id, u.payload);
          })).catch((error) => {
            console.error('API call failed:', error);
            addToast("Failed to reflect position change to server.", "error");
          });
        } else {
          console.log('No updates to send');
        }

        return reindexed;
      });
    },
    [reindexSortOrder],
  );

  const addTask = useCallback(async (boardKey: BoardKey, title: string, content: string) => {
    try {
      const sortOrder = boards[boardKey].items.length;
      await createKanbanTask({ title, content, priority: boardKey, sortOrder });
      const response = await fetchKanbanTasks();
      const tasks = response.data || [];
      setBoards(mapTasksToBoards(tasks));
      addToast("Task has been registered.", "success");
    } catch {
      addToast("Registration failed.", "error");
    }
  }, [boards, addToast]);

  const deleteTask = useCallback(async (taskId: string, boardKey: BoardKey) => {
    try {
      await deleteKanbanTaskApi(taskId);
      const response = await fetchKanbanTasks();
      const tasks = response.data || [];
      setBoards(mapTasksToBoards(tasks));
      addToast("Task has been deleted.", "success");
    } catch {
      addToast("Deletion failed.", "error");
    }
  }, [addToast]);

  const saveEdit = useCallback(
    async (taskId: string, boardKey: BoardKey, title: string, content: string, priority: BoardKey) => {
      try {
        const sortOrder = boards[boardKey].items.findIndex((t) => t.id === taskId);
        await updateKanbanTask(taskId, { title, content, priority, sortOrder });
        const response = await fetchKanbanTasks();
        const tasks = response.data || [];
        setBoards(mapTasksToBoards(tasks));
        addToast("Task has been modified.", "success");
      } catch {
        addToast("Modification failed.", "error");
      }
    },
    [boards, addToast],
  );

  const handleColumnListDrop = useCallback(
    (e: DragEvent, boardKey: BoardKey, itemCount: number) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOverKey(null);
      setDropHint(null);
      const parsed = readDragPayload(e);
      if (!parsed) return;
      const hint = dropHintRef.current;
      if (hint && hint.boardKey === boardKey) {
        const h = hint.insertIndex;
        if (h >= itemCount) {
          applyDrop(parsed.taskId, parsed.from, boardKey, "end", false);
        } else {
          applyDrop(parsed.taskId, parsed.from, boardKey, h, false);
        }
      } else {
        applyDrop(parsed.taskId, parsed.from, boardKey, "end", false);
      }
    },
    [applyDrop],
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-6 py-10">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-slate-400">Kanban 보드</p>
            <h1 className="text-4xl font-semibold">작업 흐름 관리</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setRegisterOpen(true)}
              disabled={loading}
              className="inline-flex items-center rounded-full border border-emerald-600/80 bg-emerald-950/50 px-4 py-2 text-sm font-medium text-emerald-100 transition hover:border-emerald-500 hover:bg-emerald-900/40 disabled:opacity-50"
            >
              작업 등록
            </button>
          </div>
        </div>

        {loading && <p className="text-sm text-slate-400">불러오는 중…</p>}

        <div className="grid gap-6 md:grid-cols-3">
          {BOARD_ORDER.map((boardKey) => {
            const board = boards[boardKey];
            const isDropTarget = dragOverKey === boardKey;

            return (
              <section
                key={boardKey}
                className={`flex min-h-[min(420px,70vh)] flex-col rounded-3xl border bg-slate-900/80 p-5 shadow-xl shadow-slate-950/30 transition-colors ${
                  isDropTarget ? "border-emerald-500/60 ring-2 ring-emerald-500/30" : "border-slate-800"
                }`}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  setDragOverKey(boardKey);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleColumnListDrop(e, boardKey, board.items.length);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverKey(null);
                    setDropHint(null);
                  }
                }}
              >
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">{board.title}</h2>
                    <p className="text-sm text-slate-500">{board.items.length}개 작업</p>
                  </div>
                </div>

                <div
                  className="flex min-h-[120px] flex-1 flex-col gap-4"
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    setDragOverKey(boardKey);
                  }}
                  onDrop={(e) => handleColumnListDrop(e, boardKey, board.items.length)}
                >
                  {board.items.length === 0 && (
                    <div
                      className="rounded-3xl border border-dashed border-slate-700 bg-slate-950/70 px-4 py-8 text-center text-slate-500"
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        e.dataTransfer.dropEffect = "move";
                        setDragOverKey(boardKey);
                        setDropHint({ boardKey, insertIndex: 0 });
                      }}
                      onDragLeave={(e) => {
                        e.stopPropagation();
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                          setDropHint(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverKey(null);
                        setDropHint(null);
                        const parsed = readDragPayload(e);
                        if (!parsed) return;
                        applyDrop(parsed.taskId, parsed.from, boardKey, "end", false);
                      }}
                    >
                      작업을 여기로 끌어다 놓거나 등록하세요.
                    </div>
                  )}

                  {board.items.map((task, index) => (
                    <div key={task.id} className="flex flex-col gap-2">
                      {dropHint?.boardKey === boardKey && dropHint.insertIndex === index && (
                        <div
                          className="h-1 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.55)]"
                          aria-hidden
                        />
                      )}
                      <article
                        draggable
                        onDragStart={(e) => {
                          const payload = JSON.stringify({ taskId: task.id, from: boardKey });
                          e.dataTransfer.setData(DRAG_MIME, payload);
                          e.dataTransfer.setData("text/plain", payload);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDragOverKey(null);
                          setDropHint(null);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          setDragOverKey(boardKey);
                          const rect = e.currentTarget.getBoundingClientRect();
                          const placeAfter = e.clientY > rect.top + rect.height / 2;
                          const insertIndex = placeAfter ? index + 1 : index;
                          setDropHint({ boardKey, insertIndex });
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverKey(null);
                          setDropHint(null);
                          const parsed = readDragPayload(e);
                          if (!parsed) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          const placeAfter = e.clientY > rect.top + rect.height / 2;
                          applyDrop(parsed.taskId, parsed.from, boardKey, index, placeAfter);
                        }}
                        className="relative cursor-grab select-none active:cursor-grabbing rounded-3xl border border-slate-800 bg-slate-950 p-4 pt-5 pr-[5.5rem] shadow-sm shadow-slate-950/20 transition hover:border-slate-600"
                      >
                        <div className="absolute top-3 right-3 z-10 flex gap-1">
                          <button
                            type="button"
                            draggable={false}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditTask({ task, boardKey });
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-transparent text-slate-500 transition hover:border-sky-800/80 hover:bg-sky-950/40 hover:text-sky-200"
                            aria-label={`${task.title} 수정`}
                          >
                            <PencilIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            draggable={false}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              void deleteTask(task.id, boardKey);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-transparent text-slate-500 transition hover:border-rose-900/80 hover:bg-rose-950/40 hover:text-rose-300"
                            aria-label={`${task.title} 삭제`}
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="min-w-0">
                          <h3 className="pr-1 text-lg font-semibold leading-snug">{task.title}</h3>
                          <p className="mt-1 text-sm text-slate-400">{task.content}</p>
                          <p className="mt-3 text-xs text-slate-500">{formatTaskRegisteredDate(task.createdAt)}</p>
                        </div>
                      </article>
                    </div>
                  ))}

                  {board.items.length > 0 &&
                    dropHint?.boardKey === boardKey &&
                    dropHint.insertIndex === board.items.length && (
                      <div
                        className="h-1 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.55)]"
                        aria-hidden
                      />
                    )}

                  {board.items.length > 0 && (
                    <div
                      className="min-h-12 flex-shrink-0 rounded-2xl border border-dashed border-transparent transition-colors hover:border-slate-700/80"
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        e.dataTransfer.dropEffect = "move";
                        setDragOverKey(boardKey);
                        setDropHint({ boardKey, insertIndex: board.items.length });
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverKey(null);
                        setDropHint(null);
                        const parsed = readDragPayload(e);
                        if (!parsed) return;
                        applyDrop(parsed.taskId, parsed.from, boardKey, "end", false);
                      }}
                      aria-hidden
                    />
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {registerOpen && (
        <RegisterTaskModal
          titleId={dialogTitleId}
          onClose={() => setRegisterOpen(false)}
          onSubmit={async (boardKey, title, content) => {
            await addTask(boardKey, title, content);
            setRegisterOpen(false);
          }}
        />
      )}

      {editTask && (
        <EditTaskModal
          titleId={editTitleId}
          task={editTask.task}
          boardKey={editTask.boardKey}
          onClose={() => setEditTask(null)}
          onSave={async (taskId, boardKey, title, content, priority) => {
            await saveEdit(taskId, boardKey, title, content, priority);
            setEditTask(null);
          }}
        />
      )}
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
}

type RegisterTaskModalProps = {
  titleId: string;
  onClose: () => void;
  onSubmit: (boardKey: BoardKey, title: string, content: string) => Promise<void>;
};

function RegisterTaskModal({ titleId, onClose, onSubmit }: RegisterTaskModalProps) {
  const [targetBoard, setTargetBoard] = useState<BoardKey>("LOW");
  const [title, setTitle] = useState("");
  const [content, setcontent] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    setSaving(true);
    try {
      await onSubmit(targetBoard, t, content.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
        aria-label="닫기"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl shadow-black/50">
        <h2 id={titleId} className="text-xl font-semibold text-white">
          새 작업 등록
        </h2>
        <p className="mt-1 text-sm text-slate-400">제목은 필수입니다. 설명은 선택입니다.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="kanban-task-title" className="block text-sm font-medium text-slate-300">
              제목
            </label>
            <input
              id="kanban-task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 placeholder:text-slate-600 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
              placeholder="예: API 연동"
              autoFocus
              required
            />
          </div>
          <div>
            <label htmlFor="kanban-task-desc" className="block text-sm font-medium text-slate-300">
              설명
            </label>
            <textarea
              id="kanban-task-desc"
              value={content}
              onChange={(e) => setcontent(e.target.value)}
              rows={3}
              className="mt-1.5 w-full resize-none rounded-2xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 placeholder:text-slate-600 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
              placeholder="상세 내용 (선택)"
            />
          </div>
          <div>
            <label htmlFor="kanban-task-column" className="block text-sm font-medium text-slate-300">
              넣을 열
            </label>
            <select
              id="kanban-task-column"
              value={targetBoard}
              onChange={(e) => setTargetBoard(e.target.value as BoardKey)}
              className="mt-1.5 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
            >
              <option value="LOW">할 일</option>
              <option value="MEDIUM">진행 중</option>
              <option value="HIGH">완료</option>
            </select>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-slate-600 bg-transparent px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-800"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full border border-emerald-600/80 bg-emerald-950/50 px-4 py-2 text-sm font-medium text-emerald-100 transition hover:border-emerald-500 hover:bg-emerald-900/40 disabled:opacity-50"
            >
              {saving ? "등록 중…" : "등록"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

type EditTaskModalProps = {
  titleId: string;
  task: KanbanBoardItem;
  boardKey: BoardKey;
  onClose: () => void;
  onSave: (
    taskId: string,
    boardKey: BoardKey,
    title: string,
    content: string,
    priority: BoardKey,
  ) => Promise<void>;
};

function EditTaskModal({ titleId, task, boardKey, onClose, onSave }: EditTaskModalProps) {
  const [title, setTitle] = useState(task.title);
  const [content, setcontent] = useState(task.content);
  const [priority, setpriority] = useState<BoardKey>(boardKey);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    setSaving(true);
    try {
      await onSave(task.id, boardKey, t, content.trim(), priority);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
        aria-label="닫기"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl shadow-black/50">
        <h2 id={titleId} className="text-xl font-semibold text-white">
          작업 수정
        </h2>
        <p className="mt-1 text-sm text-slate-400">제목·설명·열을 수정할 수 있습니다.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="kanban-edit-title" className="block text-sm font-medium text-slate-300">
              제목
            </label>
            <input
              id="kanban-edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 placeholder:text-slate-600 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/40"
              required
            />
          </div>
          <div>
            <label htmlFor="kanban-edit-desc" className="block text-sm font-medium text-slate-300">
              설명
            </label>
            <textarea
              id="kanban-edit-desc"
              value={content}
              onChange={(e) => setcontent(e.target.value)}
              rows={3}
              className="mt-1.5 w-full resize-none rounded-2xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 placeholder:text-slate-600 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/40"
              placeholder="상세 내용 (선택)"
            />
          </div>
          <div>
            <label htmlFor="kanban-edit-column" className="block text-sm font-medium text-slate-300">
              열
            </label>
            <select
              id="kanban-edit-column"
              value={priority}
              onChange={(e) => setpriority(e.target.value as BoardKey)}
              className="mt-1.5 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/40"
            >
              <option value="LOW">할 일</option>
              <option value="MEDIUM">진행 중</option>
              <option value="HIGH">완료</option>
            </select>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-slate-600 bg-transparent px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-800"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full border border-sky-600/80 bg-sky-950/50 px-4 py-2 text-sm font-medium text-sky-100 transition hover:border-sky-500 hover:bg-sky-900/40 disabled:opacity-50"
            >
              {saving ? "저장 중…" : "저장"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

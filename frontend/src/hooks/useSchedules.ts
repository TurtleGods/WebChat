import { useEffect, useState } from "react";
import { deleteSchedule, getSchedules } from "../api";
import type { Schedule } from "../types";

export function useSchedules() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function loadSchedules() {
    const items = await getSchedules();
    setSchedules(items);
  }

  useEffect(() => {
    loadSchedules().catch((err: Error) => setError(err.message));
  }, []);

  async function handleDelete(id: number) {
    setDeletingId(id);
    setError("");
    try {
      await deleteSchedule(id);
      setSchedules((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "刪除 schedule 失敗");
    } finally {
      setDeletingId(null);
    }
  }

  return { schedules, setSchedules, deletingId, error, setError, loadSchedules, handleDelete };
}

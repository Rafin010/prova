import { Download } from "lucide-react";
import { api } from "../lib/api";
import { useToast } from "./Toast";

export function ExportButton({ taskId }: { taskId: string }) {
  const { toast } = useToast();
  const download = async () => {
    try {
      const res = await fetch(api.exportTaskUrl(taskId));
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `prova-task-${taskId}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Task export failed");
    }
  };
  return (
    <button onClick={download} className="btn-ghost">
      <Download size={15} />
      Export JSON
    </button>
  );
}

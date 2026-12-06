import { useState } from "react";
import type { UploadHistoryItem } from "../../types/upload";
import { formatWeekRange } from "../dashboard/utils";

interface UploadHistoryProps {
  items: UploadHistoryItem[];
  /** Admins only: remove an upload and its weeks. Omit to hide the Undo column. */
  onUndo?: (item: UploadHistoryItem) => Promise<void>;
}

function formatUploadedAt(timestamp: string): string {
  return new Date(timestamp).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

function weeksCovered(item: UploadHistoryItem): string {
  if (!item.first_week || !item.last_week) return "All weeks replaced by later uploads";
  return formatWeekRange(item.first_week, item.last_week);
}

function UndoCell({ item, onUndo }: { item: UploadHistoryItem; onUndo: (item: UploadHistoryItem) => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onUndo(item);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong.");
      setBusy(false);
      setConfirming(false);
    }
  };

  if (!confirming) {
    return (
      <>
        <button
          type="button"
          className="link-button danger"
          aria-label={`Undo upload ${item.filename}`}
          onClick={() => setConfirming(true)}
        >
          Undo
        </button>
        {error && (
          <div className="muted" role="alert">
            {error}
          </div>
        )}
      </>
    );
  }
  const weeks = `${item.weeks_kept} week${item.weeks_kept === 1 ? "" : "s"}`;
  return (
    <div className="undo-confirm">
      <span>Remove {weeks} from the dashboard?</span>
      <button type="button" className="danger-button" disabled={busy} onClick={() => void confirm()}>
        {busy ? "Removing…" : "Remove"}
      </button>
      <button type="button" className="link-button" disabled={busy} onClick={() => setConfirming(false)}>
        Cancel
      </button>
    </div>
  );
}

function UploadHistory({ items, onUndo }: UploadHistoryProps) {
  if (items.length === 0) {
    return <p className="chart-empty">No files have been uploaded yet.</p>;
  }

  return (
    <div className="table-scroll">
      <table className="office-table">
        <thead>
          <tr>
            <th>File</th>
            <th>Office</th>
            <th>Weeks covered</th>
            <th className="num">Weeks</th>
            <th>Uploaded</th>
            <th>By</th>
            {onUndo && (
              <th>
                <span className="visually-hidden">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.upload_batch_id}>
              <td>{item.filename}</td>
              <td>{item.office}</td>
              <td>{weeksCovered(item)}</td>
              <td className="num">
                {item.weeks_kept}
                {item.weeks_kept < item.row_count && (
                  <span className="muted"> of {item.row_count} (rest replaced)</span>
                )}
              </td>
              <td className="nowrap">{formatUploadedAt(item.uploaded_at)}</td>
              <td>{item.uploaded_by ?? <span className="muted">Unknown</span>}</td>
              {onUndo && (
                <td className="nowrap">
                  <UndoCell item={item} onUndo={onUndo} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default UploadHistory;

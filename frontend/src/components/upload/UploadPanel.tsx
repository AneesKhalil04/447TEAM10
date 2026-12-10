import { useEffect, useRef, useState, type FormEvent } from "react";
import { fetchDataSources, uploadFile } from "../../api/uploads";
import type { DataSource, UploadOutcome } from "../../types/upload";
import { formatFullDate, formatWeekRange } from "../dashboard/utils";
import "./UploadPanel.css";

interface UploadPanelProps {
  onUploaded: () => void;
  loadDataSources?: (signal?: AbortSignal) => Promise<DataSource[]>;
  sendFile?: (file: File, dataSourceId: number, replace?: boolean) => Promise<UploadOutcome>;
}

/** What happened to one chosen file. Each file is saved or rejected on its own. */
interface FileResult {
  file: File;
  outcome: UploadOutcome | null;
  error: string | null;
}

function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : "Something went wrong.";
}

function UploadPanel({ onUploaded, loadDataSources = fetchDataSources, sendFile = uploadFile }: UploadPanelProps) {
  const [sources, setSources] = useState<DataSource[]>([]);
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<FileResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    loadDataSources(controller.signal)
      .then((list) => {
        setSources(list);
        setSourceId(list[0]?.id ?? null);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(reason));
      });
    return () => controller.abort();
  }, [loadDataSources]);

  const sendOne = async (file: File, id: number, replace: boolean): Promise<FileResult> => {
    try {
      return { file, outcome: await sendFile(file, id, replace), error: null };
    } catch (reason) {
      return { file, outcome: null, error: errorMessage(reason) };
    }
  };

  // Files go up one at a time so their results come back in the order they were chosen.
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (files.length === 0 || sourceId === null) return;
    setBusy(true);
    setError(null);
    setResults([]);
    const done: FileResult[] = [];
    for (const file of files) {
      done.push(await sendOne(file, sourceId, false));
      setResults([...done]);
    }
    setFiles([]);
    if (fileInput.current) fileInput.current.value = "";
    setBusy(false);
    if (done.some((result) => result.outcome?.kind === "saved")) onUploaded();
  };

  const replace = async (index: number) => {
    const target = results[index];
    if (!target || sourceId === null) return;
    setBusy(true);
    const next = await sendOne(target.file, sourceId, true);
    setResults((current) => current.map((result, i) => (i === index ? next : result)));
    setBusy(false);
    if (next.outcome?.kind === "saved") onUploaded();
  };

  const cancel = (index: number) => setResults((current) => current.filter((_, i) => i !== index));

  const several = results.length > 1;
  const savedCount = results.filter((result) => result.outcome?.kind === "saved").length;

  return (
    <section className="dash-card upload-panel" aria-labelledby="upload-title">
      <div className="card-title" id="upload-title">
        Upload files
      </div>
      <div className="card-note">
        CSV or Excel (.xlsx), up to 5 MB each. You can choose several files at once. If any row in a file has a problem,
        nothing from that file is saved; the other files are still saved.
      </div>

      <form className="upload-form" onSubmit={(event) => void submit(event)}>
        {sources.length > 1 && (
          <div className="field">
            <label htmlFor="upload-source">Data source</label>
            <select id="upload-source" value={sourceId ?? ""} onChange={(e) => setSourceId(Number(e.target.value))}>
              {sources.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.office} &middot; {source.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {sources.length === 1 && (
          <p className="upload-source-name">
            Uploading to <strong>{sources[0].office}</strong> &middot; {sources[0].name}
          </p>
        )}
        <div className="field">
          <label htmlFor="upload-file">File</label>
          <input
            id="upload-file"
            ref={fileInput}
            type="file"
            accept=".csv,.xlsx"
            multiple
            onChange={(e) => {
              setFiles(Array.from(e.target.files ?? []));
              setResults([]);
              setError(null);
            }}
          />
        </div>
        <button type="submit" className="primary-button" disabled={files.length === 0 || sourceId === null || busy}>
          {busy ? "Uploading…" : files.length > 1 ? `Upload ${files.length} files` : "Upload"}
        </button>
      </form>

      {error && (
        <div className="dash-alert" role="alert">
          {error}
        </div>
      )}

      {several && !busy && (
        <p className="upload-batch-summary" role="status">
          {savedCount} of {results.length} files saved.
        </p>
      )}

      {results.map((result, index) => (
        <FileResultView
          key={`${index}-${result.file.name}`}
          result={result}
          showName={several}
          busy={busy}
          onReplace={() => void replace(index)}
          onCancel={() => cancel(index)}
        />
      ))}
    </section>
  );
}

interface FileResultViewProps {
  result: FileResult;
  showName: boolean;
  busy: boolean;
  onReplace: () => void;
  onCancel: () => void;
}

function FileResultView({ result, showName, busy, onReplace, onCancel }: FileResultViewProps) {
  const { outcome } = result;
  const name = showName ? <strong className="upload-file-name">{result.file.name}: </strong> : null;

  if (result.error) {
    return (
      <div className="dash-alert" role="alert">
        {name}
        {result.error}
      </div>
    );
  }

  if (outcome?.kind === "saved") {
    return (
      <div className="upload-result upload-success" role="status">
        Saved {outcome.result.row_count} week
        {outcome.result.row_count === 1 ? "" : "s"} from <strong>{outcome.result.filename}</strong> (
        {formatWeekRange(outcome.result.first_week, outcome.result.last_week)})
        {outcome.result.replaced_rows > 0 && `, replacing ${outcome.result.replaced_rows} earlier week(s)`}.
      </div>
    );
  }

  if (outcome?.kind === "invalid") {
    return (
      <div className="upload-result" role="alert">
        <p className="upload-result-title">
          {name}
          {outcome.message}
        </p>
        <table className="office-table upload-errors">
          <thead>
            <tr>
              <th className="num">Row</th>
              <th>Column</th>
              <th>Problem</th>
            </tr>
          </thead>
          <tbody>
            {outcome.errors.map((rowError, index) => (
              <tr key={index}>
                <td className="num">{rowError.row}</td>
                <td>{rowError.column ?? "—"}</td>
                <td>{rowError.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (outcome?.kind === "conflict") {
    return (
      <div className="upload-result" role="alert">
        <p className="upload-result-title">
          {name}
          You already uploaded some of these weeks. Replace them?
        </p>
        <ul className="upload-conflicts">
          {outcome.conflicts.map((conflict) => (
            <li key={`${conflict.upload_batch_id}-${conflict.service ?? ""}`}>
              {conflict.weeks.map(formatFullDate).join(", ")} from <strong>{conflict.filename}</strong>
              {conflict.service && ` (${conflict.service})`}
            </li>
          ))}
        </ul>
        <p className="card-note">Only these weeks are replaced. Other weeks from earlier uploads are kept.</p>
        <div className="upload-actions">
          <button type="button" className="primary-button" disabled={busy} onClick={onReplace}>
            {busy ? "Replacing…" : "Replace these weeks"}
          </button>
          <button type="button" className="reset-button" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return null;
}

export default UploadPanel;

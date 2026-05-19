import { FormEvent, KeyboardEvent } from "react";

interface Props {
  value: string;
  loading: boolean;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function Composer({ value, loading, onChange, onSubmit }: Props) {
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <form className="composer" onSubmit={onSubmit}>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="例如：幫我規劃下週的讀書 schedule，或查明天下午有沒有預約..."
        rows={4}
      />
      <button className="primary-button" type="submit" disabled={loading || !value.trim()}>
        {loading ? "回覆中..." : "送出"}
      </button>
    </form>
  );
}

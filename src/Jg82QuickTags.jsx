import { useState } from 'react';
import { Trash2 } from 'lucide-react';

export default function Jg82QuickTags({ tags, onSave, onClose }) {
  const [draft, setDraft] = useState(() => tags.map((text, index) => ({ id: index, text })));
  const [nextId, setNextId] = useState(tags.length);
  const [error, setError] = useState('');
  const previewTags = draft.map(row => row.text.trim()).filter(Boolean);
  function move(index, target) {
    setDraft(rows => {
      const reordered = [...rows];
      const [item] = reordered.splice(index, 1);
      reordered.splice(target, 0, item);
      return reordered;
    });
  }

  return (
    <form className="jg82-tag-manager" aria-label="管理標籤" onSubmit={event => {
      event.preventDefault();
      if (new Set(previewTags).size !== previewTags.length) {
        setError('有重複的標籤名稱，請先修改。');
        return;
      }
      try {
        onSave(previewTags);
      } catch {
        setError('此瀏覽器目前無法儲存標籤，編輯內容仍保留。');
      }
    }}>
      <div className="jg82-teacher-content">
      <div className="jg82-tag-manager-heading">
        <h3>快速標籤</h3>
        <button type="button" onClick={() => {
          setDraft(rows => [...rows, { id: nextId, text: '' }]);
          setNextId(id => id + 1);
        }}>新增標籤</button>
      </div>
      <div className="jg82-tag-manager-list">
        {draft.map((row, index) => (
          <div className="jg82-tag-manager-row" key={row.id}>
            <input aria-label={`標籤 ${index + 1}`} value={row.text} onChange={event => {
              setError('');
              setDraft(rows => rows.map(item => item.id === row.id ? { ...item, text: event.target.value } : item));
            }} />
            <select className="jg82-tag-position" aria-label={`移動標籤 ${index + 1}`}
              value={index} onChange={event => move(index, Number(event.target.value))}>
              {draft.map((item, position) => (
                <option key={item.id} value={position}>{position + 1}</option>
              ))}
            </select>
            <button type="button" className="jg82-tag-remove"
              aria-label={row.text.trim() ? `移除「${row.text.trim()}」` : `移除第 ${index + 1} 個標籤`}
              onClick={() => {
                setError('');
                setDraft(rows => rows.filter(item => item.id !== row.id));
              }}>
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <h3 className="jg82-tag-preview-title">標籤即時預覽</h3>
      <div className="jg82-tag-preview" role="group" aria-label="快速標籤預覽">
        {previewTags.map((tag, index) => <span key={index}>{tag}</span>)}
      </div>
      </div>
      <div className="jg82-teacher-footer">
        <button type="button" onClick={onClose}>取消</button>
        <button type="submit">儲存標籤</button>
      </div>
    </form>
  );
}

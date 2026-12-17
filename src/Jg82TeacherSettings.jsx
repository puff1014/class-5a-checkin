import { useEffect, useRef, useState } from 'react';
import { ListChecks, Settings, Tags, X } from 'lucide-react';
import Jg82QuickTags from './Jg82QuickTags';
import { isRoutineEffectiveDate, todayRoutineDate, parseRoutineNames, routineNamesOn } from './jg82RoutineSettings';

export default function Jg82TeacherSettings({
  tags, routineHistory, earliestDate, showRoutines, routineUnavailable, onSaveTags, onSaveRoutines, onClose,
}) {
  const dialog = useRef(null);
  const [section, setSection] = useState('tags');
  const [minDate, setMinDate] = useState(earliestDate);
  const [effectiveDate, setEffectiveDate] = useState(earliestDate);
  const [editedNames, setEditedNames] = useState({});
  const validDate = isRoutineEffectiveDate(effectiveDate, minDate);
  const draft = routineNamesOn(routineHistory, validDate ? effectiveDate : minDate)
    .map((name, index) => editedNames[index] ?? name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => { if (node.open) node.close(); };
  }, []);

  async function saveRoutines(event) {
    event.preventDefault();
    if (saving || routineUnavailable) return;
    const earliest = todayRoutineDate();
    if (!isRoutineEffectiveDate(effectiveDate, earliest)) {
      setMinDate(earliest);
      setError('請選擇台灣時間今天或之後的生效日期。');
      return;
    }
    const names = parseRoutineNames(draft);
    if (!names) {
      setError('請填寫三個不同的名稱，每個名稱最多 40 字。');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSaveRoutines(effectiveDate, names);
      onClose();
    } catch (err) {
      if (err.code === 'routine-settings-date-changed') {
        setMinDate(todayRoutineDate());
        setError('請重新選擇台灣時間今天或之後的生效日期。');
      } else if (err.code === 'routine-settings-checked-in') {
        setError('這一天已有打卡或教師登記。請改選尚未打卡的日期。');
      } else if (err.code === 'routine-settings-conflict') {
        setError('其他裝置剛更新常規名稱。請關閉後重新開啟設定，再確認要修改的內容。');
      } else {
        setError('常規名稱未能儲存。已保留輸入內容，請確認網路後重試。');
      }
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className="jg82-teacher-dialog" aria-labelledby="jg82-settings-title"
      onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}>
      <div className="jg82-teacher-heading">
        <h2 id="jg82-settings-title"><Settings size={27} /> 教師設定</h2>
        <button type="button" aria-label="關閉" disabled={saving} onClick={onClose}><X size={24} /></button>
      </div>
      <div className="jg82-teacher-tabs" role="group" aria-label="教師設定分類">
        <button type="button" aria-pressed={section === 'tags'} disabled={saving} onClick={() => setSection('tags')}>
          <Tags size={22} /> 管理標籤
        </button>
        {showRoutines && (
          <button type="button" aria-pressed={section === 'routines'} disabled={saving} onClick={() => setSection('routines')}>
            <ListChecks size={22} /> 自主常規設定
          </button>
        )}
      </div>
      <div hidden={section !== 'tags'}>
        <Jg82QuickTags tags={tags} onSave={onSaveTags} onClose={onClose} />
      </div>
      <form hidden={section !== 'routines'} onSubmit={saveRoutines}>
        <div className="jg82-teacher-content">
          <h3>自主常規項目</h3>
          <label className="jg82-routine-date">
            <span>生效日期</span>
            <input type="date" required min={minDate} value={effectiveDate}
              disabled={saving || routineUnavailable} onChange={event => {
                setEffectiveDate(event.target.value);
                setError('');
              }} />
          </label>
          <p className="jg82-routine-effective">今天尚未有人打卡時即可生效，也可以選之後的日期。生效前的紀錄保留原名稱。</p>
          <div className="jg82-routine-fields">
            {draft.map((name, index) => (
              <label key={index}>
                <span>{index + 1}</span>
                <input aria-label={`自主常規 ${index + 1}`} value={name} maxLength={40}
                  disabled={saving || routineUnavailable} onChange={event => {
                    const value = event.target.value;
                    setError('');
                    setEditedNames(current => ({ ...current, [index]: value }));
                  }} />
              </label>
            ))}
          </div>
          {routineUnavailable && <p role="status">常規設定尚未載入，請等候連線後重新開啟設定。</p>}
          {error && <p role="alert">{error}</p>}
        </div>
        <div className="jg82-teacher-footer">
          <button type="button" disabled={saving} onClick={onClose}>取消</button>
          <button type="submit" disabled={saving || routineUnavailable || !validDate}>{saving ? '儲存中…' : '儲存常規'}</button>
        </div>
      </form>
    </dialog>
  );
}

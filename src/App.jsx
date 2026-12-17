import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirestore, collection, onSnapshot, doc, setDoc, serverTimestamp, getDocs, runTransaction, writeBatch, deleteField } from 'firebase/firestore';
import { Ship, ScrollText, ChevronLeft, ChevronRight, XCircle, Clock, UserCheck, Plus, Minus, Trash2, LayoutDashboard, Calendar, Trophy, XOctagon, CheckCircle2, Smile, Lock, Unlock, ArrowUp, ArrowDown, Printer, UserMinus, Type, GripVertical, Edit3, AlertTriangle, History, CalendarDays, Anchor, X, Megaphone, BellRing, Cloud, Sun, Zap, Leaf, CheckCircle, ArrowLeft, BatteryFull, BatteryLow, Frown, Radar, DownloadCloud, Settings } from 'lucide-react';

import OriginalPrintReport from './OriginalPrintReport';
import './jg82Header.css';
import Jg82TeacherSettings from './Jg82TeacherSettings';
import Jg82Sailboat from './Jg82Sailboat';
import { JG82_ROUTINE_YEAR, hasRoutineDayRecords, isRoutineEffectiveDate, routineNamesOn, routineTasksOn, sameRoutineNames, todayRoutineDate } from './jg82RoutineSettings';
import Jg82HeaderLinks from './Jg82HeaderLinks';
import Jg82BroadcastEditor, { Jg82BroadcastNotice } from './Jg82Broadcast';

const APP_VERSION = "V22.0.5_Sync_Fixed_Edition";
const site = import.meta.env.VITE_CLASS_SITE ?? 'original';
if (!['original', 'jg83'].includes(site)) {
  throw new Error('VITE_CLASS_SITE 必須為 original 或 jg83。');
}
const isJg83 = site === 'jg83';
const jg83FirebaseConfig = {
  apiKey: 'AIzaSyDaiJ-7Bba71uX7X32QikzmFiGkx3Fl6gY',
  authDomain: 'class-jg83-homework.firebaseapp.com',
  projectId: 'class-jg83-homework',
  storageBucket: 'class-jg83-homework.firebasestorage.app',
  messagingSenderId: '449681139814',
  appId: '1:449681139814:web:34212f0eda13cb686ea5a7'
};

const jg83TeacherUid = 'UXLnpfSB1tP1lq9GZzDnmnIm1873';

function isTeacher(user) {
  return Boolean(user && !user.isAnonymous && (!isJg83 || user.uid === jg83TeacherUid));
}

const firebaseConfig = isJg83 ? jg83FirebaseConfig : { apiKey: "AIzaSyArwz6gPeW9lNq_8LOfnKYwZmkRN-Wgtb8", authDomain: "class-5a-app.firebaseapp.com", projectId: "class-5a-app", storageBucket: "class-5a-app.firebasestorage.app", messagingSenderId: "828328241350", appId: "1:828328241350:web:5d39d529209f87a2540fc7" };
const ORIGINAL_STUDENTS = isJg83 ? [] : [{"id": "1", "name": "陳O佑"}, {"id": "2", "name": "徐O綸"}, {"id": "3", "name": "蕭O群"}, {"id": "4", "name": "吳O晏"}, {"id": "5", "name": "呂O蔚"}, {"id": "6", "name": "吳O昇"}, {"id": "7", "name": "翁O儀"}, {"id": "8", "name": "鄭O妍"}, {"id": "9", "name": "周O涵"}, {"id": "10", "name": "李O妤"}];
const ORIGINAL_SPECIAL_IDS = ['5', '7', '8'];
const JG83_GRADE_FIVE_ARRIVAL_IDS = ['2', '5', '6'];
const EMPTY_ROUTINE_HISTORY = {};
const jg82RoutineDocument = db => doc(db, 'broadcasts', 'jg82-routine-settings');
const routineTasksFor = (year, history, date) => {
  if (isJg83) return [];
  return routineTasksOn(year === JG82_ROUTINE_YEAR ? history : EMPTY_ROUTINE_HISTORY, date);
};
const HOMEWORK_ID_START_DATE = '2026-11-07';
const createHomeworkId = () => crypto.randomUUID();
const isNewHomeworkDate = (dateKey) => dateKey >= HOMEWORK_ID_START_DATE;
const taskText = (task) => typeof task === 'string' ? task.trim() : (task?.text || '').trim();
const taskKey = (task) => typeof task === 'object' && task?.id ? task.id : taskText(task);
const taskKeys = (task) => [taskKey(task), ...(task?.legacyText ? [task.legacyText.trim()] : [])];
const taskManualStatus = (data, task) => {
  for (const key of taskKeys(task)) if (data?.manualTasks?.[key]) return data.manualTasks[key];
  return null;
};
const taskCompleted = (data, task) => { const keys=taskKeys(task); if (Object.prototype.hasOwnProperty.call(data?.completedTasks || {}, keys[0])) return data.completedTasks[keys[0]] === true; return keys.slice(1).some(key => data?.completedTasks?.[key] === true); };

const JG83_GRADE_FIVE_QUICK_TAGS = ['數習', '國習', '數八格', '國隨', '作文'];
const ORIGINAL_QUICK_TAGS = ["預習數課", "數習", "數日記", "背成+小", "聯絡簿", "國甲", "國乙", "國丙", "國卷", "默寫", "國習", "國隨", "作文", "閱讀B", "念課文*3+解釋*3", "閱讀(  )分+3C(  )分"];
const JG82_QUICK_TAGS_KEY = 'jg82-quick-tags';

function loadJg82QuickTags() {
  if (!isJg83) {
    try {
      const tags = JSON.parse(localStorage.getItem(JG82_QUICK_TAGS_KEY));
      if (Array.isArray(tags) && tags.every(tag => typeof tag === 'string' && tag.trim())) {
        return [...new Set(tags.map(tag => tag.trim()))];
      }
    } catch {
      return ORIGINAL_QUICK_TAGS;
    }
  }
  return ORIGINAL_QUICK_TAGS;
}

const formatDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const maskName = (n) => n ? n[0] + "O" + (n[2] || "") : "";
const getCurrentAcademicYear = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return month >= 8 ? String(year - 1911) : String(year - 1911 - 1);
};
const getMoodEmoji = (quadrant) => {
    if(quadrant === 'red') return '⚡';
    if(quadrant === 'yellow') return '☀️';
    if(quadrant === 'blue') return '🌧️';
    if(quadrant === 'green') return '🍃';
    return '';
};

// --- 心情氣象站組件 ---
const MoodStation = ({ student, onSave, onComplete, onClose }) => {
  const [step, setStep] = useState(1);
  const [selectedQuadrant, setSelectedQuadrant] = useState(null);
  const [selectedWord, setSelectedWord] = useState('');
  const [moodSaving, setMoodSaving] = useState(false);
  const [moodError, setMoodError] = useState('');
  const [dailyGuide, setDailyGuide] = useState('');

  const moodData = {
    red: {
      id: 'red',
      power: <BatteryFull className="w-12 h-12" />,
      mood: <Frown className="w-12 h-12" />,
      title: '高電力 / 起伏心情',
      description: '腦袋轉個不停，身體感覺緊繃',
      icon: <Zap className="w-20 h-20" />,
      words: [
        '暴怒\nEnraged', '驚慌失措\nPanicked', '備感壓力\nStressful', '緊張不安\nJittery', '震驚\nShocked',
        '憤怒\nLivid', '氣沖沖\nFurious', '沮喪\nFrustrated', '神經緊繃\nTense', '錯愕\nStunned',
        '火冒三丈\nFuming', '受到驚嚇\nAnxious', '生氣\nAngry', '緊張\nNervous', '坐立難安\nRestless',
        '焦慮\nAnxious', '憂慮不安\nApprehensive', '擔心\nWorried', '被激怒\nIrritated', '被惹惱\nAnnoyed',
        '反感\nRepulsed', '困擾\nTroubled', '在意\nConcerned', '忐忑不安\nUneasy', '不太高興\nPeeved'
      ],
      guides: [ '閉上眼，慢慢從 5 倒數到 1。', '把手握緊再放鬆，感受壓力的釋放。', '慢慢喝一口水，讓大腦冷卻一下。', '用力聳起肩膀，然後瞬間放掉。', '深呼吸一次，感覺緊繃隨著吐氣慢慢散開。' ],
      color: 'bg-red-500', hover: 'hover:bg-red-600', text: 'text-white'
    },
    yellow: {
      id: 'yellow',
      power: <BatteryFull className="w-12 h-12" />,
      mood: <Smile className="w-12 h-12" />,
      title: '高電力 / 陽光心情',
      description: '充滿動力、躍躍欲試',
      icon: <Sun className="w-20 h-20" />,
      words: [
        '驚喜\nSurprised', '振奮\nUpbeat', '歡慶\nFestive', '心花怒放\nExhilarated', '欣喜若狂\nEcstatic',
        '亢奮\nHyper', '愉悅\nCheerful', '有動力\nMotivated', '受到啟發\nInspired', '興高采烈\nElated',
        '精力充沛\nEnergized', '生氣勃勃\nLively', '興奮\nExcited', '樂觀\nOptimistic', '熱情洋溢\nEnthusiastic',
        '開心\nPleased', '集中\nFocused', '快樂\nHappy', '驕傲\nProud', '興奮激動\nThrilled',
        '令人愉悅\nPleasant', '欣喜\nJoyful', '有希望\nHopeful', '好玩\nPlayful', '幸福\nBlissful'
      ],
      guides: [ '帶著這份電力，挑戰今天的目標。', '在心裡對自己說：我今天可以做得很棒！', '輕輕握一下拳頭，感受體內飽滿的行動力。', '挺起胸膛，感受身體充滿前進的動力。', '將這份活力轉化為專注，迎接今日挑戰。' ],
      color: 'bg-yellow-400', hover: 'hover:bg-yellow-500', text: 'text-white'
    },
    blue: {
      id: 'blue',
      power: <BatteryLow className="w-12 h-12" />,
      mood: <Frown className="w-12 h-12" />,
      title: '低電力 / 起伏心情',
      description: '電力較低、悶悶的',
      icon: <Cloud className="w-20 h-20" />,
      words: [
        '厭惡\nDisgusted', '死氣沉沉\nGlum', '失望\nDisappointed', '低落\nDown', '提不起勁\nApathetic',
        '悲觀\nPessimistic', '鬱鬱寡歡\nMorose', '洩氣\nDiscouraged', '難過\nSad', '無聊\nBored',
        '疏離\nAlienated', '悲慘\nMiserable', '孤單\nLonely', '沮喪\nDisheartened', '疲累\nTired',
        '意志消沉\nDespondent', '抑鬱\nDepressed', '悶悶不樂\nSullen', '精疲力竭\nExhausted', '疲勞\nFatigued',
        '絕望\nDespairing', '無望\nHopeless', '孤寂\nDesolate', '疲憊不堪\nSpent', '枯竭\nDrained'
      ],
      guides: [ '站起來稍微伸展一下，讓電力回升。', '挺起胸膛，做一個大大的深呼吸。', '慢慢轉動一下脖子，釋放僵硬感。', '先完成一件最簡單的小事，找回節奏。', '雙手互搓 5 秒，感受手心的溫暖。' ],
      color: 'bg-blue-500', hover: 'hover:bg-blue-600', text: 'text-white'
    },
    green: {
      id: 'green',
      power: <BatteryLow className="w-12 h-12" />,
      mood: <Smile className="w-12 h-12" />,
      title: '低電力 / 陽光心情',
      description: '心情平穩、安靜放鬆',
      icon: <Leaf className="w-20 h-20" />,
      words: [
        '自在\nAt Ease', '隨和\nEasygoing', '知足\nContent', '充滿愛\nLoving', '心滿意足\nFulfilled',
        '平靜\nCalm', '安全\nSecure', '滿意\nSatisfied', '滿懷感激\nGrateful', '感動\nTouched',
        '放鬆\nRelaxed', '冷靜\nChill', '寧靜\nRestful', '有福氣\nBlessed', '平衡\nBalanced',
        '柔和\nMellow', '沉思\nThoughtful', '平和\nPeaceful', '舒服\nComfortable', '無憂無慮\nCarefree',
        '昏昏欲睡\nSleepy', '安於現狀\nComplacent', '恬淡平靜\nTranquil', '舒適\nCozy', '安詳\nSerene'
      ],
      guides: [ '雙手平放桌面，感受掌心的穩定。', '調整坐姿，讓身體感覺更紮實。', '閉上眼，給自己數三下深呼吸的時間。', '整理一下桌面，讓思緒跟著變整齊。', '用平穩的節奏，開啟今日的任務。' ],
      color: 'bg-green-500', hover: 'hover:bg-green-600', text: 'text-white'
    }
  };

  const completeRef = useRef(onComplete);

  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (step !== 3) return;
    const timer = setTimeout(() => completeRef.current(), 5000);
    return () => clearTimeout(timer);
  }, [step]);

  const selectQuadrant = (q) => {
    setSelectedQuadrant(q);
    const day = new Date().getDate();
    const guideIndex = day % q.guides.length;
    setDailyGuide(q.guides[guideIndex]);
    setStep(2);
  };

  const selectWord = async (word) => {
    if (moodSaving || !selectedQuadrant) return;
    setMoodSaving(true);
    setMoodError('');
    try {
      await onSave?.({ quadrant: selectedQuadrant.id, word });
      setSelectedWord(word);
      setStep(3);
    } catch {
      setMoodError('心情尚未儲存，請確認打卡時段及連線後再試一次。');
    } finally {
      setMoodSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100000] bg-slate-50 flex flex-col items-center justify-center p-8 font-sans select-none overflow-hidden text-slate-900 animate-in fade-in zoom-in duration-300">
      <button onClick={onClose} className="absolute top-8 right-8 p-4 text-slate-400 hover:text-slate-600 bg-slate-200 rounded-full transition-colors z-50 shadow-sm hover:shadow-md"><X size={32}/></button>
      
      <div className="text-center mb-8 shrink-0">
        <h1 className="text-6xl font-black text-slate-800 tracking-tighter mb-4">心情氣象站</h1>
        <p className="text-3xl text-slate-500 font-bold uppercase tracking-widest">
          {step === 1 && `Step 1: ${maskName(student.name)}，選擇當前電力與心情`}
          {step === 2 && `Step 2: ${maskName(student.name)}，點選心情詞彙`}
          {step === 3 && "Step 3: 打卡成功！即將自動進入任務確認..."}
        </p>
      </div>

      <div className="w-full max-w-7xl aspect-[16/9] relative flex flex-col">
        {step === 1 && (
          <div className="grid grid-cols-2 gap-8 h-full">
            {Object.values(moodData).map((q) => (
              <button key={q.id} onClick={() => selectQuadrant(q)} className={`${q.color} ${q.hover} rounded-[3rem] p-12 flex flex-col items-center justify-center transition-all active:scale-95 shadow-2xl group border-b-[16px] border-black/10 relative overflow-hidden`}>
                <div className="flex items-center gap-6 mb-6">
                  <div className="bg-white/20 p-4 rounded-2xl backdrop-blur-sm text-white flex items-center gap-3">{q.power}</div>
                  <div className="bg-white/20 p-4 rounded-2xl backdrop-blur-sm text-white">{q.mood}</div>
                </div>
                <div className={`${q.text} mb-6 transform group-hover:scale-110 transition-transform duration-300`}>{q.icon}</div>
                <p className={`text-3xl ${q.text} opacity-90 font-black tracking-tight uppercase`}>{q.description}</p>
              </button>
            ))}
          </div>
        )}

        {step === 2 && selectedQuadrant && (
          <div className={`h-full rounded-[3.5rem] ${selectedQuadrant.color} p-6 shadow-2xl flex flex-col animate-in fade-in zoom-in duration-300 border-b-[20px] border-black/10 overflow-hidden`}>
            <div className="flex justify-between items-center mb-3 shrink-0 px-2">
              <button onClick={() => setStep(1)} className="flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white px-6 py-2.5 rounded-full text-2xl font-black transition-all active:scale-90 shadow-md">
                <ArrowLeft size={28} /> 返回
              </button>
              <h2 className="text-4xl font-black text-white tracking-tighter">哪一個詞彙最像現在的你？</h2>
              <div className="w-24"></div>
            </div>
            {moodError && <p role="alert" className="text-center text-xl font-bold text-white">{moodError}</p>}
            <div className="grid grid-cols-5 grid-rows-5 gap-3 flex-1 w-full min-h-0">
              {selectedQuadrant.words.map((word) => {
                const [zh, en] = word.split('\n');
                return (
                  <button
                    key={word}
                    disabled={moodSaving}
                    onClick={() => selectWord(word)}
                    className="bg-white/15 hover:bg-white/35 border-2 border-white/30 text-white rounded-2xl p-1 flex flex-col items-center justify-center transition-all active:scale-95 shadow-sm h-full w-full"
                  >
                    <span className={`font-black leading-tight tracking-wide ${zh.length >= 4 ? 'text-3xl' : 'text-4xl'}`}>
                      {zh}
                    </span>
                    <span className="text-sm font-black opacity-85 uppercase tracking-wider mt-0.5">
                      {en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && selectedQuadrant && (
          <div className="h-full bg-white rounded-[3.5rem] shadow-2xl flex flex-col items-center justify-center p-12 border-8 border-slate-100 animate-in fade-in slide-in-from-bottom-8 duration-500">
            <div className="flex items-center gap-8 mb-10"><CheckCircle className="w-24 h-24 text-green-500" /><h2 className="text-7xl font-black text-slate-800 tracking-tighter">心情打卡成功</h2></div>
            <p className="text-3xl text-slate-400 mb-10 font-bold uppercase tracking-[0.2em]">當前狀態：<span className="text-slate-900 underline underline-offset-[16px] decoration-[12px] decoration-blue-500">{selectedWord?.replace('\n', ' ')}</span></p>
            <div className="bg-slate-50 px-12 py-12 rounded-[4rem] border-l-[24px] border-slate-800 max-w-6xl w-full shadow-inner text-center">
              <p className="text-2xl text-slate-400 mb-6 font-black uppercase tracking-widest">今日行動指令</p>
              <p className="text-5xl font-black text-slate-900 leading-none whitespace-nowrap overflow-hidden text-ellipsis">{dailyGuide}</p>
            </div>
            <p className="mt-12 text-slate-300 text-3xl font-black italic animate-pulse">約 5 秒後將自動跳轉至任務確認畫面...</p>
          </div>
        )}
      </div>
    </div>
  );
};

const App = () => {
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);
  const [signedInUser, setSignedInUser] = useState(null);
  const user = isJg83 ? (isTeacher(signedInUser) ? signedInUser : null) : signedInUser;
  const [students, setStudents] = useState(ORIGINAL_STUDENTS);
  const [classroomError, setClassroomError] = useState('');
  const [savingCheckin, setSavingCheckin] = useState(false);
  const canRead = !isJg83 || Boolean(signedInUser);
  const [viewDate, setViewDate] = useState(new Date());
  const [printLayoutMode, setPrintLayoutMode] = useState('duo');
  const [selectedPrintStudents, setSelectedPrintStudents] = useState(() => students.map(s => s.id));
  const [selectedAcademicYear, setSelectedAcademicYear] = useState(() => isJg83 ? (Number(getCurrentAcademicYear()) >= 116 ? '116' : '115') : getCurrentAcademicYear());
  const [currentTime, setCurrentTime] = useState(new Date());

  const fifthGrade = selectedAcademicYear === (isJg83 ? '115' : '114');
  const isJg83GradeFive = isJg83 && fifthGrade;
  const [jg82QuickTags, setJg82QuickTags] = useState(loadJg82QuickTags);
  const [routineSettings, setRoutineSettings] = useState({ history: EMPTY_ROUTINE_HISTORY, ready: false });
  const [teacherSettings, setTeacherSettings] = useState(null);
  const settingsButton = useRef(null);
  const quickTags = isJg83 ? (isJg83GradeFive ? JG83_GRADE_FIVE_QUICK_TAGS : ORIGINAL_QUICK_TAGS) : jg82QuickTags;
  const grade = fifthGrade ? '五年甲班' : '六年甲班';
  const getCohortYear = (date) => date.getFullYear() - 1911 - (date.getMonth() < 7 ? 1 : 0);
  const canStudentCheckIn = (now) => {
    const day = formatDate(viewDate);
    return Boolean(signedInUser?.isAnonymous && recordedDates.includes(day) &&
      formatDate(now) === day && Number(selectedAcademicYear) === getCohortYear(now) &&
      now >= new Date(`${day}T07:00:00`) && now <= new Date(`${day}T17:30:00`));
  };

  const handleYearChange = (year) => {
    setSelectedAcademicYear(year);
    const startYear = Number(year) + 1911;
    setReportStart(`${startYear}-08-01`);
    setReportEnd(`${startYear + 1}-07-31`);
    if (isJg83) {
      const today = new Date();
      setViewDate(getCohortYear(today) === Number(year) ? today : new Date(startYear, 7, 1));
      setIsEditing(false);
    }
  };

  const [isEditing, setIsEditing] = useState(false);
  const [displayItems, setDisplayItems] = useState([]);
  const [editingItems, setEditingItems] = useState([]);
  const [draggedHomeworkIndex, setDraggedHomeworkIndex] = useState(null);
const [isSavingHomework, setIsSavingHomework] = useState(false);
  const [announcementText, setAnnouncementText] = useState("");
  const [attendance, setAttendance] = useState({});
  const [activeStudent, setActiveStudent] = useState(null);
  const [viewOnlyStudent, setViewOnlyStudent] = useState(null);
  const [prevTasks, setPrevTasks] = useState([]);
  const [selectedTasks, setSelectedTasks] = useState({});
  const [fontSize, setFontSize] = useState(48);
  const [lineHeight, setLineHeight] = useState(1.1);
  const [useBiauKai, setUseBiauKai] = useState(false);
  const [recordedDates, setRecordedDates] = useState([]);
  const [isCreatingDate, setIsCreatingDate] = useState(false);
  const [activeStatMonth, setActiveStatMonth] = useState(`${new Date().getMonth() + 1}月`);
  
  const [reportStart, setReportStart] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [reportEnd, setReportEnd] = useState(() => formatDate(new Date()));
  
  const [monthlyStats, setMonthlyStats] = useState({});
  const [w1, setW1] = useState(25);
  const [w2, setW2] = useState(25);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [pickerDate, setPickerDate] = useState(new Date());
  const calendarButton = useRef(null);
  const calendarPopup = useRef(null);

  useEffect(() => {
    if (isJg83 || !showCalendarPicker) return;
    const closeOutside = event => {
      if (!calendarPopup.current?.contains(event.target) && !calendarButton.current?.contains(event.target)) {
        setShowCalendarPicker(false);
      }
    };
    const closeOnEscape = event => {
      if (event.key !== 'Escape') return;
      setShowCalendarPicker(false);
      calendarButton.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showCalendarPicker]);


  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPwd, setLoginPwd] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [broadcastData, setBroadcastData] = useState(null);
  const [dismissedBroadcastTime, setDismissedBroadcastTime] = useState(null);
  const [showBroadcastEditor, setShowBroadcastEditor] = useState(false);
  const [broadcastInput, setBroadcastInput] = useState("");
  const [jg82BroadcastDraft, setJg82BroadcastDraft] = useState("");
  const [bcBgColor, setBcBgColor] = useState("bg-white");
  const [bcTextColor, setBcTextColor] = useState("text-slate-800");
  const [bcFontSize, setBcFontSize] = useState(80);
  const [bcAlign, setBcAlign] = useState("text-center");  
  const [bcBiauKai, setBcBiauKai] = useState(false);
  
  const [moodModalStudent, setMoodModalStudent] = useState(null);
  const [showMoodRadar, setShowMoodRadar] = useState(false);

  const highlighterColors = ['transparent', '#C0392B', '#16A085', '#2980B9', '#8E44AD'];

  const cycleHighlighter = async (index) => {
    if (!user) return;
    const dateKey = formatDate(viewDate);
    const newItems = [...displayItems];
    const item = newItems[index];
    const text = typeof item === 'string' ? item : item.text;
    const colorIdx = typeof item === 'string' ? 0 : (item.colorIdx || 0);
    const nextIdx = (colorIdx + 1) % highlighterColors.length;
    newItems[index] = { ...(typeof item === 'object' ? item : {}), text, colorIdx: nextIdx };
    const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
    const annColName = `${prefix}announcements`;
    await setDoc(doc(db, annColName, dateKey), { items: newItems, date: dateKey }, { merge: true });
  };

  useEffect(() => {
    const app = initializeApp(firebaseConfig);
    setDb(getFirestore(app));
    setAuth(getAuth(app));
    const firebaseAuth = getAuth(app);
    const unsubscribe = onAuthStateChanged(firebaseAuth, account => {
      setSignedInUser(account);
      if (isJg83 && !account && !firebaseAuth.currentUser) {
        signInAnonymously(firebaseAuth)
          .then(() => setClassroomError(''))
          .catch(() => setClassroomError('學生模式連線失敗，請重新整理再試一次。'));
      }
    });
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => { unsubscribe(); clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!isJg83 || !db || !canRead) return;
    const roster = collection(db, 'artifacts/class-5a-app/public/data/students');
    return onSnapshot(roster, snapshot => {
      const next = snapshot.docs
        .map(student => ({ id: student.id, name: student.data().name }))
        .filter(student => student.name)
        .sort((first, second) => Number(first.id) - Number(second.id));
      setStudents(next);
      setSelectedPrintStudents(previous => {
        const selected = previous.filter(id => next.some(student => student.id === id));
        return selected.length ? selected : next.map(student => student.id);
      });
      setClassroomError(next.length ? '' : '尚未讀到 83 屆學生名單。');
    }, () => {
      setStudents([]);
      setClassroomError('無法讀取 83 屆學生名單。');
    });
  }, [db, canRead]);

  useEffect(() => {
    if (!db || !canRead) return;
    const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
    const annColName = `${prefix}announcements`;
    const unsubscribe = onSnapshot(collection(db, annColName), (snap) => {
      setRecordedDates(snap.docs.map(d => d.id).sort());
    });
    return () => unsubscribe();
  }, [db, selectedAcademicYear, canRead]);

  useEffect(() => {
    if (!db || !canRead) return;
    const unsubscribeBroadcast = onSnapshot(doc(db, isJg83 ? "checkin_broadcasts" : "broadcasts", "current"), (snap) => {
      if (snap.exists()) {
        setBroadcastData(snap.data());
      } else {
        setBroadcastData(null);
      }
    });
    return () => unsubscribeBroadcast();
  }, [db, canRead]);

  useEffect(() => {
    if (isJg83 || !db) return;
    return onSnapshot(jg82RoutineDocument(db), { includeMetadataChanges: true }, snapshot => {
      setRoutineSettings({
        history: snapshot.data()?.namesByDate || EMPTY_ROUTINE_HISTORY,
        ready: !snapshot.metadata.fromCache,
      });
    }, () => setRoutineSettings(current => ({ ...current, ready: false })));
  }, [db]);

  function openTeacherSettings() {
    setShowCalendarPicker(false);
    setTeacherSettings({ ...routineSettings, earliestDate: todayRoutineDate() });
  }

  function closeTeacherSettings() {
    setTeacherSettings(null);
    requestAnimationFrame(() => settingsButton.current?.focus());
  }

  async function saveRoutineNames(effectiveDate, names) {
    if (isJg83 || !isTeacher(auth?.currentUser) || selectedAcademicYear !== JG82_ROUTINE_YEAR) {
      throw new Error('Teacher settings require the JG82 teacher account.');
    }
    const reference = jg82RoutineDocument(db);
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(reference);
      const history = snapshot.data()?.namesByDate || EMPTY_ROUTINE_HISTORY;
      if (!isRoutineEffectiveDate(effectiveDate)) {
        throw Object.assign(new Error('The effective date must be in the future.'), { code: 'routine-settings-date-changed' });
      }
      const original = routineNamesOn(teacherSettings.history, effectiveDate);
      const latest = routineNamesOn(history, effectiveDate);
      if (!sameRoutineNames(latest, original)) {
        throw Object.assign(new Error('Routine names changed while editing.'), { code: 'routine-settings-conflict' });
      }
      if (sameRoutineNames(latest, names)) return;
      const attendanceCollection = `${JG82_ROUTINE_YEAR}_attendance_${effectiveDate}`;
      const records = await Promise.all(students.map(student => transaction.get(doc(db, attendanceCollection, student.id))));
      if (records.some(record => hasRoutineDayRecords(record.data()))) {
        throw Object.assign(new Error('The selected date already has check-ins.'), { code: 'routine-settings-checked-in' });
      }
      if (!isRoutineEffectiveDate(effectiveDate)) {
        throw Object.assign(new Error('The effective date passed during the check.'), { code: 'routine-settings-date-changed' });
      }
      transaction.set(reference, { namesByDate: { ...history, [effectiveDate]: names } }, { merge: true });
    });
  }

  useEffect(() => {
    if (!db || !canRead) return;
    const dateKey = formatDate(viewDate);
    const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
    const annColName = `${prefix}announcements`;
    const attColName = prefix ? `${prefix}attendance_${dateKey}` : `attendance_${dateKey}`;

    setDisplayItems([]);
    setAnnouncementText("");
    setAttendance({});
    setPrevTasks([]);

    const unsubAnn = onSnapshot(doc(db, annColName, dateKey), (snap) => {
      const data = snap.exists() ? snap.data() : { items: [] };
      const rawItems = data.items || [];
      const normalizedItems = rawItems.map(item => {
        if (typeof item === 'string') return { text: item, colorIdx: 0 };
        return item || { text: "", colorIdx: 0 };
      });
      setDisplayItems(normalizedItems);
      if (!isEditing) {
        setAnnouncementText(normalizedItems.map(i => i.text).join('\n'));
      }
    });

    const unsubAtt = onSnapshot(collection(db, attColName), (snap) => {
      const data = {};
      snap.forEach(d => data[d.id] = d.data());
      setAttendance(data);
      setRefreshCounter(prev => prev + 1);
    });

    // 💡 核心修正：直接在記憶體中找上一天，不依賴複合查詢與索引
    const fetchPrev = async () => {
      try {
        const snap = await getDocs(collection(db, annColName));
        const allDocs = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(d => d.id < dateKey)
          .sort((a, b) => b.id.localeCompare(a.id));

        if (allDocs.length > 0) {
          const rawItems = allDocs[0].items || [];
          const filteredTasks = rawItems.filter(t => {
            const text = typeof t === 'string' ? t.trim() : (t.text || "").trim();
            return !text.startsWith('※') && !text.startsWith(' ');
          });
          const finalTasks = [...filteredTasks, ...routineTasksFor(selectedAcademicYear, routineSettings.history, dateKey)];
          setPrevTasks(finalTasks);
        } else {
          const finalTasks = routineTasksFor(selectedAcademicYear, routineSettings.history, dateKey);
          setPrevTasks(finalTasks);
        }
      } catch (err) {
        console.error("fetchPrev error:", err);
        setPrevTasks([]);
      }
    };
    fetchPrev();

    return () => {
      unsubAnn();
      unsubAtt();
    };
  }, [db, viewDate, isEditing, selectedAcademicYear, canRead, routineSettings.history]);

  const getAutoAttStatus = (id, time) => {
    if (!time) return 'absent';
    const [h, m, s] = time.split(':').map(Number);
    const totalS = h * 3600 + m * 60 + (s || 0);
    if (isJg83GradeFive && JG83_GRADE_FIVE_ARRIVAL_IDS.includes(id)) {
      return totalS > 8 * 3600 + 10 * 60 ? 'late' : 'on-time';
    }
    if (!isJg83 && ORIGINAL_SPECIAL_IDS.includes(id)) return totalS >= 8 * 3600 + 10 * 60 + 30 ? 'late' : 'on-time';
    return totalS >= 7 * 3600 + 40 * 60 + 1 ? 'late' : 'on-time';
  };

  const getFinalAttStatus = (id, attData) => {
    if (!attData) return 'absent';
    if (attData.manualAtt) return attData.manualAtt; 
    if (attData.status === 'sick') return 'sick';
    if (attData.status === 'personal') return 'personal';
    return getAutoAttStatus(id, attData.checkinTime);
  };

  const isAutoTaskLate = (id, actionTime) => {
    if (!actionTime) return false;
    const [h, m, s] = actionTime.split(':').map(Number);
    const totalS = h * 3600 + m * 60 + (s || 0);
    if (!isJg83 && ORIGINAL_SPECIAL_IDS.includes(id)) return totalS > 8 * 3600 + 15 * 60;
    return totalS >= 7 * 3600 + 40 * 60 + 1;
  };

  const getFinalTaskStatus = (id, originalTaskName, attData) => {
    const cleanName = originalTaskName?.isRoutine ? taskKey(originalTaskName) : taskText(originalTaskName);
    const manual = taskManualStatus(attData, originalTaskName);
    if (manual) return manual;
    if (taskCompleted(attData, originalTaskName)) return isAutoTaskLate(id, attData?.lastActionTime) ? 'late' : 'done';
    // 有固定 ID 的新制作業不能以模糊名稱比對，避免新項目誤判為已完成。
    if (originalTaskName?.id && !originalTaskName.isRoutine) return 'missing';
    
    const hw = attData?.completedTasks || {};
    
    // 1. 精準比對
    if (hw[cleanName]) {
      if (isAutoTaskLate(id, attData.lastActionTime)) return 'late';
      return 'done';
    }

    // 2. 忽略空白與全半形比對（容許微調作業名稱，例如補充頁碼）
    const pureName = cleanName.replace(/\s+/g, '').toLowerCase();
    const matchedKey = Object.keys(hw).find(k => {
      const pureK = k.replace(/\s+/g, '').toLowerCase();
      return pureK === pureName || (pureName.length >= 2 && pureK.includes(pureName)) || (pureK.length >= 2 && pureName.includes(pureK));
    });

    if (matchedKey && hw[matchedKey]) {
      if (isAutoTaskLate(id, attData.lastActionTime)) return 'late';
      return 'done';
    }

    return 'missing';
  };
  const getInitialSelectedTasks = (attData) => {
    const initial = { ...(attData?.completedTasks || {}) };
    const manual = attData?.manualTasks || {};
    Object.keys(manual).forEach(taskName => {
      if (manual[taskName] === 'missing') {
        delete initial[taskName];
      } else if (manual[taskName] === 'done' || manual[taskName] === 'late') {
        initial[taskName] = true;
      }
    });
    return initial;
  };
  useEffect(() => {
    if (!db || !canRead || recordedDates.length === 0) return;
    let isMounted = true;
    const fetchStats = async () => {
      const targetDates = recordedDates.filter(d => d >= reportStart && d <= reportEnd);
      const stats = {};
      students.forEach(s => stats[s.id] = { onTime: 0, late: 0, sick: 0, personal: 0, fullDoneDays: 0, lateDays: 0, missingDays: 0, issues: [], dailyRecords: {} });
      const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
      const annColName = `${prefix}announcements`;

      try {
        const annSnapAll = await getDocs(collection(db, annColName));
        const allAnnMap = {};
        annSnapAll.forEach(doc => { allAnnMap[doc.id] = doc.data(); });
        const allAnnDates = Object.keys(allAnnMap).sort();

        for (const dKey of targetDates) {
          const attColName = prefix ? `${prefix}attendance_${dKey}` : `attendance_${dKey}`;
          const attSnap = await getDocs(collection(db, attColName));
          const attMap = {}; attSnap.forEach(doc => { attMap[doc.id] = doc.data(); });

          const prevDateKey = allAnnDates.filter(d => d < dKey).pop();
          const rawDailyTasks = prevDateKey && allAnnMap[prevDateKey]?.items ? allAnnMap[prevDateKey].items : [];
          const baseDailyTasks = rawDailyTasks.filter(t => {
            const text = typeof t === 'string' ? t.trim() : (t.text || "").trim();
            return !text.startsWith('※') && !text.startsWith(' ');
          });
          const dailyTasks = [...baseDailyTasks, ...routineTasksFor(selectedAcademicYear, routineSettings.history, dKey)];
          const isCurrentView = dKey === formatDate(viewDate);
          students.forEach(student => {
            const sid = student.id; 
            const d = (isCurrentView && attendance[sid]) ? attendance[sid] : attMap[sid];
            if (!d) {
              stats[sid].dailyRecords[dKey] = { att: 'absent', missingList: [], lateList: [], allDone: false };
              if (dailyTasks.length > 0) {
                stats[sid].missingDays++;
                dailyTasks.forEach(t => {
                  const tName = typeof t === 'string' ? t.trim() : t.text.trim();
                  stats[sid].issues.push(`${dKey.slice(5)}: ${tName} (缺交)`);
                  stats[sid].dailyRecords[dKey].missingList.push(tName);
                });
              } else { stats[sid].dailyRecords[dKey].allDone = true; }
              return; 
            }
            const finalAtt = getFinalAttStatus(sid, d);
            if (finalAtt === 'on-time') stats[sid].onTime++;
            else if (finalAtt === 'late') stats[sid].late++;
            else if (finalAtt === 'sick') stats[sid].sick++;
            else if (finalAtt === 'personal') stats[sid].personal++;
            
            stats[sid].dailyRecords[dKey] = { att: finalAtt, missingList: [], lateList: [], allDone: false, mood: d.mood };
            
            if (dailyTasks.length > 0) {
              let missingCount = 0; let lateCount = 0;
              dailyTasks.forEach(t => {
                const cleanTask = typeof t === 'string' ? t.trim() : t.text.trim();
                const finalTask = getFinalTaskStatus(sid, t, d);
                if (finalTask === 'missing') {
                  missingCount++;
                  stats[sid].issues.push(`${dKey.slice(5)}: ${cleanTask} (缺交)`);
                  stats[sid].dailyRecords[dKey].missingList.push(cleanTask);
                } else if (finalTask === 'late') {
                  lateCount++;
                  stats[sid].issues.push(`${dKey.slice(5)}: ${cleanTask} (遲交)`);
                  stats[sid].dailyRecords[dKey].lateList.push(cleanTask);
                }
              });
              if (missingCount > 0) stats[sid].missingDays++;
              else if (lateCount > 0) stats[sid].lateDays++;
              else { stats[sid].fullDoneDays++; stats[sid].dailyRecords[dKey].allDone = true; }
            } else { stats[sid].dailyRecords[dKey].allDone = true; }
          });
        }
        if (isMounted) setMonthlyStats(stats);
      } catch (e) {
        console.error("fetchStats error:", e);
      }
    };
    fetchStats(); return () => { isMounted = false; };
  }, [db, reportStart, reportEnd, recordedDates, attendance, viewDate, refreshCounter, selectedAcademicYear, canRead, students, routineSettings.history]);

  const cycleManualAtt = async (studentId) => {
    if (!user) return;
    const dateKey = formatDate(viewDate);
    const d = attendance[studentId] || {};
    const current = d.manualAtt || 'auto';
    const cycle = ['auto', 'on-time', 'late', 'sick', 'personal'];
    const next = cycle[(cycle.indexOf(current) + 1) % cycle.length];
    const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
    const attColName = prefix ? `${prefix}attendance_${dateKey}` : `attendance_${dateKey}`;
    await setDoc(doc(db, attColName, studentId), { manualAtt: next === 'auto' ? deleteField() : next }, { merge: true });
    setRefreshCounter(prev => prev + 1);
  };

  const cycleManualTask = async (studentId, taskName) => {
    if (!user) return;
    const dateKey = formatDate(viewDate);
    const cleanT = taskKey(taskName);
    const d = attendance[studentId] || {};
    const currentManualTasks = d.manualTasks || {};
    const currentStatus = taskManualStatus(d, taskName) || 'auto';
    const cycle = ['auto', 'done', 'late', 'missing', 'exempt'];
    const nextStatus = cycle[(cycle.indexOf(currentStatus) + 1) % cycle.length];
    const updatedTasks = { ...currentManualTasks };
    if (nextStatus === 'auto') { updatedTasks[cleanT] = null; }
    else { updatedTasks[cleanT] = nextStatus; }
    const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
    const attColName = prefix ? `${prefix}attendance_${dateKey}` : `attendance_${dateKey}`;
    await setDoc(doc(db, attColName, studentId), { manualTasks: updatedTasks }, { merge: true });
    setRefreshCounter(prev => prev + 1);
  };

  const getStatusDisplay = (status, type) => {
    if (type === 'att') {
      switch(status) {
        case 'on-time': return <span className="bg-emerald-100 text-emerald-800 px-6 py-2 rounded-xl text-5xl font-black shadow-sm tracking-widest border-2 border-emerald-200">準時</span>;
        case 'late': return <span className="bg-pink-100 text-pink-800 px-6 py-2 rounded-xl text-5xl font-black shadow-sm tracking-widest border-2 border-pink-200">遲到</span>;
        case 'sick': return <span className="bg-purple-100 text-purple-800 px-6 py-2 rounded-xl text-5xl font-black shadow-sm tracking-widest border-2 border-purple-200">病假</span>;
        case 'personal': return <span className="bg-orange-100 text-orange-800 px-6 py-2 rounded-xl text-5xl font-black shadow-sm tracking-widest border-2 border-orange-200">事假</span>;
        default: return <span className="bg-slate-100 text-slate-500 px-6 py-2 rounded-xl text-5xl font-black shadow-sm tracking-widest">未簽到</span>;
      }
    } else {
      switch(status) {
        case 'done': return <span className="bg-blue-100 text-blue-800 px-4 py-2 rounded-xl border-2 border-blue-300 font-bold">齊全</span>;
        case 'late': return <span className="bg-amber-100 text-amber-800 px-4 py-2 rounded-xl border-2 border-amber-300 font-bold">遲交</span>;
        case 'missing': return <span className="bg-rose-100 text-rose-800 px-4 py-2 rounded-xl border-2 border-rose-300 font-bold">缺交</span>;
        case 'exempt': return <span className="bg-slate-200 text-slate-700 px-4 py-2 rounded-xl border-2 border-slate-400 font-bold">免交</span>;
        default: return <span className="bg-slate-100 text-slate-400 px-4 py-2 rounded-xl">未知</span>;
      }
    }
  };

  const submitCheckin = async (status = 'present') => {
    if (!db || !activeStudent || savingCheckin) return;
    if (isJg83 && !user && !canStudentCheckIn(new Date())) return;
    const dateKey = formatDate(viewDate);
    const nowTime = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
    const attColName = prefix ? `${prefix}attendance_${dateKey}` : `attendance_${dateKey}`;
    setSavingCheckin(true);
    setClassroomError('');
    try {
      const existingCheckin = attendance[activeStudent.id];
      const attendanceRef = doc(db, attColName, activeStudent.id);
      const record = {
        ...(isJg83 || !existingCheckin?.name ? { name: activeStudent.name } : {}),
        status,
        completedTasks: selectedTasks || {},
        checkinTime: existingCheckin?.checkinTime || nowTime,
        lastActionTime: nowTime,
        timestamp: serverTimestamp()
      };
      const routineNamesShown = prevTasks.filter(task => task?.isRoutine).map(taskText);
      if (!isJg83 && selectedAcademicYear === JG82_ROUTINE_YEAR && routineNamesShown.length) {
        await runTransaction(db, async transaction => {
          const snapshot = await transaction.get(jg82RoutineDocument(db));
          const history = snapshot.data()?.namesByDate || EMPTY_ROUTINE_HISTORY;
          if (!sameRoutineNames(routineNamesShown, routineNamesOn(history, dateKey))) {
            throw Object.assign(new Error('Routine names changed before check-in.'), { code: 'routine-checkin-stale' });
          }
          transaction.set(attendanceRef, record, { merge: true });
        });
      } else {
        await setDoc(attendanceRef, record, { merge: true });
      }
      setActiveStudent(null);
    } catch (error) {
      if (error.code === 'routine-checkin-stale') {
        window.alert('自主常規名稱剛更新，請重新開啟打卡視窗後確認項目。');
        setActiveStudent(null);
      } else if (isJg83) {
        setClassroomError('打卡未儲存，請確認網路與登入後再試一次。');
      } else {
        window.alert('打卡未儲存，請確認網路後再試一次。');
      }
    } finally {
      setSavingCheckin(false);
    }
  };

  const handleCreateDate = async () => {
    if (!user || !db || isCreatingDate) return;
    const dateKey = formatDate(viewDate);
    const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
    const dateRef = doc(db, `${prefix}announcements`, dateKey);

    if (isJg83) {
      if (!recordedDates.includes(dateKey)) {
        setRecordedDates(previous => [...previous, dateKey].sort());
      }
      await setDoc(dateRef, { date: dateKey, items: [] }, { merge: true });
      setViewDate(new Date(viewDate));
      setIsEditing(false);
      return;
    }

    setIsCreatingDate(true);
    try {
      const created = await runTransaction(db, async transaction => {
        const existing = await transaction.get(dateRef);
        if (existing.exists()) return false;
        transaction.set(dateRef, { date: dateKey, items: [] });
        return true;
      });
      if (!created) window.alert(`${dateKey} 已經建立，原有聯絡簿事項已保留。`);
    } catch (error) {
      console.error('無法建立日期', error);
      window.alert('無法確認並建立日期，請確認網路連線後再試一次。');
    } finally {
      setIsCreatingDate(false);
    }
  };

  const handleDeleteDate = async (dateStr) => {
    if (!user) return;
    if (window.confirm(`確定要刪除 ${dateStr} 的紀錄與標籤嗎？`)) {
      const batch = writeBatch(db);
      const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
      const annColName = `${prefix}announcements`;
      const attColName = prefix ? `${prefix}attendance_${dateStr}` : `attendance_${dateStr}`;
      batch.delete(doc(db, annColName, dateStr));
      const attDocs = await getDocs(collection(db, attColName));
      attDocs.forEach(d => batch.delete(d.ref));
      await batch.commit();
      if (dateStr === formatDate(viewDate)) { setDisplayItems([]); setAnnouncementText(""); setAttendance({}); }
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const { user: account } = await signInWithEmailAndPassword(auth, loginEmail, loginPwd);
      if (isJg83 && !isTeacher(account)) {
        await signOut(auth);
        setLoginError('請使用 83 屆老師帳號登入。');
        return;
      }
      setShowLoginModal(false);
      setLoginEmail('');
      setLoginPwd('');
    } catch (error) {
      console.error("Login failed:", error);
      setLoginError("登入失敗，請確認帳號密碼是否正確。");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleExportCSV = () => {
    let csvContent = '\uFEFF';
    csvContent += `${grade} 學習表現統計表 (${reportStart} 至 ${reportEnd})\n\n`;
    csvContent += '座號,姓名,準時天數,遲到天數,缺席天數,作業齊全天數,作業遲交天數,作業缺交天數,需補交明細\n';

    students.forEach(s => {
      const sd = monthlyStats[s.id] || { onTime: 0, late: 0, sick: 0, personal: 0, fullDoneDays: 0, lateDays: 0, missingDays: 0, issues: [] };
      const absentDays = sd.sick + sd.personal;
      const issuesStr = sd.issues.length > 0 ? sd.issues.join('; ') : '無';
      csvContent += `${s.id},${s.name},${sd.onTime},${sd.late},${absentDays},${sd.fullDoneDays},${sd.lateDays},${sd.missingDays},"${issuesStr}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${grade}_學習表現統計_${reportStart}_${reportEnd}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const isPublished = recordedDates.includes(formatDate(viewDate));

  const openCalendar = () => {
    setPickerDate(new Date(viewDate));
    setShowCalendarPicker(!showCalendarPicker);
  };

  return (
    <div className="min-h-screen bg-[#F0F9FF] flex flex-col font-sans select-text overflow-x-hidden">
      
      {moodModalStudent && (
        <MoodStation 
          student={moodModalStudent} 
          onSave={async (moodResult) => {
              const dateKey = formatDate(viewDate);
              if (isJg83 && !user && !canStudentCheckIn(new Date())) {
                  throw new Error('打卡時段未開放。');
              }
              if (db) {
                  const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
                  const attColName = prefix ? `${prefix}attendance_${dateKey}` : `attendance_${dateKey}`;
                  await setDoc(doc(db, attColName, moodModalStudent.id), { mood: moodResult }, { merge: true });
              }
          }}
          onComplete={() => {
              const s = moodModalStudent;
              setMoodModalStudent(null);
              setSelectedTasks(getInitialSelectedTasks(attendance[s.id]));
              setActiveStudent(s);
          }}
          onClose={() => {
              const s = moodModalStudent;
              setMoodModalStudent(null);
              setSelectedTasks(getInitialSelectedTasks(attendance[s.id]));
              setActiveStudent(s);
          }}
        />
      )}

      {(() => {
          let isBroadcastVisible = false;
          let broadcastSettings = { bgColor: 'bg-amber-400', textColor: 'text-slate-900', fontSize: 80, biauKai: false, textAlign: 'text-center' };
          let broadcastMessage = "";

          if (broadcastData && broadcastData.active && broadcastData.message) {
              const currentBroadcastId = (broadcastData.timestamp?.seconds || "") + "_" + broadcastData.message;
              if (currentBroadcastId !== dismissedBroadcastTime) {
                  isBroadcastVisible = true;
                  broadcastSettings = broadcastData.settings || broadcastSettings;
                  broadcastMessage = broadcastData.message;
              }
          }
          
          if (!isBroadcastVisible) return null;
          if (!isJg83 && broadcastData.richMessage?.version === 1) {
            return <Jg82BroadcastNotice broadcast={broadcastData} onDismiss={() => {
              setDismissedBroadcastTime((broadcastData.timestamp?.seconds || "") + "_" + broadcastData.message);
            }} />;
          }

          
          return (
            <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-xl z-[9999] flex items-center justify-center p-4 md:p-8 animate-in fade-in zoom-in duration-300 print:hidden">
              <div className={`${broadcastSettings.bgColor} rounded-[4rem] shadow-[0_0_100px_rgba(0,0,0,0.5)] p-8 md:p-16 w-full max-w-[95vw] min-h-[80vh] border-[16px] border-white/20 flex flex-col items-center justify-center text-center relative`}>
                <div className="absolute -top-20 bg-white/20 backdrop-blur-md p-6 rounded-full border-8 border-white/30 shadow-xl animate-bounce">
                  <BellRing size={80} className={broadcastSettings.textColor}/>
                </div>
                <div className="flex-1 flex items-center justify-center w-full py-12">
                  <p 
                     style={{ 
                         fontSize: `${broadcastSettings.fontSize}px`, 
                         fontFamily: broadcastSettings.biauKai ? '"BiauKai", "DFKai-SB", "標楷體", serif' : 'inherit' 
                     }} 
                     className={`font-black ${broadcastSettings.textColor} ${broadcastSettings.textAlign || 'text-center'} leading-snug whitespace-pre-wrap break-words w-full max-h-[60vh] overflow-y-auto custom-scrollbar`}
                  >
                    {broadcastMessage}
                  </p>
                </div>
                <button 
                  onClick={() => {
                    const cId = (broadcastData.timestamp?.seconds || "") + "_" + broadcastData.message;
                    setDismissedBroadcastTime(cId);
                  }} 
                  className={`w-full max-w-2xl bg-black/20 hover:bg-black/40 ${broadcastSettings.textColor} border-4 border-black/10 text-5xl font-black py-6 rounded-[2.5rem] shadow-xl transition-all active:scale-95 shrink-0`}
                >
                  我知道了！
                </button>
              </div>
            </div>
          );
      })()}

      {showMoodRadar && user && (
        <div className="fixed inset-0 bg-sky-900/90 backdrop-blur-md z-[10000] flex items-center justify-center p-4 animate-in fade-in print:hidden">
          <div className="bg-white rounded-[3rem] shadow-2xl p-10 w-full max-w-6xl border-8 border-indigo-200 relative zoom-in-95 flex flex-col max-h-[95vh]">
            <button onClick={() => setShowMoodRadar(false)} className="absolute top-6 right-6 p-3 text-slate-400 hover:text-red-500 bg-slate-100 hover:bg-red-50 rounded-full transition-colors"><X size={32}/></button>
            <h2 className="text-4xl font-black text-indigo-800 flex items-center gap-4 mb-6 border-b-4 border-indigo-100 pb-4 shrink-0"><Radar size={48}/> 班級氣象雷達 - {formatDate(viewDate)}</h2>
            
            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                <div className="grid grid-cols-2 gap-6">
                  <div className="bg-red-50 rounded-[2rem] p-6 border-4 border-red-200 shadow-sm">
                    <h3 className="text-3xl font-black text-red-700 mb-4 flex items-center gap-2"><Zap size={36}/> 高電力 / 起伏</h3>
                    <div className="flex flex-wrap gap-3">
                      {students.filter(s => attendance[s.id]?.mood?.quadrant === 'red').map(s => (
                        <span key={s.id} className="bg-white px-4 py-2 rounded-xl text-2xl font-bold text-red-800 shadow-sm border border-red-300">{maskName(s.name)}: {attendance[s.id].mood.word}</span>
                      ))}
                      {students.filter(s => attendance[s.id]?.mood?.quadrant === 'red').length === 0 && <span className="text-xl text-red-500/60 font-bold italic">目前無資料</span>}
                    </div>
                  </div>

                  <div className="bg-yellow-50 rounded-[2rem] p-6 border-4 border-yellow-200 shadow-sm">
                    <h3 className="text-3xl font-black text-yellow-700 mb-4 flex items-center gap-2"><Sun size={36}/> 高電力 / 陽光</h3>
                    <div className="flex flex-wrap gap-3">
                      {students.filter(s => attendance[s.id]?.mood?.quadrant === 'yellow').map(s => (
                        <span key={s.id} className="bg-white px-4 py-2 rounded-xl text-2xl font-bold text-yellow-800 shadow-sm border border-yellow-300">{maskName(s.name)}: {attendance[s.id].mood.word}</span>
                      ))}
                      {students.filter(s => attendance[s.id]?.mood?.quadrant === 'yellow').length === 0 && <span className="text-xl text-yellow-500/60 font-bold italic">目前無資料</span>}
                    </div>
                  </div>

                  <div className="bg-blue-50 rounded-[2rem] p-6 border-4 border-blue-200 shadow-sm">
                    <h3 className="text-3xl font-black text-blue-700 mb-4 flex items-center gap-2"><Cloud size={36}/> 低電力 / 起伏</h3>
                    <div className="flex flex-wrap gap-3">
                      {students.filter(s => attendance[s.id]?.mood?.quadrant === 'blue').map(s => (
                        <span key={s.id} className="bg-white px-4 py-2 rounded-xl text-2xl font-bold text-blue-800 shadow-sm border border-blue-300">{maskName(s.name)}: {attendance[s.id].mood.word}</span>
                      ))}
                      {students.filter(s => attendance[s.id]?.mood?.quadrant === 'blue').length === 0 && <span className="text-xl text-blue-500/60 font-bold italic">目前無資料</span>}
                    </div>
                  </div>

                  <div className="bg-green-50 rounded-[2rem] p-6 border-4 border-green-200 shadow-sm">
                    <h3 className="text-3xl font-black text-green-700 mb-4 flex items-center gap-2"><Leaf size={36}/> 低電力 / 陽光</h3>
                    <div className="flex flex-wrap gap-3">
                      {students.filter(s => attendance[s.id]?.mood?.quadrant === 'green').map(s => (
                        <span key={s.id} className="bg-white px-4 py-2 rounded-xl text-2xl font-bold text-green-800 shadow-sm border border-green-300">{maskName(s.name)}: {attendance[s.id].mood.word}</span>
                      ))}
                      {students.filter(s => attendance[s.id]?.mood?.quadrant === 'green').length === 0 && <span className="text-xl text-green-500/60 font-bold italic">目前無資料</span>}
                    </div>
                  </div>
                </div>
                
                <div className="mt-6 bg-slate-50 p-4 rounded-2xl border-2 border-slate-200">
                    <h3 className="text-2xl font-bold text-slate-500 mb-2">尚未打卡 / 無心情紀錄：</h3>
                    <div className="flex flex-wrap gap-2">
                        {students.filter(s => !attendance[s.id]?.mood).map(s => (
                            <span key={s.id} className="bg-white px-3 py-1 rounded-lg text-xl font-bold text-slate-400 border border-slate-200 shadow-sm">{maskName(s.name)}</span>
                        ))}
                    </div>
                </div>
            </div>
          </div>
        </div>
      )}

      {showBroadcastEditor && user && !isJg83 && (
        <Jg82BroadcastEditor
          draft={jg82BroadcastDraft}
          onDraft={setJg82BroadcastDraft}
          onClose={() => setShowBroadcastEditor(false)}
          onPublish={async (message, richMessage) => {
            await setDoc(doc(db, "broadcasts", "current"), {
              message,
              richMessage,
              timestamp: serverTimestamp(),
              active: true,
            });
          }}
          onRecall={async () => {
            await setDoc(doc(db, "broadcasts", "current"), { active: false }, { merge: true });
            setJg82BroadcastDraft("");
          }}
        />
      )}

      {showBroadcastEditor && user && isJg83 && (
        <div className="fixed inset-0 bg-sky-900/90 backdrop-blur-md z-[10000] flex items-center justify-center p-4 animate-in fade-in print:hidden">
          <div className="bg-white rounded-[3rem] shadow-2xl p-10 w-full max-w-5xl border-8 border-sky-200 relative zoom-in-95 flex flex-col max-h-[95vh]">
            <button onClick={() => setShowBroadcastEditor(false)} className="absolute top-6 right-6 p-3 text-slate-400 hover:text-red-500 bg-slate-100 hover:bg-red-50 rounded-full transition-colors"><X size={32}/></button>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 border-b-4 border-sky-100 pb-4 pr-16 shrink-0">
              <h2 className="text-4xl font-black text-sky-800 flex items-center gap-4">
                <Megaphone size={48}/> 全域廣播控制台
              </h2>
              <div className="flex items-center gap-3">
                {[
                  { bg: 'bg-white', text: 'text-slate-800' },
                  { bg: 'bg-amber-400', text: 'text-slate-900' },
                  { bg: 'bg-rose-600', text: 'text-white' },
                  { bg: 'bg-emerald-500', text: 'text-white' },
                  { bg: 'bg-blue-600', text: 'text-white' },
                  { bg: 'bg-slate-900', text: 'text-yellow-400' }
                ].map((theme, i) => (
                  <button 
                    key={i}
                    onClick={() => { setBcBgColor(theme.bg); setBcTextColor(theme.text); }}
                    className={`w-12 h-12 rounded-full border-2 shadow-sm flex items-center justify-center transition-all active:scale-90 ${theme.bg} ${bcBgColor === theme.bg ? 'border-sky-500 scale-110 ring-4 ring-sky-200' : 'border-slate-300 hover:scale-105'}`}
                    title="切換色彩"
                  >
                    <span className={`text-xl font-black ${theme.text}`}>A</span>
                  </button>
                ))}
              </div>
            </div>
            
            <div className="flex flex-col gap-6 overflow-y-auto pr-4 custom-scrollbar shrink">
                <div className="flex flex-col gap-2">
                    <label className="text-2xl font-bold text-slate-600 flex items-center gap-2"><Type size={28}/> 廣播內容與即時預覽</label>
                    <textarea 
                      value={broadcastInput} 
                      onChange={e => setBroadcastInput(e.target.value)} 
                      style={{ fontSize: `${bcFontSize}px`, fontFamily: bcBiauKai ? '"BiauKai", "DFKai-SB", "標楷體", serif' : 'inherit' }} 
                      className={`w-full min-h-[300px] p-8 border-4 border-slate-200 rounded-[2rem] font-black focus:outline-none focus:border-sky-400 transition-colors shadow-inner ${bcBgColor} ${bcTextColor} ${bcAlign}`} 
                      placeholder="請輸入要廣播給全班的任務或提醒..."
                    ></textarea>
                </div>

                <div className="bg-slate-50 p-6 rounded-[2rem] border-2 border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-4">
                        <label className="text-2xl font-bold text-slate-600 border-b-2 border-slate-200 pb-2 block">字體設定</label>
                        <div className="flex items-center gap-4">
                            <button onClick={() => setBcBiauKai(!bcBiauKai)} className={`flex-1 py-4 rounded-2xl text-2xl font-bold transition-all border-2 ${bcBiauKai ? 'bg-sky-500 text-white border-sky-600 shadow-md' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'}`}>切換標楷體</button>
                            <div className="flex items-center bg-white border-2 border-slate-300 rounded-2xl overflow-hidden shadow-sm">
                                <button onClick={() => setBcFontSize(f => Math.max(30, f - 10))} className="p-4 hover:bg-slate-100 text-slate-600 transition-colors"><Minus size={28}/></button>
                                <span className="w-20 text-center text-3xl font-black text-slate-800">{bcFontSize}</span>
                                <button onClick={() => setBcFontSize(f => Math.min(150, f + 10))} className="p-4 hover:bg-slate-100 text-slate-600 transition-colors"><Plus size={28}/></button>
                            </div>
                        </div>
                    </div>
                  <div className="space-y-4">
                   <label className="text-2xl font-bold text-slate-600 border-b-2 border-slate-200 pb-2 block">對齊設定</label>
                   <div className="flex items-center gap-3">
                     <button onClick={() => setBcAlign("text-left")} className={`flex-1 py-4 rounded-2xl text-2xl font-bold transition-all border-2 ${bcAlign === 'text-left' ? 'bg-sky-500 text-white border-sky-600 shadow-md' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'}`}>靠左</button>
                     <button onClick={() => setBcAlign("text-center")} className={`flex-1 py-4 rounded-2xl text-2xl font-bold transition-all border-2 ${bcAlign === 'text-center' ? 'bg-sky-500 text-white border-sky-600 shadow-md' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'}`}>置中</button>
                     <button onClick={() => setBcAlign("text-right")} className={`flex-1 py-4 rounded-2xl text-2xl font-bold transition-all border-2 ${bcAlign === 'text-right' ? 'bg-sky-500 text-white border-sky-600 shadow-md' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'}`}>靠右</button>
                   </div>
                 </div>
                </div>
            </div>
            
            <div className="flex gap-6 mt-8 pt-6 border-t-4 border-sky-100 shrink-0">
              <button 
                 onClick={async () => {
                   if(!broadcastInput.trim()) return;
                   await setDoc(doc(db, isJg83 ? "checkin_broadcasts" : "broadcasts", "current"), {
                     message: broadcastInput.trim(), 
                     timestamp: serverTimestamp(), 
                     active: true,
                     settings: { bgColor: bcBgColor, textColor: bcTextColor, fontSize: bcFontSize, biauKai: bcBiauKai, textAlign: bcAlign }
                   });
                   setShowBroadcastEditor(false);
                 }} 
                 className="flex-1 bg-sky-500 hover:bg-sky-600 text-white text-3xl font-black py-5 rounded-2xl shadow-xl transition-transform active:scale-95 flex items-center justify-center gap-3"
               >
                 <Megaphone size={36}/> 立即發布全班廣播
               </button>
              <button onClick={async () => { await setDoc(doc(db, isJg83 ? "checkin_broadcasts" : "broadcasts", "current"), { active: false }, { merge: true }); setShowBroadcastEditor(false); setBroadcastInput(""); }} className="px-8 bg-slate-200 hover:bg-slate-300 text-slate-700 text-2xl font-bold py-5 rounded-2xl transition-all border-2 border-slate-300 active:scale-95">
                收回並清除
              </button>
            </div>
          </div>
        </div>
      )}

      {showLoginModal && (
        <div className="fixed inset-0 bg-sky-900/80 backdrop-blur-sm z-[400] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] shadow-2xl p-8 w-full max-w-md border-4 border-sky-100 relative animate-in zoom-in-95 duration-200">
            <button onClick={() => setShowLoginModal(false)} className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-full transition-colors"><X size={24} /></button>
            <div className="flex flex-col items-center mb-6">
              <div className="bg-sky-100 p-4 rounded-full mb-4"><Lock size={40} className="text-sky-600" /></div>
              <h2 className="text-3xl font-black text-sky-900">教師權限驗證</h2>
              <p className="text-slate-500 mt-2 font-medium">請輸入您的帳號與密碼以解鎖完整功能</p>
            </div>
            <form onSubmit={handleLogin} className="space-y-4">
              <div><label className="block text-sm font-bold text-slate-700 mb-1">電子郵件</label><input type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20 outline-none transition-all text-lg font-medium text-slate-800" placeholder="teacher@example.com" required /></div>
              <div><label className="block text-sm font-bold text-slate-700 mb-1">密碼</label><input type="password" value={loginPwd} onChange={(e) => setLoginPwd(e.target.value)} className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20 outline-none transition-all text-lg font-medium text-slate-800" placeholder="••••••••" required /></div>
              {loginError && (<div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm font-bold flex items-center gap-2"><AlertTriangle size={18} /> {loginError}</div>)}
              <button type="submit" disabled={isLoggingIn} className={`w-full py-4 rounded-xl text-xl font-black text-white transition-all transform active:scale-[0.98] ${isLoggingIn ? 'bg-sky-400 cursor-wait' : 'bg-sky-600 hover:bg-sky-700 shadow-lg hover:shadow-sky-600/30'}`}>{isLoggingIn ? '驗證中...' : '確認登入'}</button>
            </form>
          </div>
        </div>
      )}

      <header className="bg-white border-b-2 border-sky-100 shadow-sm sticky top-0 z-[100] print:hidden">
        {isJg83 ? (
        <div className="px-8 py-4 flex items-center justify-between border-b border-sky-50 flex-wrap gap-x-8 gap-y-4">
          <div className="flex items-center gap-3 sm:gap-6 min-w-0">
            <Ship className="w-16 h-16 shrink-0 text-sky-600 animate-pulse" />
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-4">
                <h1 className={`font-black text-sky-900 leading-none sm:text-5xl 2xl:text-6xl whitespace-nowrap shrink-0 ${isJg83 ? 'text-4xl' : 'text-3xl'}`}>{fifthGrade ? '五甲' : '六甲'}航海日誌</h1>
                <div className="flex shrink-0 flex-col items-start gap-1">
                  <button onClick={async () => {
                    if (!user) { setShowLoginModal(true); return; }
                    await signOut(auth);
                  }} className={`whitespace-nowrap px-4 py-2 rounded-xl text-xl font-bold flex items-center gap-2 transition-all ${user ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-slate-100 text-slate-500 hover:bg-sky-100 hover:text-sky-700'}`}>
                    {user ? <Unlock size={24}/> : <Lock size={24}/>} {user ? (isJg83 ? '已解鎖：教師模式' : '教師模式') : '學生模式 (點擊登入)'}
                  </button>
                  {!isJg83 && <span className="text-xs font-bold text-slate-500">Ver {APP_VERSION}</span>}
                </div>
                <div className="flex items-center gap-2 bg-sky-50 px-4 py-2 rounded-2xl border border-sky-200 shadow-inner">
                  <select
                    value={selectedAcademicYear}
                    onChange={(e) => handleYearChange(e.target.value)}
                    className="bg-white border-2 border-sky-300 text-sky-800 rounded-xl px-3 py-1 font-black text-xl outline-none cursor-pointer"
                  >
                    {isJg83 ? (
                      <>
                        <option value="115">115學年度(五年級)</option>
                        <option value="116">116學年度(六年級)</option>
                      </>
                    ) : getCurrentAcademicYear() === '115' ? (
                      <>
                        <option value="115">115學年度(六年級)</option>
                        <option value="114">114學年度(五年級)</option>
                      </>
                    ) : (
                      <>
                        <option value="114">114學年度(五年級)</option>
                        <option value="115">115學年度(六年級)</option>
                      </>
                    )}
                  </select>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className={`text-2xl font-normal text-sky-600/80 font-serif italic whitespace-nowrap ${isJg83 ? 'tracking-[1.25em]' : 'tracking-[0.3em] sm:tracking-[1.25em]'}`}>學海無涯勤是岸</p>
                {isJg83 && <span className="text-xs font-bold text-slate-500">Ver {APP_VERSION}</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center ml-auto flex-wrap gap-x-5 whitespace-nowrap">
            <span className="text-4xl font-bold text-slate-500">{currentTime.toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' })}</span>
            <span className="text-8xl font-mono font-black tabular-nums text-blue-700 drop-shadow-md">{currentTime.toLocaleTimeString('zh-TW', { hour12: false })}</span>
          </div>
        </div>

        ) : (
          <>
            <div className="jg82-top">
              <div className="jg82-brand">
                <Jg82Sailboat />
                <div className="jg82-brand-text">
                  <h1>航海日誌 <span>JG82 六甲</span></h1>
                  <p className="jg82-motto">書山有路勤為徑，學海無涯苦作舟</p>
                </div>
              </div>
              <div className="jg82-settings">
                <div className="jg82-mode">
                  <button onClick={async () => {
                    if (!user) { setShowLoginModal(true); return; }
                    await signOut(auth);
                  }} className={user ? 'jg82-teacher' : ''}>
                    {user ? <Unlock size={23}/> : <Lock size={23}/>}
                    {user ? '教師模式' : '學生模式（點擊登入）'}
                  </button>
                </div>
                <select aria-label="學年度" value={selectedAcademicYear} onChange={e => handleYearChange(e.target.value)}>
                  {(getCurrentAcademicYear() === '115' ? ['115', '114'] : ['114', '115']).map(year => (
                    <option key={year} value={year}>{year}學年度（{year === '115' ? '六' : '五'}年級）</option>
                  ))}
                </select>
              </div>
              <div className="jg82-header-end">
                <Jg82HeaderLinks isTeacher={isTeacher(user)} />
                <div className="jg82-clock">
                  <span>{currentTime.toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' })}</span>
                  <time>{currentTime.toLocaleTimeString('zh-TW', { hour12: false })}</time>
                </div>
              </div>
            </div>
            <div className="jg82-stripe" aria-hidden="true" />
          </>
        )}

        <div className={isJg83 ? "px-8 py-3 flex items-center justify-between bg-sky-50/40" : "jg82-datebar"}>
          <div className={isJg83 ? "flex items-center gap-4" : "jg82-date-selection"}>
            <div className={isJg83 ? "flex items-center gap-2 bg-sky-100/50 px-4 py-1.5 rounded-2xl border border-sky-200 shadow-inner" : "jg82-month"}>
              {isJg83 && <span className="font-bold text-sky-800 text-2xl">航行月：</span>}
              <select aria-label="月份" value={activeStatMonth} onChange={(e) => setActiveStatMonth(e.target.value)} className="bg-white border-2 border-sky-300 text-sky-700 rounded-xl px-2 py-1 font-black text-xl outline-none cursor-pointer hover:bg-sky-50 transition-colors">
                {["8月", "9月", "10月", "11月", "12月", "1月", "2月", "3月", "4月", "5月", "6月", "7月"].map(m => <option key={m} value={m}>{isJg83 ? m : m.replace('月', ' 月')}</option>)}
              </select>
            </div>
            {isJg83 && <div className="w-px h-8 bg-sky-200 mx-1"></div>}
            
            <div className={isJg83 ? "flex items-center gap-2 overflow-x-auto max-w-[40vw] scrollbar-hide py-1 flex-row" : "jg82-days"}>
              {recordedDates
                .filter(d => parseInt(d.split('-')[1]) === parseInt(activeStatMonth))
                .sort((a,b) => b.localeCompare(a))
                .map(d => (
                  <button key={d} onClick={() => { setViewDate(new Date(d)); setIsEditing(false); }} className={`px-6 py-2 rounded-2xl text-2xl font-black transition-all shrink-0 ${formatDate(viewDate) === d ? 'bg-sky-600 text-white shadow-lg scale-105' : 'bg-white text-sky-400 border border-sky-100 hover:bg-sky-50'}`}>
                    {d.split('-')[2]}
                  </button>
              ))}
            </div>
          </div>
          
          {user && (
            <div className={isJg83 ? "flex items-center gap-3" : "jg82-date-actions"}>
              <button onClick={() => handleDeleteDate(formatDate(viewDate))} className="p-3 bg-rose-100 text-rose-600 rounded-2xl hover:bg-rose-500 hover:text-white transition-all shadow-sm" title="刪除當前日期"><Trash2 size={32}/></button>
              <div className="flex bg-white p-1.5 rounded-2xl items-center shadow-inner border border-sky-100">
                <button onClick={() => { const d = new Date(viewDate); d.setDate(d.getDate() - 1); setViewDate(d); setIsEditing(false); }} className="p-2 hover:bg-sky-50 rounded-xl transition-all"><ChevronLeft size={36}/></button>
                <span className="text-3xl font-black px-6 text-sky-800">{formatDate(viewDate)}</span>
                <button onClick={() => { const d = new Date(viewDate); d.setDate(d.getDate() + 1); setViewDate(d); setIsEditing(false); }} className="p-2 hover:bg-sky-50 rounded-xl transition-all"><ChevronRight size={36}/></button>
              </div>
              <button onClick={handleCreateDate} disabled={isCreatingDate}
                className="p-3 bg-emerald-100 text-emerald-600 rounded-2xl hover:bg-emerald-500 hover:text-white transition-all shadow-sm disabled:opacity-60"
                title="在此日期新增任務" aria-label="新增日期"><Plus size={32}/></button>
              {isJg83 && (<button onClick={openCalendar} className={`p-3 rounded-2xl transition-all shadow-sm ${showCalendarPicker ? 'bg-sky-600 text-white' : 'bg-sky-100 text-sky-600 hover:bg-sky-200'}`} title="快速找日期"><CalendarDays size={32}/></button>)}
              <button onClick={() => setShowMoodRadar(true)} className="p-3 bg-indigo-100 text-indigo-600 rounded-2xl hover:bg-indigo-500 hover:text-white transition-all shadow-sm" title="開啟班級氣象雷達"><Radar size={32}/></button>
              <button onClick={() => setShowBroadcastEditor(true)} className="p-3 bg-amber-100 text-amber-600 rounded-2xl hover:bg-amber-500 hover:text-white transition-all shadow-sm" title="發布全域廣播"><Megaphone size={32}/></button>
              {!isJg83 && (
                <button ref={calendarButton} onClick={openCalendar} aria-label="月曆" title="月曆" aria-expanded={showCalendarPicker}
                  className={showCalendarPicker ? 'jg82-calendar is-active' : 'jg82-calendar'}>
                  <CalendarDays size={27} />
                </button>
              )}
              {!isJg83 && isTeacher(user) && (
                <button ref={settingsButton} type="button" className="jg82-settings-gear" title="教師設定"
                  aria-label="教師設定" aria-haspopup="dialog" aria-expanded={Boolean(teacherSettings)} onClick={openTeacherSettings}>
                  <Settings size={30} />
                </button>
              )}
            </div>
          )}
        </div>

        {showCalendarPicker && (
          <div ref={calendarPopup} className={`absolute right-8 top-full mt-2 bg-white border-4 border-sky-200 rounded-[2rem] shadow-2xl z-[200] p-6 w-80 animate-in fade-in slide-in-from-top-4 ${isJg83 ? "" : "jg82-calendar-popup"}`}>
            <div className="flex justify-between items-center mb-6">
              <button onClick={() => { const d = new Date(pickerDate); d.setMonth(d.getMonth() - 1); setPickerDate(d); }} className="p-1 hover:bg-sky-50 rounded-lg text-sky-600"><ChevronLeft size={28}/></button>
              <h4 className="text-2xl font-black text-sky-800">{pickerDate.getFullYear()}年 {pickerDate.getMonth() + 1}月</h4>
              <button onClick={() => { const d = new Date(pickerDate); d.setMonth(d.getMonth() + 1); setPickerDate(d); }} className="p-1 hover:bg-sky-50 rounded-lg text-sky-600"><ChevronRight size={28}/></button>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {['日','一','二','三','四','五','六'].map(w => <div key={w} className="text-center font-bold text-slate-400 py-1">{w}</div>)}
              {(() => {
                const year = pickerDate.getFullYear(); const month = pickerDate.getMonth(); const firstDay = new Date(year, month, 1).getDay(); const daysInMonth = new Date(year, month + 1, 0).getDate(); const days = [];
                for (let i = 0; i < firstDay; i++) days.push(<div key={`empty-${i}`} />);
                for (let d = 1; d <= daysInMonth; d++) {
                  const dKey = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
                  const hasData = recordedDates.includes(dKey);
                  days.push(
                    <button key={d} onClick={() => { setViewDate(new Date(dKey)); setShowCalendarPicker(false); setIsEditing(false); }} className={`aspect-square rounded-xl text-lg font-bold flex flex-col items-center justify-center transition-all ${formatDate(viewDate) === dKey ? 'bg-sky-600 text-white' : hasData ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'text-slate-300 hover:bg-slate-50'}`}>
                      {d}
                      {hasData && <Anchor size={10} className={formatDate(viewDate) === dKey ? 'text-white' : 'text-sky-400'}/>}
                    </button>
                  );
                }
                return days;
              })()}
            </div>
          </div>
        )}
      </header>

      {isJg83 && classroomError && !activeStudent && <p role="alert" className="text-center text-xl font-bold text-rose-700">{classroomError}</p>}
      {!isJg83 && isTeacher(user) && teacherSettings && (
        <Jg82TeacherSettings tags={quickTags} routineHistory={teacherSettings.history}
          earliestDate={teacherSettings.earliestDate}
          showRoutines={selectedAcademicYear === JG82_ROUTINE_YEAR}
          routineUnavailable={!teacherSettings.ready || !routineSettings.ready}
          onClose={closeTeacherSettings} onSaveRoutines={saveRoutineNames}
          onSaveTags={tags => {
            localStorage.setItem(JG82_QUICK_TAGS_KEY, JSON.stringify(tags));
            setJg82QuickTags(tags);
            closeTeacherSettings();
          }} />
      )}

      <main className={`flex flex-col lg:flex-row p-4 gap-2 print:hidden items-stretch pb-12 ${isJg83 ? "" : "jg82-dashboard"} ${!isJg83 && isEditing ? "jg82-editing" : ""}`}>
        <div style={{ width: `${w1}%` }} className="jg82-panel bg-white rounded-[3rem] shadow-sm p-5 flex flex-col border border-sky-50 shrink-0">
          <h2 className="text-3xl font-black mb-6 text-sky-800 flex items-center gap-3 px-2 shrink-0"><UserCheck size={40}/> 航海員簽到</h2>
          <div className="jg82-signins grid grid-cols-2 gap-4 flex-1">
            {students.map(s => {
              const d = attendance[s.id];
              const attStat = getFinalAttStatus(s.id, d);
              let color = 'bg-slate-50 text-slate-300 border-slate-100';
              let textStatus = '未簽到';
              if (!isPublished) { color = 'bg-slate-100 text-slate-400 opacity-60 cursor-not-allowed'; }
              else if (attStat === 'on-time') { color = 'bg-emerald-50 text-emerald-600 border-emerald-200 shadow-sm'; textStatus = d?.checkinTime || '準時'; }
              else if (attStat === 'late') { color = 'bg-pink-50 text-pink-600 border-pink-200 shadow-sm'; textStatus = d?.checkinTime || '遲到'; }
              else if (attStat === 'sick') { color = 'bg-purple-50 text-purple-700 border-purple-100 shadow-sm'; textStatus = '病假'; }
              else if (attStat === 'personal') { color = 'bg-orange-50 text-orange-700 border-orange-100 shadow-sm'; textStatus = '事假'; }
              
              return (
                <button 
                  key={s.id} 
                  disabled={!isPublished || (isJg83 && !canRead)}
                  onClick={() => { 
                    const isToday = formatDate(viewDate) === formatDate(new Date());
                    const openDateTime = new Date(`${formatDate(viewDate)}T07:00:00`);
                    const closeDateTime = new Date(`${formatDate(viewDate)}T17:30:00`);
                    const isWithinTimeWindow = isToday && currentTime >= openDateTime && currentTime <= closeDateTime;
                    const canCheckIn = user || (isJg83 ? canStudentCheckIn(currentTime) : isWithinTimeWindow);
                    const canDoMood = isToday || user;

                    if (!d?.mood && canCheckIn && canDoMood) {
                        setMoodModalStudent(s);
                    } else {
                        setSelectedTasks(getInitialSelectedTasks(d)); 
                        setActiveStudent(s); 
                    }
                  }} 
                  className={`min-h-[96px] rounded-[1.8rem] flex flex-col items-center justify-center transition-all border-b-8 active:border-b-0 relative overflow-hidden ${color}`}
                >
                  {d?.mood && <span className="absolute top-2 right-3 text-3xl opacity-80" title="今日心情">{getMoodEmoji(d.mood.quadrant)}</span>}
                  <span className="jg82-signin-name text-5xl font-black">{maskName(s.name)}</span>
                  {d?.checkinTime && <span className={`jg82-signin-time text-2xl font-black mt-1 ${attStat === 'late' ? 'text-pink-700' : (attStat === 'on-time' ? 'text-emerald-500' : '')}`}>{textStatus}</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="w-4 mx-1 cursor-col-resize flex items-center justify-center hover:bg-sky-200 rounded-full transition-colors group shrink-0" onMouseDown={(e) => { const startX = e.clientX; const startW = w1; const move = (ev) => setW1(Math.max(15, Math.min(startW + ((ev.clientX - startX) / window.innerWidth) * 100, 40))); const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); }; document.addEventListener('mousemove', move); document.addEventListener('mouseup', up); }}><GripVertical className="text-sky-300 group-hover:text-sky-600"/></div>

        <div style={{ width: `${w2}%` }} className="jg82-panel bg-white rounded-[3rem] shadow-sm p-5 flex flex-col border border-sky-50 shrink-0">
          <h2 className="text-3xl font-black mb-6 text-sky-800 flex items-center gap-3 px-2 shrink-0"><LayoutDashboard size={40}/> 今日任務進度</h2>
          <div className="jg82-progress flex flex-col gap-4 flex-1 justify-between">
            {students.map(s => {
              const d = attendance[s.id];
              const hw = d?.completedTasks || {};
              const comp = prevTasks.filter(t => { 
  const cleanT = typeof t === 'string' ? t.trim() : (t.text?.trim() || ""); 
  const stat = getFinalTaskStatus(s.id, t, d);
  return stat === 'done' || stat === 'late' || stat === 'exempt'; 
}).length;
              const total = prevTasks.length;
              const isFull = comp === total && total > 0;
              const progress = total > 0 ? (comp / total) * 100 : 0;
              const barColor = isFull ? 'bg-[#E6BE8A]' : 'bg-[#0077BE]';
              return (
                <div key={s.id} onClick={() => setViewOnlyStudent({ student: s, tasks: hw })} className={`min-h-[48px] flex items-center px-4 rounded-[1.2rem] border transition-all cursor-pointer ${isFull ? 'bg-orange-50 border-orange-100 shadow-sm' : 'bg-slate-50 border-slate-200'}`}>
                  <span className="text-3xl font-black text-sky-900 w-28 truncate">{maskName(s.name)}</span>
                  <div className="flex-1 h-7 bg-slate-200 rounded-full mx-4 relative overflow-hidden shadow-inner border border-slate-100">
                    <div className={`h-full transition-all duration-1000 ease-out relative ${barColor}`} style={{ width: `${progress}%` }}>
                      {progress > 0 && <div className="absolute right-1 top-1/2 -translate-y-1/2 pr-1 animate-bounce"><Ship size={16} className="text-white drop-shadow-md" /></div>}
                      <div className="absolute inset-0 opacity-20 bg-[url('https://www.transparenttextures.com/patterns/waves.png')]"></div>
                    </div>
                  </div>
                  <span className={`text-3xl font-black w-20 text-right ${isFull ? 'text-orange-700' : 'text-slate-500'}`}>{comp}/{total}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="w-4 mx-1 cursor-col-resize flex items-center justify-center hover:bg-sky-200 rounded-full transition-colors group shrink-0" onMouseDown={(e) => { const startX = e.clientX; const startW = w2; const move = (ev) => setW2(Math.max(15, Math.min(startW + ((ev.clientX - startX) / window.innerWidth) * 100, 40))); const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); }; document.addEventListener('mousemove', move); document.addEventListener('mouseup', up); }}><GripVertical className="text-sky-300 group-hover:text-sky-600"/></div>

        <div className="jg82-tasks flex-1 bg-[#0C4A6E] rounded-[3rem] shadow-xl p-8 text-white flex flex-col shrink-0 min-w-0 relative overflow-hidden">
          <Anchor size={200} className="absolute -bottom-10 -right-10 text-white/5 rotate-12 pointer-events-none" />
          <div className="jg82-task-heading flex justify-between items-center mb-6 border-b border-white/20 pb-4 shrink-0 relative z-10">
            <div className={isJg83 ? 'contents' : 'jg82-task-title flex items-center gap-2'}>
              <h2 className="text-4xl font-black flex items-center gap-4 text-sky-200 drop-shadow-md"><ScrollText size={48}/> 任務發布區</h2>
            </div>
            <div className="jg82-task-controls flex items-center gap-4">
              <div className="flex items-center gap-2 bg-white/10 p-2 rounded-2xl shadow-inner border border-white/10">
                <button onClick={() => setUseBiauKai(!useBiauKai)} className={`p-2 rounded-xl transition-all ${useBiauKai ? 'bg-sky-500 text-white shadow-lg' : 'hover:bg-white/20 text-sky-200'}`} title="切換標楷體"><Type size={24}/></button>
                <div className="w-px h-6 bg-white/20 mx-1" /><button onClick={() => setFontSize(f => Math.max(20, f-4))} className="p-2 hover:bg-white/20 rounded-xl transition-all text-sky-100"><Minus/></button><button onClick={() => setFontSize(f => Math.min(100, f+4))} className="p-2 hover:bg-white/20 rounded-xl transition-all text-sky-100"><Plus/></button>
                <div className="w-px h-6 bg-white/20 mx-1" /><button onClick={() => setLineHeight(l => Math.max(0.7, l-0.1))} className="p-2 hover:bg-white/20 rounded-xl transition-all text-sky-100"><ArrowDown size={24}/></button><button onClick={() => setLineHeight(l => Math.min(3.0, l+0.1))} className="p-2 hover:bg-white/20 rounded-xl transition-all text-sky-100"><ArrowUp size={24}/></button>
              </div>
              {user && (
                <button 
                  onClick={async () => {
                    if (isSavingHomework) return;
                    if (isEditing) {
                      setIsSavingHomework(true);
                      try {
                        const dateKey = formatDate(viewDate);
                        const prefix = selectedAcademicYear === '114' ? '' : `${selectedAcademicYear}_`;
                        const annColName = `${prefix}announcements`;
                        const newItems = isNewHomeworkDate(dateKey)
                          ? editingItems.filter(item => taskText(item)).map(item => ({
                              ...item, id: item.id || createHomeworkId(), text: taskText(item), colorIdx: item.colorIdx ?? 0
                            }))
                          : announcementText.split('\n').filter(t => t.trim()).map(t => ({text: t.trim(), colorIdx: 0}));
                        await setDoc(doc(db, annColName, dateKey), {items: newItems, date: dateKey}, {merge: true});
                        setIsEditing(false);
                      } catch (error) {
                        console.error('儲存作業失敗', error);
                        alert('儲存失敗，編輯內容仍保留，請確認網路後重試。');
                      } finally { setIsSavingHomework(false); }
                    } else {
                      const dateKey = formatDate(viewDate);
                      if (isNewHomeworkDate(dateKey)) {
                        setEditingItems((displayItems || []).map(item => {
                          const base = typeof item === 'string' ? {text:item,colorIdx:0} : {...item};
                          return base.id ? base : {...base, id:createHomeworkId(), legacyText:taskText(base)};
                        }));
                      } else {
                        setAnnouncementText((displayItems || []).map(taskText).join('\n'));
                      }
                      setIsEditing(true);
                    }
                  }}
                  className="bg-emerald-500 hover:bg-emerald-400 px-8 py-3 rounded-2xl font-black text-2xl shadow-lg transition-transform active:scale-95 text-white"
                >
                  {isEditing ? '儲存任務' : '編輯任務'}
                </button>
              )}
            </div>
          </div>
          {isEditing && (
            <div className="flex flex-wrap gap-2 mb-4 animate-fade-in pr-2 shrink-0 relative z-10">
              {quickTags.map(t => <button key={t} onClick={() => isNewHomeworkDate(formatDate(viewDate)) ? setEditingItems(p => [...p, {id:createHomeworkId(), text:t, colorIdx:0}]) : setAnnouncementText(p => p ? p + '\n' + t : t)} className="px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-xl font-bold hover:bg-white/30 transition-all">{t}</button>)}
            </div>
          )}
          <div className="jg82-task-card flex-1 bg-black/20 rounded-[2.5rem] p-8 shadow-inner relative z-10 backdrop-blur-sm border border-white/5 overflow-y-auto">
            {isEditing ? (
              isNewHomeworkDate(formatDate(viewDate)) ? (
                <div className="flex flex-col gap-3">
                  {editingItems.map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-3 bg-white/10 rounded-2xl p-3"
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => { e.preventDefault(); if (draggedHomeworkIndex === null) return; setEditingItems(old => {const next=[...old]; const [moved]=next.splice(draggedHomeworkIndex,1); next.splice(idx,0,moved); return next;}); setDraggedHomeworkIndex(null); }}>
                      <span draggable onDragStart={() => setDraggedHomeworkIndex(idx)} onDragEnd={() => setDraggedHomeworkIndex(null)} className="cursor-grab touch-none p-2" title="拖曳排序"><GripVertical size={28}/></span>
                      <input value={item.text} onChange={e => setEditingItems(old => old.map((t,i) => i === idx ? {...t,text:e.target.value} : t))} className="min-w-0 flex-1 rounded-xl bg-white text-slate-900 p-3 text-2xl font-bold" placeholder="作業名稱或備註" />
                      <button onClick={() => setEditingItems(old => old.filter((_,i) => i !== idx))} className="p-2 rounded-xl bg-rose-600 text-white" title="刪除這一項"><Trash2 size={26}/></button>
                    </div>
                  ))}
                  <button onClick={() => setEditingItems(old => [...old,{id:createHomeworkId(),text:'',colorIdx:0}])} className="rounded-xl bg-sky-600 p-4 text-2xl font-bold text-white flex items-center justify-center gap-2"><Plus/> 新增作業或備註</button>
                </div>
              ) : (
                <textarea value={announcementText} onChange={e => setAnnouncementText(e.target.value)} style={{ fontFamily: useBiauKai ? '"BiauKai", "DFKai-SB", "標楷體", serif' : 'inherit' }} className="flex-1 bg-transparent text-white outline-none leading-relaxed text-4xl w-full min-h-[400px] font-black" placeholder="輸入今日任務..." />
              )
            ) : (
              <div 
                style={{ 
                  fontSize: isJg83 ? `${fontSize}px` : `calc(${fontSize}px * var(--jg82-task-scale))`,
                  lineHeight: lineHeight, 
                  fontFamily: useBiauKai ? '"BiauKai", "DFKai-SB", "標楷體", serif' : 'inherit',
                  fontWeight: useBiauKai ? '400' : '900'
                }} 
                className={useBiauKai ? 'font-normal' : 'font-black'}
              >
                {(() => {
                  let taskCounter = 0;
                  if (!displayItems || displayItems.length === 0) return null;

                  return displayItems.map((item, i) => {
                    const text = item?.text || "";
                    const cIdx = item?.colorIdx || 0;
                    const isNote = text.startsWith('※') || text.startsWith(' ');
                    if (!isNote && text.trim() !== "") taskCounter++;

                    return (
                      <div key={i} className="jg82-task-row flex items-start gap-8 mb-4 last:mb-0 transition-all select-text">
                        {!isNote && text.trim() !== "" ? (
                          <span className="flex-shrink-0 w-12 h-12 bg-yellow-400 rounded-full flex items-center justify-center text-yellow-900 text-2xl shadow-lg border-4 border-yellow-200 font-sans font-black">
                            {taskCounter}
                          </span>
                        ) : null}
                        
                        <span 
                          onClick={() => cycleHighlighter(i)} 
                          className="cursor-pointer px-2 rounded-md transition-all duration-300" 
                          style={{ 
                            backgroundColor: highlighterColors[cIdx], 
                            color: '#FFFFFF', 
                            textShadow: cIdx > 0 ? '1px 1px 3px rgba(0,0,0,0.8)' : 'none',
                            fontWeight: useBiauKai ? '400' : '900',
                            marginLeft: isNote ? '0' : '0' 
                          }}
                        >
                          {text.trim()}
                        </span>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        </div>
      </main>

      <section className="mx-4 mb-12 bg-white rounded-[3rem] p-8 shadow-2xl border-4 border-sky-100 flex flex-col print:hidden">
        <div className="flex flex-col gap-4 mb-6 px-2 border-b-2 border-sky-100 pb-6">
          <div className="flex justify-between items-center">
            <h3 className="text-4xl font-black text-sky-900 flex items-center gap-5">
              <Calendar size={48} className="text-sky-600"/> 學習表現分析報表
            </h3>
            <div className="flex gap-4 items-center">
              <div className="flex items-center gap-2 bg-sky-50 p-2 rounded-2xl border-2 border-sky-200 shadow-sm">
                <input type="date" value={reportStart} onChange={(e) => setReportStart(e.target.value)} className="bg-transparent text-sky-700 font-black text-xl outline-none cursor-pointer px-2" />
                <span className="text-sky-400 font-bold">至</span>
                <input type="date" value={reportEnd} onChange={(e) => setReportEnd(e.target.value)} className="bg-transparent text-sky-700 font-black text-xl outline-none cursor-pointer px-2" />
              </div>
              {user && <button onClick={handleExportCSV} className="flex items-center gap-3 bg-green-600 text-white px-6 py-2.5 rounded-2xl font-black text-xl hover:bg-green-700 shadow-xl transition-all active:scale-95"><DownloadCloud size={24}/> 匯出 CSV</button>}
              {user && <button onClick={() => window.print()} className="flex items-center gap-3 bg-indigo-600 text-white px-6 py-2.5 rounded-2xl font-black text-xl hover:bg-indigo-700 shadow-xl transition-all active:scale-95"><Printer size={24}/> 列印通知單</button>}
            </div>
          </div>

          {/* 列印排版控制面板 */}
          {user && (
            <div className="bg-sky-50/70 p-4 rounded-2xl border border-sky-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="text-xl font-black text-sky-900">列印版面：</span>
                <div className="flex items-center bg-white p-1 rounded-xl border border-sky-300">
                  <button
                    onClick={() => setPrintLayoutMode('duo')}
                    className={`px-4 py-1.5 rounded-lg text-lg font-bold transition-all ${printLayoutMode === 'duo' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:text-sky-700'}`}
                  >
                    省紙雙人模式 (一頁2人)
                  </button>
                  <button
                    onClick={() => setPrintLayoutMode('single')}
                    className={`px-4 py-1.5 rounded-lg text-lg font-bold transition-all ${printLayoutMode === 'single' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:text-sky-700'}`}
                  >
                    獨立滿版模式 (一人A4)
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xl font-black text-sky-900 mr-1">列印對象：</span>
                <button
                  onClick={() => {
                    if (selectedPrintStudents.length === students.length) {
                      setSelectedPrintStudents([]);
                    } else {
                      setSelectedPrintStudents(students.map(s => s.id));
                    }
                  }}
                  className="px-3 py-1 bg-sky-200 text-sky-800 rounded-lg text-base font-black hover:bg-sky-300 transition-colors mr-2"
                >
                  {selectedPrintStudents.length === students.length ? '取消全選' : '全選'}
                </button>
                {students.map(s => {
                  const isChecked = selectedPrintStudents.includes(s.id);
                  return (
                    <label key={s.id} className={`px-2.5 py-1 rounded-lg text-base font-bold cursor-pointer transition-all border ${isChecked ? 'bg-sky-600 text-white border-sky-700' : 'bg-white text-slate-500 border-slate-300'}`}>
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedPrintStudents(prev => [...prev, s.id]);
                          } else {
                            setSelectedPrintStudents(prev => prev.filter(id => id !== s.id));
                          }
                        }}
                      />
                      {s.id}. {s.name}
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <div className="overflow-auto rounded-[2rem] border-2 border-sky-50">
          <table className="w-full text-center table-fixed border-collapse">
            <thead className="text-white shadow-md">
              <tr className="text-2xl font-black"><th className="p-5 bg-sky-950 border-r border-sky-800 sticky left-0 z-50 w-48 text-left pl-10">姓名</th><th className="p-5 bg-sky-700 border-r border-sky-600 w-[35%]">出席狀況</th><th className="p-5 bg-blue-600">任務繳交 (天數)</th></tr>
            </thead>
            <tbody className="divide-y divide-sky-100">
              {students.map(s => {
                const sData = monthlyStats[s.id];
                return (
                  <tr key={s.id} className="hover:bg-sky-50/50 transition-colors cursor-pointer group" onClick={() => sData && setViewOnlyStudent({ student: s, isHistory: true })}>
                    <td className="p-5 text-3xl font-black text-sky-900 border-r-2 border-sky-50 sticky left-0 z-10 bg-white text-left pl-10 group-hover:text-sky-600 group-hover:bg-sky-50/50 transition-all">{maskName(s.name)}</td>
                    <td className="p-5 border-r-2 border-sky-50">
                        <div className="flex justify-center items-center gap-6 text-2xl font-black">
                            <div className="flex items-center gap-2 text-emerald-600">
                                <CheckCircle2 size={28}/> 準時: <span className="inline-block w-8 text-right tabular-nums">{sData ? sData.onTime : '--'}</span>
                            </div>
                            <div className="flex items-center gap-2 text-pink-500">
                                <Clock size={28}/> 遲到: <span className="inline-block w-8 text-right tabular-nums">{sData ? sData.late : '--'}</span>
                            </div>
                            <div className="flex items-center gap-2 text-slate-400">
                                <UserMinus size={28}/> 未到: <span className="inline-block w-8 text-right tabular-nums">{sData ? (sData.sick + sData.personal) : '--'}</span>
                            </div>
                        </div>
                    </td>
                    <td className="p-5">
                        <div className="flex justify-center items-center gap-10 text-2xl font-black">
                            <div className="flex items-center gap-2 text-blue-600">
                                <Trophy size={32} className="text-blue-500"/> 齊全: <span className="inline-block w-8 text-right tabular-nums">{sData ? sData.fullDoneDays : '--'}</span>
                            </div>
                            <div className="flex items-center gap-2 text-amber-500">
                                <History size={32}/> 遲交: <span className="inline-block w-8 text-right tabular-nums">{sData ? sData.lateDays : '--'}</span>
                            </div>
                            <div className="flex items-center gap-2 text-rose-500">
                                <AlertTriangle size={32}/> 缺交: <span className="inline-block w-8 text-right tabular-nums">{sData ? sData.missingDays : '--'}</span>
                            </div>
                        </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {(activeStudent || viewOnlyStudent) && (() => {
        const targetId = activeStudent ? activeStudent.id : viewOnlyStudent.student.id;
        const liveMonthData = monthlyStats[targetId];
        return (
          <div className="fixed inset-0 bg-sky-900/95 backdrop-blur-xl z-[300] flex items-center justify-center p-8 print:hidden">
            <div className="bg-white rounded-[4rem] w-full max-w-[90vw] p-10 shadow-2xl relative flex flex-col max-h-[90vh] border-[12px] border-sky-100/50">
              
              <div className="flex justify-between items-center mb-6 border-b-4 border-sky-50 pb-6 shrink-0">
                <h3 className="text-6xl font-black text-sky-900 leading-none flex items-center gap-6">
                    {maskName(activeStudent?.name || viewOnlyStudent?.student.name)} 
                    <span className="text-2xl text-sky-500 font-bold tracking-widest bg-sky-50 px-4 py-2 rounded-full border border-sky-100">
                        {viewOnlyStudent?.isHistory ? `區間學習歷程` : `任務確認 - ${formatDate(viewDate)}`}
                    </span>
                    
                    {activeStudent && (
                        <button 
                            onClick={() => {
                                const s = activeStudent;
                                setActiveStudent(null);
                                setMoodModalStudent(s);
                            }}
                            className="ml-4 text-2xl font-bold bg-amber-100 text-amber-700 border-2 border-amber-200 px-5 py-2 rounded-2xl hover:bg-amber-200 transition-all flex items-center gap-2 active:scale-95 shadow-sm"
                            title="重新選擇今日心情"
                        >
                            🌤️ 修改今日心情
                        </button>
                    )}
                </h3>
                <button onClick={() => { setActiveStudent(null); setViewOnlyStudent(null); }} className="text-slate-300 hover:text-red-500 transition-all transform hover:rotate-90 bg-slate-50 rounded-full p-2"><XCircle size={64}/></button>
              </div>

              <div className="flex-1 overflow-y-auto pr-4 custom-scrollbar">
                {viewOnlyStudent?.isHistory ? (
                  <div className="space-y-3">
                      {liveMonthData && Object.entries(liveMonthData.dailyRecords).sort((a,b)=>b[0].localeCompare(a[0])).map(([date, rec]) => (
                          <div key={date} className="p-4 bg-slate-50 rounded-3xl border-2 border-slate-100 flex flex-col gap-3 shadow-sm">
                              <div className="flex items-center justify-between border-b-2 border-slate-200 pb-2">
                                  <span className="text-4xl font-black text-sky-800">{date}</span>{getStatusDisplay(rec.att, 'att')}
                              </div>
                              <div className="flex gap-2 flex-wrap pt-1">
                                  {rec.mood && (
                                      <span className="px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-2xl font-bold shadow-sm flex items-center gap-2" title="打卡時的心情">
                                        {getMoodEmoji(rec.mood.quadrant)} {rec.mood.word}
                                      </span>
                                  )}
                                  {rec.allDone && <span className="text-3xl font-black text-blue-600 flex items-center gap-2"><CheckCircle2 size={32}/> 任務齊全</span>}
                                  {rec.missingList.map(m => <span key={`m-${m}`} className="px-4 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-2xl font-bold shadow-sm">{m} (缺交)</span>)}
                                  {rec.lateList.map(l => <span key={`l-${l}`} className="px-4 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl text-2xl font-bold shadow-sm">{l} (遲交)</span>)}
                              </div>
                          </div>
                      ))}
                  </div>
                ) : viewOnlyStudent && user ? (
                  <div className="flex flex-col gap-6">
                    <div className="bg-slate-50 rounded-[2rem] p-6 border-2 border-slate-200 flex items-center gap-6"><span className="text-4xl font-black text-slate-700">出席狀態：</span><button onClick={() => cycleManualAtt(targetId)} className="flex items-center gap-3 transition-transform active:scale-95 hover:opacity-80">{getStatusDisplay(getFinalAttStatus(targetId, attendance[targetId]), 'att')}{attendance[targetId]?.manualAtt && <span className="text-xl font-bold text-indigo-500 flex items-center gap-1 bg-indigo-50 px-3 py-1 rounded-full"><Edit3 size={20}/> 手動修改</span>}</button></div>
                    <div className="grid grid-cols-3 gap-4">{prevTasks.map((t, idx) => { const cleanT = typeof t === 'string' ? t.trim() : (t.text?.trim() || ""); const d = attendance[targetId]; const fStat = getFinalTaskStatus(targetId, t, d); const isManual = !!taskManualStatus(d, t); return (<div key={idx} className="bg-white border-4 border-slate-100 rounded-[2rem] p-6 flex justify-between items-center shadow-sm hover:border-sky-200 transition-colors"><span className="text-4xl font-black text-slate-800 truncate pr-4">{cleanT}</span><button onClick={() => cycleManualTask(targetId, t)} className="flex items-center gap-3 shrink-0 transition-transform active:scale-95 hover:opacity-80">{getStatusDisplay(fStat, 'task')}{isManual && <span className="text-lg text-indigo-500"><Edit3 size={18}/></span>}</button></div>)})}</div>
                  </div>
                ) : (
                  activeStudent ? (() => {
  // 將任務分流為：作業（前半段）與自主常規（後半段）
  const assignmentTasks = prevTasks.filter(task => !task?.isRoutine);
  const routineTasks = prevTasks.filter(task => task?.isRoutine);

  return (
    <div className="flex flex-col gap-6">
      {/* 上半部：昨日指派作業 */}
      <div className="bg-slate-50 p-6 rounded-[2.5rem] border-2 border-slate-200">
        <h4 className="text-3xl font-black text-sky-800 mb-4 flex items-center gap-3">
          📝 昨日指派作業
        </h4>
        {assignmentTasks.length > 0 ? (
          <div className="grid grid-cols-3 gap-4">
            {assignmentTasks.map((t, idx) => {
              const cleanT = typeof t === 'string' ? t.trim() : (t.text?.trim() || "");
              const key = taskKey(t);
              const isChecked = Object.prototype.hasOwnProperty.call(selectedTasks,key) ? !!selectedTasks[key] : (!!t?.legacyText && !!selectedTasks[t.legacyText]);
              return (
                <label key={idx} className={`p-5 rounded-2xl border-4 flex items-center gap-4 transition-all active:scale-95 cursor-pointer shadow-sm ${isChecked ? 'bg-blue-50 border-blue-500 text-blue-800 shadow-inner' : 'bg-white border-slate-300 text-slate-700 hover:border-blue-300 hover:bg-slate-50'}`}>
                  <input type="checkbox" checked={isChecked} onChange={(e) => setSelectedTasks(prev => ({...prev, [key]: e.target.checked, ...(t?.legacyText ? {[t.legacyText]: false} : {})}))} className="w-9 h-9 accent-blue-600 cursor-pointer" />
                  <span className="text-3xl font-black leading-tight truncate">{cleanT}</span>
                </label>
              );
            })}
          </div>
        ) : (
          <div className="py-6 text-center text-2xl font-bold text-slate-400 bg-white rounded-2xl border border-slate-200">
            🌱 昨日無特別指派作業
          </div>
        )}
      </div>

      {/* 下半部：自主常規檢核（固定3項） */}
      {routineTasks.length > 0 && (
        <div className="bg-amber-50/60 p-6 rounded-[2.5rem] border-2 border-amber-200">
          <h4 className="text-3xl font-black text-amber-800 mb-4 flex items-center gap-3">
            ⚓ 每日自主常規
          </h4>
          <div className="grid grid-cols-3 gap-4">
            {routineTasks.map((t, idx) => {
              const cleanT = typeof t === 'string' ? t.trim() : (t.text?.trim() || "");
              const key = taskKey(t);
              const isChecked = !!selectedTasks[key];
              return (
                <label key={idx} className={`p-5 rounded-2xl border-4 flex items-center gap-4 transition-all active:scale-95 cursor-pointer shadow-sm ${isChecked ? 'bg-amber-100 border-amber-500 text-amber-900 shadow-inner' : 'bg-white border-amber-200 text-slate-700 hover:border-amber-300 hover:bg-amber-50/50'}`}>
                  <input type="checkbox" checked={isChecked} onChange={(e) => setSelectedTasks({...selectedTasks, [key]: e.target.checked})} className="w-9 h-9 accent-amber-600 cursor-pointer" />
                  <span className="text-3xl font-black leading-tight truncate">{cleanT}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
})() : (
  <div className="col-span-3 flex flex-col items-center justify-center py-10 w-full h-full">
    {(() => {
      const d = attendance[targetId];
      const missingTasks = prevTasks.filter(t => getFinalTaskStatus(targetId, t, d) === 'missing');
      const isAllDone = missingTasks.length === 0 && prevTasks.length > 0;
      return isAllDone ? (
        <div className="flex flex-col items-center gap-6 animate-fade-in my-auto">
          <Smile size={200} className="text-blue-500 drop-shadow-xl animate-bounce" />
          <p className="text-6xl font-black text-blue-600 tracking-wider">今日任務已繳交</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-6 w-full px-4">
          <div className="col-span-3 border-b-4 border-red-100 pb-4 mb-4 flex items-center gap-4">
            <XOctagon size={48} className="text-red-600" />
            <p className="text-5xl font-black text-red-600">目前尚有缺交任務：</p>
          </div>
          {missingTasks.map((t, idx) => (
            <div key={idx} className="p-8 bg-red-50 border-[3px] border-red-500 rounded-[2.5rem] flex items-center gap-6 shadow-sm">
              <span className="text-4xl font-black text-red-700">{typeof t === 'string' ? t.trim() : t.text.trim()}</span>
            </div>
          ))}
        </div>
      );
    })()}
  </div>
)
                )}
              </div>

              {activeStudent && (() => {
                const targetDateStr = formatDate(viewDate);
                const todayStr = formatDate(new Date());
                const isToday = targetDateStr === todayStr;
                
                const openDateTime = new Date(`${targetDateStr}T07:00:00`);
                const closeDateTime = new Date(`${targetDateStr}T17:30:00`);
                
                const isWithinTimeWindow = isToday && currentTime >= openDateTime && currentTime <= closeDateTime;
                const canCheckIn = user || (isJg83 ? canStudentCheckIn(currentTime) : isWithinTimeWindow);

                return (
                  <div className="mt-8 border-t-4 border-slate-50 pt-8 shrink-0">
                    {classroomError && <p role="alert" className="text-center text-xl font-bold text-rose-700">{classroomError}</p>}
                    {!canCheckIn && (
                      <div className="text-center mb-4 animate-bounce">
                        <span className="text-2xl font-black text-rose-500 bg-rose-50 px-6 py-2 rounded-full border-2 border-rose-200">
                          {!isToday ? "⏳ 歷史航程已鎖定，僅供查閱" : "🚢 航道未開放：請於當日 07:00 至 17:30 之間簽到"}
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-6 h-28">
                      <button 
                        disabled={!canCheckIn || savingCheckin}
                        onClick={() => submitCheckin('present')} 
                        className={`${canCheckIn ? 'bg-sky-500 hover:bg-sky-600 shadow-xl active:scale-95' : 'bg-slate-300 cursor-not-allowed opacity-50'} text-white rounded-[2rem] text-4xl font-black transition-all`}
                      >
                        確認打卡
                      </button>
                      <button
                        disabled={!canCheckIn}
                        onClick={() => submitCheckin('sick')} 
                        className={`${canCheckIn ? 'bg-purple-400 hover:bg-purple-500 shadow-md active:scale-95' : 'bg-slate-300 cursor-not-allowed opacity-50'} text-white rounded-[2rem] text-4xl font-black transition-all`}
                      >
                        病假
                      </button>
                      <button
                        disabled={!canCheckIn}
                        onClick={() => submitCheckin('personal')} 
                        className={`${canCheckIn ? 'bg-orange-400 hover:bg-orange-500 shadow-md active:scale-95' : 'bg-slate-300 cursor-not-allowed opacity-50'} text-white rounded-[2rem] text-4xl font-black transition-all`}
                      >
                        事假
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        );
      })()}
      {!isJg83 && (
        <OriginalPrintReport
          students={students.filter(student => selectedPrintStudents.includes(student.id))}
          stats={monthlyStats}
          start={reportStart}
          end={reportEnd}
          layout={printLayoutMode}
        />
      )}
      {isJg83 && <div className="hidden print:block bg-white text-black font-sans p-0 m-0">
        <style dangerouslySetInnerHTML={{ __html: `
          @page {
            size: A4 portrait;
            margin: 6mm 10mm;
          }
          @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .print-page-wrapper {
              page-break-after: always;
              break-after: page;
              box-sizing: border-box;
            }
            .card-no-break {
              page-break-inside: avoid;
              break-inside: avoid;
              box-sizing: border-box;
            }
          }
        `}} />

        {(() => {
          const targetStudents = students.filter(s => selectedPrintStudents.includes(s.id));
          const startStr = reportStart.replace(/-/g, '/');
          const endStr = reportEnd.replace(/-/g, '/');

          // 分頁計算引擎
          const pages = [];
          if (printLayoutMode === 'single') {
            // 強制全班一人一張
            targetStudents.forEach(s => {
              const sd = monthlyStats[s.id] || { issues: [] };
              const issues = sd.issues || [];
              if (issues.length <= 80) {
                pages.push({ type: 'single', student: s, issuesChunk: issues, pageNum: 1, totalPages: 1 });
              } else {
                const totalPages = Math.ceil(issues.length / 80);
                for (let p = 0; p < totalPages; p++) {
                  pages.push({
                    type: 'single',
                    student: s,
                    issuesChunk: issues.slice(p * 80, (p + 1) * 80),
                    pageNum: p + 1,
                    totalPages
                  });
                }
              }
            });
          } else {
            // 智慧分流模式：<= 30 項湊對雙人；> 30 項獨立滿版 A4 不混印
            let duoPool = [];
            targetStudents.forEach(s => {
              const sd = monthlyStats[s.id] || { issues: [] };
              const issues = sd.issues || [];

              if (issues.length > 30) {
                // 大戶：若先前有落單雙人，先結算
                if (duoPool.length > 0) {
                  pages.push({ type: 'duo', items: duoPool });
                  duoPool = [];
                }
                // 獨立分頁（每 80 項一張滿版 A4）
                const totalPages = Math.max(1, Math.ceil(issues.length / 80));
                for (let p = 0; p < totalPages; p++) {
                  pages.push({
                    type: 'single',
                    student: s,
                    issuesChunk: issues.slice(p * 80, (p + 1) * 80),
                    pageNum: p + 1,
                    totalPages
                  });
                }
              } else {
                duoPool.push({ student: s, issuesChunk: issues });
                if (duoPool.length === 2) {
                  pages.push({ type: 'duo', items: duoPool });
                  duoPool = [];
                }
              }
            });
            if (duoPool.length > 0) {
              pages.push({ type: 'duo', items: duoPool });
            }
          }

          return pages.map((pageData, pIdx) => {
            // 情況 1：獨立整張 A4 滿版（大戶同學或強制單人模式）
            if (pageData.type === 'single') {
              const s = pageData.student;
              const sd = monthlyStats[s.id] || { onTime: 0, late: 0, sick: 0, personal: 0, fullDoneDays: 0, lateDays: 0, missingDays: 0 };
              const isMultiPage = pageData.totalPages > 1;
              const isLastOfStudent = pageData.pageNum === pageData.totalPages;

              return (
                <div key={pIdx} className="print-page-wrapper w-full flex flex-col justify-between" style={{ minHeight: '278mm' }}>
                  <div className="card-no-break border-2 border-slate-800 rounded-2xl p-5 bg-white flex flex-col justify-between" style={{ minHeight: '274mm' }}>
                    <div>
                      {/* 抬頭 */}
                      <div className="border-b-2 border-slate-800 pb-2 mb-3 flex justify-between items-baseline">
                        <div className="flex items-baseline gap-2">
                          <h2 className="text-2xl font-black text-slate-900">{s.name} 生活與學習表現紀錄</h2>
                          {isMultiPage && (
                            <span className="text-xs font-bold text-slate-600">
                              (第 {pageData.pageNum} 頁 / 共 {pageData.totalPages} 頁)
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-500">統計期間：{startStr} ～ {endStr}</p>
                      </div>

                      {/* 出席與繳交狀況（第 1 頁顯示） */}
                      {pageData.pageNum === 1 && (
                        <div className="grid grid-cols-2 text-xs font-bold bg-slate-100 p-2.5 rounded-xl mb-3.5 border border-slate-300">
                          <div>出席狀況：準時 {sd.onTime} 天 / 遲到 {sd.late} 天 / 請假 {sd.sick + sd.personal} 天</div>
                          <div>繳交狀況：齊全 {sd.fullDoneDays} 天 / 遲交 {sd.lateDays} 天 / 缺交 {sd.missingDays} 天</div>
                        </div>
                      )}

                      {/* 方格清單：固定 12px (text-xs) */}
                      <div>
                        {pageData.issuesChunk.length > 0 ? (
                          <div className="grid grid-cols-3 gap-x-3 gap-y-2">
                            {pageData.issuesChunk.map((iss, i) => (
                              <div key={i} className="flex items-start text-xs font-medium border border-slate-300 rounded-lg p-1.5 bg-slate-50/50">
                                <span className="inline-block w-3.5 h-3.5 border-2 border-slate-700 rounded-sm mr-1.5 shrink-0 mt-0.5" />
                                <span className="leading-tight break-all">{iss}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="py-12 text-center text-slate-700 font-black text-lg">準時繳交各項作業</div>
                        )}
                      </div>
                    </div>

                    {/* 底部家長簽章欄位（最後一頁才顯示） */}
                    <div className="pt-2 border-t border-slate-200 flex justify-end items-center mt-3">
                      {isLastOfStudent ? (
                        <span className="text-base font-black text-slate-800">
                          家長簽章：___________________________
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-slate-400">
                          (背面／次頁尚有待補作業項目，請翻頁繼續閱讀)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            // 情況 2：雙人省紙池（<= 30 項的學生拼同一張 A4）
            return (
              <div key={pIdx} className="print-page-wrapper w-full flex flex-col justify-between" style={{ minHeight: '278mm' }}>
                {pageData.items.map((item, itemIdx) => {
                  const s = item.student;
                  const sd = monthlyStats[s.id] || { onTime: 0, late: 0, sick: 0, personal: 0, fullDoneDays: 0, lateDays: 0, missingDays: 0 };
                  const isSoloInDuo = pageData.items.length === 1;

                  return (
                    <React.Fragment key={s.id}>
                      <div 
                        className="card-no-break border-2 border-slate-800 rounded-2xl p-4 bg-white flex flex-col justify-between"
                        style={{ minHeight: isSoloInDuo ? '274mm' : '132mm' }}
                      >
                        <div>
                          {/* 抬頭 */}
                          <div className="border-b-2 border-slate-800 pb-1 mb-2 flex justify-between items-baseline">
                            <h2 className="text-xl font-black text-slate-900">{s.name} 生活與學習表現紀錄</h2>
                            <p className="text-xs font-semibold text-slate-500">統計期間：{startStr} ～ {endStr}</p>
                          </div>

                          {/* 出席與繳交狀況 */}
                          <div className="grid grid-cols-2 text-xs font-bold bg-slate-100 p-2 rounded-xl mb-2.5 border border-slate-300">
                            <div>出席狀況：準時 {sd.onTime} 天 / 遲到 {sd.late} 天 / 請假 {sd.sick + sd.personal} 天</div>
                            <div>繳交狀況：齊全 {sd.fullDoneDays} 天 / 遲交 {sd.lateDays} 天 / 缺交 {sd.missingDays} 天</div>
                          </div>

                          {/* 方格清單：固定 12px (text-xs) */}
                          <div>
                            {item.issuesChunk.length > 0 ? (
                              <div className="grid grid-cols-3 gap-x-2.5 gap-y-1.5">
                                {item.issuesChunk.map((iss, i) => (
                                  <div key={i} className="flex items-start text-xs font-medium border border-slate-300 rounded-lg p-1.5 bg-slate-50/50">
                                    <span className="inline-block w-3.5 h-3.5 border-2 border-slate-700 rounded-sm mr-1.5 shrink-0 mt-0.5" />
                                    <span className="leading-tight break-all">{iss}</span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="py-6 text-center text-slate-700 font-black text-base">準時繳交各項作業</div>
                            )}
                          </div>
                        </div>

                        {/* 底部家長簽章欄位 */}
                        <div className="pt-2 border-t border-slate-200 flex justify-end items-center mt-2">
                          <span className="text-sm font-black text-slate-800">
                            家長簽章：___________________________
                          </span>
                        </div>
                      </div>

                      {/* 雙人同頁裁切虛線 */}
                      {!isSoloInDuo && itemIdx === 0 && (
                        <div className="w-full my-1 flex items-center justify-center relative">
                          <div className="w-full border-t border-dashed border-slate-400"></div>
                          <span className="absolute bg-white px-2 text-[10px] font-bold text-slate-400">
                            ✂ 裁切線
                          </span>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            );
          });
        })()}
      </div>}
    </div>
  );
};

export default App;

import { Lock } from 'lucide-react';

const JG82_LINKS = {
  puzzle: 'https://class-5a-app.vercel.app/',
  record: 'https://class-score-system-two.vercel.app/',
  bank: 'https://class-5a-app.vercel.app/jg82-bank/',
};

function PuzzleMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <g stroke="#fff" strokeWidth="1.1" strokeLinejoin="round">
        <path fill="#9277d1" d="M2 2h14v5c-5-3-6 5 0 3v6h-6c3-5-5-6-3 0H2z" />
        <path fill="#54b8a3" d="M16 2h14v14h-5c3-5-5-6-3 0h-6v-6c-6 2-5-6 0-3z" />
        <path fill="#eab54d" d="M2 16h5c-2-6 6-5 3 0h6v6c5-3 6 5 0 3v5H2z" />
        <path fill="#e87b96" d="M16 16h6c-2-6 6-5 3 0h5v14H16v-5c6 2 5-6 0-3z" />
      </g>
    </svg>
  );
}

function FootprintsMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <g transform="rotate(-16 10 12)" fill="#e89a21">
        <path d="M4 9c0-4 2-7 5-7s6 4 6 8c0 4-2 7-5 7S4 13 4 9Z" />
        <rect x="6" y="19" width="8" height="5" rx="2.5" />
        <path d="M5 8h9m-8 4h8" stroke="#fff4d6" strokeWidth="1.3" />
      </g>
      <g transform="rotate(13 24 22)" fill="#825124">
        <path d="M18 18c0-4 2-7 5-7s6 3 6 7c0 4-2 8-5 8s-6-4-6-8Z" />
        <rect x="20" y="27" width="8" height="4" rx="2" />
        <path d="M19 17h9m-8 4h8" stroke="#fff4d6" strokeWidth="1.3" />
      </g>
    </svg>
  );
}

function BankMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10h18L12 4 3 10Z" fill="#eac470" stroke="#966422" />
      <path d="M5 13v5m5-5v5m4-5v5m5-5v5" stroke="#268478" strokeWidth="2.45" />
      <path d="M3 21h18" stroke="#3984a2" strokeWidth="2" />
      <circle cx="12" cy="7.9" r=".9" fill="#fff4cd" />
    </svg>
  );
}

export default function Jg82HeaderLinks({ isTeacher }) {
  return (
    <nav className="jg82-system-links" aria-label="六甲系統入口">
      <a className="jg82-system-link jg82-link-puzzle" href={JG82_LINKS.puzzle}
        target="_blank" rel="noopener noreferrer" aria-label="學習拼圖（另開分頁）" title="學習拼圖">
        <PuzzleMark />
      </a>
      <a className="jg82-system-link jg82-link-record" href={JG82_LINKS.record}
        target="_blank" rel="noopener noreferrer" aria-label="行知錄（另開分頁）" title="行知錄">
        <FootprintsMark />
      </a>
      {isTeacher ? (
        <a className="jg82-system-link jg82-link-bank" href={JG82_LINKS.bank}
          target="_blank" rel="noopener noreferrer" aria-label="知識銀行（另開分頁）" title="知識銀行">
          <BankMark />
        </a>
      ) : (
        <button className="jg82-system-link jg82-link-bank" type="button" disabled
          aria-label="知識銀行（僅教師模式可開啟）" title="知識銀行（僅教師模式可開啟）">
          <BankMark />
          <span className="jg82-bank-lock"><Lock aria-hidden="true" /></span>
        </button>
      )}
    </nav>
  );
}

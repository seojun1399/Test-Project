import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronDown,
  Circle,
  Clock3,
  Cloud,
  Download,
  Eraser,
  Expand,
  Highlighter,
  Lightbulb,
  Minus,
  Paintbrush,
  Palette,
  Pencil,
  Plus,
  Redo2,
  RectangleHorizontal,
  RectangleVertical,
  RotateCcw,
  RotateCw,
  Shapes,
  Smile,
  Sparkles,
  Square,
  Sticker,
  Timer,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';

const WIDTH = 1200;
const HEIGHT = 700;
const STORAGE_KEY = 'chalk-room-state-v1';
const COLORS = [
  { name: '분필 흰색', value: '#f4f1df' },
  { name: '체리 핑크', value: '#f294a0' },
  { name: '레몬 옐로', value: '#f3d166' },
  { name: '민트', value: '#8ed6b0' },
  { name: '하늘', value: '#89c8ec' },
  { name: '라일락', value: '#c4a5ed' },
  { name: '살구', value: '#f0a46e' },
];
const STICKERS = ['⭐', '🌼', '💡', '🎈', '🐸', '🍀', '❤️', '✨', '☀️', '🎯'];
const TOOL_LIST = [
  { id: 'chalk', label: '분필', Icon: Pencil, shortcut: 'P' },
  { id: 'marker', label: '마카', Icon: Paintbrush, shortcut: 'M' },
  { id: 'highlighter', label: '형광펜', Icon: Highlighter, shortcut: 'H' },
  { id: 'rainbow', label: '무지개 펜', Icon: Sparkles },
  { id: 'eraser', label: '지우개', Icon: Eraser, shortcut: 'E' },
  { id: 'line', label: '직선', Icon: Minus },
  { id: 'arrow', label: '화살표', Icon: ArrowUpRight },
  { id: 'rect', label: '네모', Icon: Square },
  { id: 'circle', label: '동그라미', Icon: Circle },
  { id: 'text', label: '글씨 상자', Icon: Type, shortcut: 'T' },
  { id: 'sticker', label: '스티커', Icon: Sticker },
];

function makePage(title = '새로운 생각') {
  return { id: crypto.randomUUID(), title, strokes: [] };
}

function loadSavedState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.pages?.length) {
      return {
        pages: saved.pages,
        activeId: saved.pages.some((page) => page.id === saved.activeId) ? saved.activeId : saved.pages[0].id,
        orientation: saved.orientation === 'portrait' ? 'portrait' : 'landscape',
        gridOn: Boolean(saved.gridOn),
      };
    }
  } catch {
    // A damaged or older save should never prevent the board from opening.
  }
  const firstPage = makePage('오늘의 칠판');
  return { pages: [firstPage], activeId: firstPage.id, orientation: 'landscape', gridOn: false };
}

function mapPointer(event, canvas, orientation) {
  const rect = canvas.getBoundingClientRect();
  const screenX = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  const screenY = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
  if (orientation === 'portrait') {
    return { x: screenY * WIDTH, y: (1 - screenX) * HEIGHT };
  }
  return { x: screenX * WIDTH, y: screenY * HEIGHT };
}

function drawArrow(context, start, end) {
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const head = 20;
  context.beginPath();
  context.moveTo(start.x, start.y);
  context.lineTo(end.x, end.y);
  context.lineTo(end.x - head * Math.cos(angle - Math.PI / 6), end.y - head * Math.sin(angle - Math.PI / 6));
  context.moveTo(end.x, end.y);
  context.lineTo(end.x - head * Math.cos(angle + Math.PI / 6), end.y - head * Math.sin(angle + Math.PI / 6));
  context.stroke();
}

function drawStroke(context, stroke) {
  if (!stroke?.points?.length) return;
  const first = stroke.points[0];
  const last = stroke.points[stroke.points.length - 1];
  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = stroke.size;
  context.strokeStyle = stroke.tool === 'rainbow'
    ? context.createLinearGradient(first.x, first.y, last.x || first.x + 1, last.y || first.y + 1)
    : stroke.color;
  if (stroke.tool === 'rainbow') {
    const rainbow = context.strokeStyle;
    rainbow.addColorStop(0, '#ff8080');
    rainbow.addColorStop(0.22, '#ffc46b');
    rainbow.addColorStop(0.45, '#f5e878');
    rainbow.addColorStop(0.67, '#8ee6b4');
    rainbow.addColorStop(0.84, '#86c9ff');
    rainbow.addColorStop(1, '#d7a3ff');
  }
  if (stroke.tool === 'eraser') {
    context.globalCompositeOperation = 'destination-out';
  } else if (stroke.tool === 'highlighter') {
    context.globalAlpha = 0.34;
    context.lineWidth = stroke.size * 2.3;
  } else if (stroke.tool === 'chalk') {
    context.globalAlpha = 0.92;
  }

  if (stroke.tool === 'sticker') {
    context.globalAlpha = 1;
    context.font = `${stroke.size * 3.7}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    context.fillStyle = stroke.color;
    context.fillText(stroke.sticker || '⭐', first.x, first.y);
  } else if (stroke.tool === 'text') {
    context.globalAlpha = 1;
    context.font = `${stroke.size * 2}px "Nanum Pen Script", "Gowun Dodum", sans-serif`;
    context.fillStyle = stroke.color;
    context.fillText(stroke.text, first.x, first.y);
  } else if (['line', 'arrow', 'rect', 'circle'].includes(stroke.tool)) {
    if (stroke.tool === 'line') {
      context.beginPath();
      context.moveTo(first.x, first.y);
      context.lineTo(last.x, last.y);
      context.stroke();
    } else if (stroke.tool === 'arrow') {
      drawArrow(context, first, last);
    } else if (stroke.tool === 'rect') {
      context.strokeRect(first.x, first.y, last.x - first.x, last.y - first.y);
    } else {
      context.beginPath();
      context.ellipse(
        (first.x + last.x) / 2,
        (first.y + last.y) / 2,
        Math.abs(last.x - first.x) / 2,
        Math.abs(last.y - first.y) / 2,
        0,
        0,
        Math.PI * 2,
      );
      context.stroke();
    }
  } else {
    context.beginPath();
    context.moveTo(first.x, first.y);
    for (let index = 1; index < stroke.points.length; index += 1) {
      context.lineTo(stroke.points[index].x, stroke.points[index].y);
    }
    if (stroke.points.length === 1) {
      context.lineTo(first.x + 0.01, first.y + 0.01);
    }
    context.stroke();
  }
  context.restore();
}

function redrawCanvas(canvas, strokes, orientation) {
  if (!canvas) return;
  const ratio = window.devicePixelRatio || 1;
  const viewWidth = orientation === 'portrait' ? HEIGHT : WIDTH;
  const viewHeight = orientation === 'portrait' ? WIDTH : HEIGHT;
  canvas.width = Math.round(viewWidth * ratio);
  canvas.height = Math.round(viewHeight * ratio);
  const context = canvas.getContext('2d');
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, viewWidth, viewHeight);
  if (orientation === 'portrait') {
    context.translate(HEIGHT, 0);
    context.rotate(Math.PI / 2);
  }
  strokes.forEach((stroke) => drawStroke(context, stroke));
}

function IconButton({ label, onClick, active = false, disabled = false, children, className = '' }) {
  return (
    <button
      type="button"
      className={`icon-button${active ? ' active' : ''}${className ? ` ${className}` : ''}`}
      onClick={onClick}
      aria-label={label}
      title={label}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function App() {
  const initial = useMemo(loadSavedState, []);
  const [pages, setPages] = useState(initial.pages);
  const [activeId, setActiveId] = useState(initial.activeId);
  const [orientation, setOrientation] = useState(initial.orientation);
  const [gridOn, setGridOn] = useState(initial.gridOn);
  const [boardSpinning, setBoardSpinning] = useState(false);
  const [boardFlying, setBoardFlying] = useState(false);
  const boardRef = useRef(null);
  const spinRef = useRef({ angle: 0, velocity: 0, remaining: 0, deceleration: 0, lastTime: 0, frameId: null, presses: 0, resetTimeout: null });
  const [tool, setTool] = useState('chalk');
  const [color, setColor] = useState(COLORS[0].value);
  const [size, setSize] = useState(7);
  const [sticker, setSticker] = useState(STICKERS[0]);
  const [draftStroke, setDraftStroke] = useState(null);
  const draftRef = useRef(null);
  const canvasRef = useRef(null);
  const undoRef = useRef({});
  const redoRef = useRef({});
  const importRef = useRef(null);
  const [saved, setSaved] = useState('저장됨');
  const [now, setNow] = useState(new Date());
  const [textDialog, setTextDialog] = useState(null);
  const [textDraft, setTextDraft] = useState('');
  const [utilityPanel, setUtilityPanel] = useState('');
  const [pickerNames, setPickerNames] = useState('민지\n준호\n서연\n지우\n하늘');
  const [pickedName, setPickedName] = useState('');
  const [diceValue, setDiceValue] = useState(null);
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [toast, setToast] = useState('');

  const activePage = pages.find((page) => page.id === activeId) || pages[0];
  const visibleStrokes = draftStroke ? [...activePage.strokes, draftStroke] : activePage.strokes;
  const canUndo = Boolean(undoRef.current[activeId]?.length);
  const canRedo = Boolean(redoRef.current[activeId]?.length);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ pages, activeId, orientation, gridOn }));
        setSaved('저장됨');
      } catch {
        setSaved('저장 공간이 부족해요');
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [pages, activeId, orientation, gridOn]);

  useEffect(() => {
    setSaved('저장 중…');
  }, [pages, activeId, orientation, gridOn]);

  useEffect(() => {
    const clock = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(clock);
  }, []);

  useEffect(() => {
    redrawCanvas(canvasRef.current, visibleStrokes, orientation);
  }, [visibleStrokes, orientation]);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const interval = window.setInterval(() => {
      setTimerSeconds((seconds) => {
        if (seconds <= 1) {
          window.clearInterval(interval);
          setTimerRunning(false);
          setToast('시간 끝! 다 같이 기지개를 펴요 🎉');
          window.setTimeout(() => setToast(''), 2600);
          setCelebrate(true);
          window.setTimeout(() => setCelebrate(false), 1600);
          return 0;
        }
        return seconds - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    const handleKeys = (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        event.shiftKey ? redo() : undo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
        return;
      }
      const shortcut = TOOL_LIST.find((item) => item.shortcut?.toLowerCase() === event.key.toLowerCase());
      if (shortcut) setTool(shortcut.id);
      if (event.key.toLowerCase() === 'r') spinBoard();
      if (event.key.toLowerCase() === 'o') toggleBoardOrientation();
      if (event.key === 'Escape') setUtilityPanel('');
    };
    window.addEventListener('keydown', handleKeys);
    return () => window.removeEventListener('keydown', handleKeys);
  });

  useEffect(() => () => {
    const frameId = spinRef.current.frameId;
    if (frameId !== null) window.cancelAnimationFrame(frameId);
    if (spinRef.current.resetTimeout !== null) window.clearTimeout(spinRef.current.resetTimeout);
  }, []);

  function storePageStrokes(nextStrokes, addHistory = true) {
    if (addHistory) {
      undoRef.current[activeId] = [...(undoRef.current[activeId] || []), activePage.strokes].slice(-40);
      redoRef.current[activeId] = [];
    }
    setPages((currentPages) => currentPages.map((page) => page.id === activeId ? { ...page, strokes: nextStrokes } : page));
  }

  function undo() {
    const history = undoRef.current[activeId] || [];
    if (!history.length) return;
    redoRef.current[activeId] = [...(redoRef.current[activeId] || []), activePage.strokes];
    const previous = history[history.length - 1];
    undoRef.current[activeId] = history.slice(0, -1);
    storePageStrokes(previous, false);
  }

  function redo() {
    const history = redoRef.current[activeId] || [];
    if (!history.length) return;
    undoRef.current[activeId] = [...(undoRef.current[activeId] || []), activePage.strokes];
    const next = history[history.length - 1];
    redoRef.current[activeId] = history.slice(0, -1);
    storePageStrokes(next, false);
  }

  function startDrawing(event) {
    if (event.button !== 0) return;
    if (boardSpinning || boardFlying) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = mapPointer(event, event.currentTarget, orientation);
    if (tool === 'text') {
      setTextDraft('');
      setTextDialog(point);
      return;
    }
    if (tool === 'sticker') {
      storePageStrokes([...activePage.strokes, { id: crypto.randomUUID(), tool, color, size, sticker, points: [point] }]);
      return;
    }
    const stroke = { id: crypto.randomUUID(), tool, color, size, points: [point] };
    draftRef.current = stroke;
    setDraftStroke(stroke);
  }

  function moveDrawing(event) {
    if (!draftRef.current) return;
    const point = mapPointer(event, event.currentTarget, orientation);
    const next = { ...draftRef.current, points: [...draftRef.current.points, point] };
    draftRef.current = next;
    setDraftStroke(next);
  }

  function finishDrawing() {
    if (!draftRef.current) return;
    storePageStrokes([...activePage.strokes, draftRef.current]);
    draftRef.current = null;
    setDraftStroke(null);
  }

  function addText(event) {
    event.preventDefault();
    if (!textDraft.trim() || !textDialog) return;
    storePageStrokes([
      ...activePage.strokes,
      { id: crypto.randomUUID(), tool: 'text', color, size: Math.max(size, 16), text: textDraft.trim(), points: [textDialog] },
    ]);
    setTextDialog(null);
    setTextDraft('');
    setTool('chalk');
  }

  function addPage() {
    const page = makePage(`칠판 ${pages.length + 1}`);
    setPages((current) => [...current, page]);
    setActiveId(page.id);
    setDraftStroke(null);
    draftRef.current = null;
  }

  function clearBoard() {
    if (!activePage.strokes.length) return;
    storePageStrokes([]);
  }

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 2400);
  }

  function getExportCanvas() {
    const source = canvasRef.current;
    if (!source) return null;
    const output = document.createElement('canvas');
    output.width = source.width;
    output.height = source.height;
    const context = output.getContext('2d');
    context.fillStyle = '#1d453c';
    context.fillRect(0, 0, output.width, output.height);
    if (gridOn) {
      const ratio = window.devicePixelRatio || 1;
      context.strokeStyle = 'rgba(232, 240, 216, 0.12)';
      context.lineWidth = ratio;
      for (let x = 0; x <= output.width; x += 60 * ratio) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, output.height);
        context.stroke();
      }
      for (let y = 0; y <= output.height; y += 60 * ratio) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(output.width, y);
        context.stroke();
      }
    }
    context.drawImage(source, 0, 0);
    return output;
  }

  function exportPng() {
    const output = getExportCanvas();
    if (!output) return;
    const link = document.createElement('a');
    link.download = `${activePage.title || '칠판'}.png`;
    link.href = output.toDataURL('image/png');
    link.click();
    showToast('칠판 그림을 저장했어요');
  }

  function exportProject() {
    const data = new Blob([JSON.stringify({ pages, orientation, gridOn }, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(data);
    link.download = 'chalk-room-backup.json';
    link.click();
    URL.revokeObjectURL(link.href);
    showToast('칠판 백업 파일을 만들었어요');
  }

  function importProject(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const backup = JSON.parse(reader.result);
        if (!Array.isArray(backup.pages) || backup.pages.some((page) => !Array.isArray(page.strokes))) {
          throw new Error('Invalid board backup');
        }
        setPages(backup.pages);
        setActiveId(backup.pages[0].id);
        setOrientation(backup.orientation === 'portrait' ? 'portrait' : 'landscape');
        setGridOn(Boolean(backup.gridOn));
        undoRef.current = {};
        redoRef.current = {};
        showToast('칠판을 불러왔어요');
      } catch {
        showToast('칠판 백업 파일을 읽지 못했어요');
      }
      event.target.value = '';
    };
    reader.readAsText(file);
  }

  function celebrateClass() {
    setCelebrate(true);
    window.setTimeout(() => setCelebrate(false), 1500);
    showToast('오늘도 멋진 생각들이 모였어요! 👏');
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function spinBoard() {
    const spin = spinRef.current;
    if (boardFlying) {
      spin.presses = 0;
      return;
    }
    spin.presses += 1;
    if (spin.resetTimeout !== null) window.clearTimeout(spin.resetTimeout);
    spin.resetTimeout = window.setTimeout(() => {
      spin.presses = 0;
      spin.resetTimeout = null;
    }, 5000);

    if (spin.presses >= 6 && !boardFlying) {
      spin.presses = 0;
      window.clearTimeout(spin.resetTimeout);
      spin.resetTimeout = null;
      setBoardFlying(true);
    }

    if (spin.frameId === null) {
      spin.remaining = 720;
      spin.velocity = 720;
      spin.angle = 0;
      spin.lastTime = 0;
      setBoardSpinning(true);
    } else {
      spin.remaining += 360;
      spin.velocity += 240;
    }
    spin.deceleration = (spin.velocity * spin.velocity) / (2 * spin.remaining);
    if (spin.frameId !== null) return;

    const decelerate = (time) => {
      const elapsed = spin.lastTime ? Math.min((time - spin.lastTime) / 1000, 0.05) : 0;
      spin.lastTime = time;
      const frameTime = Math.min(elapsed, spin.velocity / spin.deceleration);
      const distance = spin.velocity * frameTime - (spin.deceleration * frameTime * frameTime) / 2;
      spin.angle = (spin.angle + distance) % 360;
      spin.remaining = Math.max(0, spin.remaining - distance);
      spin.velocity = Math.max(0, spin.velocity - spin.deceleration * frameTime);

      if (boardRef.current) {
        boardRef.current.style.transform = `rotateX(${spin.angle}deg)`;
      }

      if (spin.velocity < 0.5 || spin.remaining < 0.5) {
        spin.velocity = 0;
        spin.remaining = 0;
        spin.angle = 0;
        spin.lastTime = 0;
        spin.frameId = null;
        if (boardRef.current) boardRef.current.style.transform = 'rotateX(0deg)';
        setBoardSpinning(false);
        return;
      }

      spin.frameId = window.requestAnimationFrame(decelerate);
    };

    spin.frameId = window.requestAnimationFrame(decelerate);
  }

  function toggleBoardOrientation() {
    setOrientation((value) => value === 'landscape' ? 'portrait' : 'landscape');
  }

  const displayTime = now.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: true });
  const minutes = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
  const seconds = String(timerSeconds % 60).padStart(2, '0');

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="칠판방 홈">
          <span className="brand-mark"><span /></span>
          <span className="brand-copy"><strong>칠판방</strong><small>CHALK ROOM</small></span>
        </a>
        <div className="topbar-middle">
          <span className="live-dot" />
          <span>나만의 작업실</span>
          <span className="topbar-divider" />
          <span className="save-state"><Cloud size={14} /> {saved}</span>
        </div>
        <div className="topbar-actions">
          <span className="clock-readout"><Clock3 size={15} />{displayTime}</span>
          <IconButton label="칠판 백업 내려받기" onClick={exportProject}><Download size={17} /></IconButton>
          <IconButton label="전체 화면" onClick={toggleFullscreen}><Expand size={16} /></IconButton>
          <button className="share-button" type="button" onClick={exportPng}><ArrowDownToLine size={15} /> 그림 저장</button>
        </div>
      </header>

      <main className="workspace" id="top">
        <nav className="tool-rail" aria-label="필기 도구">
          <div className="rail-label">쓰기</div>
          {TOOL_LIST.map(({ id, label, Icon, shortcut }) => (
            <button
              type="button"
              key={id}
              className={`tool-button${tool === id ? ' selected' : ''}`}
              onClick={() => setTool(id)}
              title={`${label}${shortcut ? ` · ${shortcut}` : ''}`}
              aria-label={label}
              aria-pressed={tool === id}
            >
              <Icon size={19} strokeWidth={1.85} />
              <span>{label}</span>
              {shortcut && <kbd>{shortcut}</kbd>}
            </button>
          ))}
          <div className="rail-bottom">
            <button className={`tool-button${gridOn ? ' selected' : ''}`} type="button" onClick={() => setGridOn((value) => !value)} title="눈금 보기">
              <Shapes size={18} /><span>눈금</span>
            </button>
          </div>
        </nav>

        <section className="studio">
          <div className="studio-heading">
            <div>
              <div className="eyebrow"><span>아이디어가 자라는 곳</span><Sparkles size={13} /></div>
              <h1>{activePage.title}</h1>
              <p>생각나는 대로 그리고 써보세요. 여긴 지워도 괜찮은 곳이에요.</p>
            </div>
            <div className="board-actions">
              <div className="history-controls">
                <IconButton label="실행 취소" onClick={undo} disabled={!canUndo}><Undo2 size={17} /></IconButton>
                <IconButton label="다시 실행" onClick={redo} disabled={!canRedo}><Redo2 size={17} /></IconButton>
              </div>
              <span className="action-separator" />
              <button className="orientation-button" type="button" onClick={toggleBoardOrientation} title="칠판을 가로 또는 세로로 바꾸기 · O">
                {orientation === 'landscape' ? <RectangleVertical size={15} /> : <RectangleHorizontal size={15} />}
                {orientation === 'landscape' ? '세로로' : '가로로'}
              </button>
              <button className="rotate-button" type="button" onClick={spinBoard} title="5초 안에 여섯 번 누르면 칠판이 날아갔다 돌아와요 · R">
                <RotateCw size={16} /> 앞으로 돌리기
              </button>
              <IconButton label="칠판 지우기" onClick={clearBoard} className="clear-button"><Trash2 size={16} /></IconButton>
            </div>
          </div>

          <div className={`board-stage ${orientation}${boardSpinning ? ' spinning' : ''}${boardFlying ? ' flying' : ''}`}>
            <div className={`board-flight${boardFlying ? ' flying' : ''}`} onAnimationEnd={(event) => {
              if (event.animationName === 'board-fly-away') {
                setBoardFlying(false);
                showToast('너무 신나게 돌려서 날아갔다 왔어요! 🛸');
              }
            }}>
            <div className="board-bezel" ref={boardRef}>
              <div className="board-lip" />
              <div className={`canvas-surface${gridOn ? ' with-grid' : ''} ${orientation}`}>
                <canvas
                  ref={canvasRef}
                  className="drawing-canvas"
                  aria-label="칠판 그리기 영역"
                  style={orientation === 'portrait'
                    ? { height: 'min(63vh, 680px)', width: 'auto', aspectRatio: '7 / 12' }
                    : { width: '100%', height: 'auto', aspectRatio: '12 / 7' }}
                  onPointerDown={startDrawing}
                  onPointerMove={moveDrawing}
                  onPointerUp={finishDrawing}
                  onPointerCancel={finishDrawing}
                />
                {!activePage.strokes.length && !draftStroke && orientation === 'landscape' && (
                  <div className="canvas-hint" aria-hidden="true">
                    <span className="hint-spark">✳</span>
                    <span>여기부터 시작해 봐요</span>
                    <span className="hint-underline" />
                  </div>
                )}
                <div className="chalk-dust" aria-hidden="true"><span /><span /><span /><span /></div>
              </div>
              <div className="board-tray"><span /><span /><span /></div>
              <div className="board-feet" aria-hidden="true"><span /><span /></div>
            </div>
            </div>
          </div>

          <div className="page-bar">
            <div className="page-tabs" role="tablist" aria-label="칠판 페이지">
              {pages.map((page, index) => (
                <button
                  role="tab"
                  aria-selected={page.id === activeId}
                  className={`page-tab${page.id === activeId ? ' selected' : ''}`}
                  type="button"
                  key={page.id}
                  onClick={() => { setActiveId(page.id); setDraftStroke(null); draftRef.current = null; }}
                >
                  <span className="page-number">{String(index + 1).padStart(2, '0')}</span>
                  <span>{page.title}</span>
                </button>
              ))}
              <button className="add-page" type="button" onClick={addPage} aria-label="칠판 페이지 추가"><Plus size={17} /></button>
            </div>
            <div className="board-counter"><BookOpen size={15} /> {activePage.strokes.length}개의 낙서</div>
          </div>
        </section>

        <aside className="side-panel">
          <div className="panel-heading">
            <div><span className="panel-kicker">YOUR TOOLBOX</span><h2>도구 상자</h2></div>
            <div className="toolbox-icon"><Palette size={18} /></div>
          </div>

          <section className="tool-card color-card">
            <div className="section-title"><h3>분필 색</h3><span>{COLORS.find((item) => item.value === color)?.name || '내 색'}</span></div>
            <div className="color-swatches">
              {COLORS.map((item) => (
                <button
                  type="button"
                  key={item.value}
                  className={`color-swatch${color === item.value ? ' chosen' : ''}`}
                  style={{ '--swatch': item.value }}
                  onClick={() => setColor(item.value)}
                  aria-label={item.name}
                  title={item.name}
                >{color === item.value && <Check size={14} />}</button>
              ))}
              <label className="custom-color" title="직접 색 고르기">
                <Plus size={15} />
                <input type="color" value={color} onChange={(event) => setColor(event.target.value)} aria-label="사용자 지정 색상" />
              </label>
            </div>
            <div className="size-row"><span>굵기</span><strong>{size}<small>px</small></strong></div>
            <input className="size-slider" type="range" min="2" max="22" value={size} onChange={(event) => setSize(Number(event.target.value))} aria-label="펜 굵기" />
            {tool === 'sticker' && (
              <div className="sticker-picker" aria-label="스티커 선택">
                {STICKERS.map((item) => <button type="button" key={item} onClick={() => setSticker(item)} className={sticker === item ? 'chosen' : ''}>{item}</button>)}
              </div>
            )}
          </section>

          <section className="tool-card quick-card">
            <div className="section-title"><h3>잠깐, 놀아볼까?</h3><Smile size={17} /></div>
            <button className={`utility-tile picker-tile${utilityPanel === 'picker' ? ' active' : ''}`} type="button" onClick={() => setUtilityPanel(utilityPanel === 'picker' ? '' : 'picker')}>
              <span className="utility-icon peach"><Sparkles size={18} /></span>
              <span className="utility-copy"><strong>오늘의 발표자</strong><small>누가 먼저 해볼까요?</small></span>
              <ChevronDown size={15} />
            </button>
            {utilityPanel === 'picker' && (
              <div className="utility-expanded">
                <label htmlFor="names-input">이름을 한 줄에 하나씩 적어요</label>
                <textarea id="names-input" rows="4" value={pickerNames} onChange={(event) => setPickerNames(event.target.value)} />
                <button className="mini-action" type="button" onClick={() => {
                  const names = pickerNames.split(/[\n,]+/).map((name) => name.trim()).filter(Boolean);
                  if (!names.length) return;
                  setPickedName(names[Math.floor(Math.random() * names.length)]);
                  setCelebrate(true);
                  window.setTimeout(() => setCelebrate(false), 1300);
                }}>두근두근 뽑기 <Sparkles size={14} /></button>
                {pickedName && <div className="picked-result"><span>오늘의 주인공</span><strong>{pickedName}!</strong></div>}
              </div>
            )}

            <button className={`utility-tile${utilityPanel === 'timer' ? ' active' : ''}`} type="button" onClick={() => setUtilityPanel(utilityPanel === 'timer' ? '' : 'timer')}>
              <span className="utility-icon mint"><Timer size={18} /></span>
              <span className="utility-copy"><strong>집중 타이머</strong><small>{timerRunning ? '집중하는 중이에요' : '짧게 집중해봐요'}</small></span>
              <span className="timer-pill">{minutes}:{seconds}</span>
            </button>
            {utilityPanel === 'timer' && (
              <div className="utility-expanded timer-expanded">
                <div className="timer-display">{minutes}:{seconds}</div>
                <div className="timer-choices">
                  {[1, 3, 5, 10].map((minute) => <button type="button" key={minute} onClick={() => { setTimerRunning(false); setTimerSeconds(minute * 60); }}>{minute}분</button>)}
                </div>
                <div className="timer-controls">
                  <button className="mini-action" type="button" onClick={() => {
                    if (!timerSeconds) setTimerSeconds(300);
                    setTimerRunning((value) => !value);
                  }}>{timerRunning ? '잠깐 멈춤' : timerSeconds ? '시작하기' : '다시 시작'}</button>
                  <IconButton label="타이머 초기화" onClick={() => { setTimerRunning(false); setTimerSeconds(300); }}><RotateCcw size={15} /></IconButton>
                </div>
              </div>
            )}

            <button className={`utility-tile${utilityPanel === 'dice' ? ' active' : ''}`} type="button" onClick={() => { setUtilityPanel(utilityPanel === 'dice' ? '' : 'dice'); setDiceValue(null); }}>
              <span className="utility-icon lilac"><Shapes size={18} /></span>
              <span className="utility-copy"><strong>행운의 주사위</strong><small>뭘 할지 정해볼까요?</small></span>
              <ArrowRight size={15} />
            </button>
            {utilityPanel === 'dice' && (
              <div className="utility-expanded dice-expanded">
                <div className="dice-result" aria-live="polite">{diceValue || '🎲'}</div>
                <button className="mini-action" type="button" onClick={() => setDiceValue(Math.floor(Math.random() * 6) + 1)}>주사위 굴리기</button>
              </div>
            )}
          </section>

          <section className="board-settings">
            <div className="section-title"><h3>칠판 설정</h3><button type="button" className="text-button" onClick={() => setUtilityPanel(utilityPanel === 'import' ? '' : 'import')}>백업</button></div>
            <button className="setting-row" type="button" onClick={toggleBoardOrientation}>
              <span className="setting-icon">{orientation === 'landscape' ? <RectangleVertical size={15} /> : <RectangleHorizontal size={15} />}</span><span>칠판 방향</span><strong>{orientation === 'landscape' ? '가로' : '세로'}</strong>
            </button>
            <button className="setting-row" type="button" onClick={spinBoard}>
              <span className="setting-icon"><RotateCw size={16} /></span><span>칠판 회전</span><strong>누를수록 더</strong>
            </button>
            <button className="setting-row" type="button" onClick={() => setGridOn((value) => !value)}>
              <span className="setting-icon"><Shapes size={16} /></span><span>눈금 가이드</span><span className={`toggle${gridOn ? ' on' : ''}`}><i /></span>
            </button>
            {utilityPanel === 'import' && (
              <div className="backup-actions">
                <button type="button" onClick={exportProject}><Download size={14} /> 백업 내려받기</button>
                <button type="button" onClick={() => importRef.current?.click()}><ArrowDownToLine size={14} /> 백업 불러오기</button>
                <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={importProject} />
              </div>
            )}
          </section>

          <div className="little-note">
            <span className="note-icon"><Lightbulb size={16} /></span>
            <p>몰래 숨겨둔 도구들<br /><strong>키보드 단축키</strong>도 써봐요!</p>
            <span className="note-spark">✦</span>
          </div>

          <button className="applause-button" type="button" onClick={celebrateClass}><span>👏</span> 오늘도 참 잘했어요</button>
        </aside>
      </main>

      <footer className="footer-bar">
        <div className="footer-left"><span className="footer-led" /> 모든 낙서는 이 기기에 자동 저장돼요</div>
        <div className="footer-shortcuts"><kbd>Ctrl</kbd><span>+</span><kbd>Z</kbd><span>실행 취소</span><i /> <kbd>R</kbd><span>칠판 돌리기</span><i /> <kbd>O</kbd><span>가로·세로</span></div>
        <div className="footer-credit">생각은 자유롭게, 낙서는 마음껏 <span>✳</span></div>
      </footer>

      {textDialog && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setTextDialog(null); }}>
          <form className="text-modal" onSubmit={addText}>
            <div className="modal-heading"><span className="modal-icon"><Type size={17} /></span><div><strong>칠판에 글씨 쓰기</strong><small>클릭한 자리에 멋진 글씨를 놓을게요</small></div><IconButton label="닫기" onClick={() => setTextDialog(null)}><X size={17} /></IconButton></div>
            <input autoFocus value={textDraft} onChange={(event) => setTextDraft(event.target.value)} placeholder="떠오른 생각을 적어봐요…" maxLength={100} />
            <button type="submit" className="modal-submit" disabled={!textDraft.trim()}>칠판에 붙이기 <ArrowRight size={15} /></button>
          </form>
        </div>
      )}

      {celebrate && <div className="confetti" aria-hidden="true">{Array.from({ length: 30 }, (_, index) => <i key={index} style={{ '--i': index, '--left': `${(index * 37) % 100}%`, '--hue': `${(index * 51) % 360}deg` }} />)}</div>}
      {toast && <div className="toast-message" role="status"><BadgeCheck size={17} />{toast}</div>}
    </div>
  );
}

export default App;

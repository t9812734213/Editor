import { useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines, ChevronDown, CircleHelp, Clapperboard, Download, FileImage,
  Film, FolderOpen, Layers, Minus, MousePointer2, Music2, Pause, Play,
  Plus, Scissors, Settings2, Sparkles, Type, Undo2, Video, WandSparkles,
  ZoomIn, ZoomOut
} from "lucide-react";
import type { Clip, MediaKind, Project } from "./types";

const TRACKS = ["VIDEO", "OVERLAY", "TEXT", "AUDIO"];
const uid = () => Math.random().toString(36).slice(2, 10);

const initialProject: Project = {
  name: "Новый проект",
  width: 1080,
  height: 1920,
  fps: 30,
  duration: 30,
  clips: []
};

export default function App() {
  const [project, setProject] = useState<Project>(initialProject);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [tab, setTab] = useState<"media" | "text" | "effects" | "settings">("media");
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("Импортируй медиа, чтобы начать монтаж");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);
  const mediaElements = useRef<Map<string, HTMLMediaElement | HTMLImageElement>>(new Map());

  const selected = project.clips.find(c => c.id === selectedId) ?? null;
  const activeClip = useMemo(() => {
    return project.clips.find(c => c.kind !== "audio" && playhead >= c.start && playhead <= c.start + c.duration);
  }, [project.clips, playhead]);

  function updateClip(id: string, patch: Partial<Clip>) {
    setProject(p => ({ ...p, clips: p.clips.map(c => c.id === id ? { ...c, ...patch } : c) }));
  }

  function addClip(kind: MediaKind, name: string, url?: string, duration = 5, text?: string) {
    const track = kind === "audio" ? 3 : kind === "text" ? 2 : project.clips.some(c => c.kind !== "audio") ? 1 : 0;
    const clip: Clip = {
      id: uid(), name, kind, url, duration, start: playhead, track,
      opacity: 1, scale: 1, rotation: 0, x: 0, y: 0, text
    };
    setProject(p => ({ ...p, clips: [...p.clips, clip], duration: Math.max(p.duration, playhead + duration + 2) }));
    setSelectedId(clip.id);
    setMessage(`${name} добавлен на таймлайн`);
  }

  function importFiles(files: FileList | null) {
    if (!files) return;
    Array.from(files).forEach(file => {
      const url = URL.createObjectURL(file);
      const kind: MediaKind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "image";
      const media = kind === "image" ? new Image() : kind === "audio" || kind === "video" ? document.createElement(kind) : null;
      let duration = 5;
      if (media) {
        media.src = url;
        if (media instanceof HTMLMediaElement) {
          media.addEventListener("loadedmetadata", () => {
            const found = Number.isFinite(media.duration) ? media.duration : 5;
            setProject(p => ({ ...p, clips: p.clips.map(c => c.url === url ? { ...c, duration: found } : c), duration: Math.max(p.duration, found + playhead + 2) }));
          }, { once: true });
        }
        mediaElements.current.set(url, media as HTMLMediaElement | HTMLImageElement);
      }
      addClip(kind, file.name, url, duration);
    });
  }

  function addText() {
    addClip("text", "Текстовый слой", undefined, 5, "ТВОЙ ТЕКСТ");
    setTab("text");
  }

  function deleteSelected() {
    if (!selected) return;
    if (selected.url) {
      URL.revokeObjectURL(selected.url);
      mediaElements.current.delete(selected.url);
    }
    setProject(p => ({ ...p, clips: p.clips.filter(c => c.id !== selected.id) }));
    setSelectedId(null);
  }

  useEffect(() => {
    if (!playing) return;
    timerRef.current = window.setInterval(() => {
      setPlayhead(t => {
        if (t >= project.duration) {
          setPlaying(false);
          return 0;
        }
        return t + 0.05;
      });
    }, 50);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
  }, [playing, project.duration]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = "#171720";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    const clip = activeClip;
    if (clip) {
      ctx.globalAlpha = clip.opacity;
      ctx.translate(w / 2 + clip.x * 2, h / 2 + clip.y * 2);
      ctx.rotate(clip.rotation * Math.PI / 180);
      ctx.scale(clip.scale, clip.scale);
      if (clip.kind === "text") {
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold 58px Arial";
        ctx.shadowColor = "#000";
        ctx.shadowBlur = 10;
        ctx.fillText(clip.text || "ТЕКСТ", 0, 0, w - 60);
      } else if (clip.url) {
        const media = mediaElements.current.get(clip.url);
        try {
          if (media instanceof HTMLImageElement && media.complete) {
            const ratio = Math.min((w - 30) / media.naturalWidth, (h - 30) / media.naturalHeight);
            const dw = media.naturalWidth * ratio, dh = media.naturalHeight * ratio;
            ctx.drawImage(media, -dw / 2, -dh / 2, dw, dh);
          } else if (media instanceof HTMLVideoElement && media.readyState >= 2) {
            const ratio = Math.min((w - 30) / media.videoWidth, (h - 30) / media.videoHeight);
            const dw = media.videoWidth * ratio, dh = media.videoHeight * ratio;
            ctx.drawImage(media, -dw / 2, -dh / 2, dw, dh);
          } else {
            drawPlaceholder(ctx, w, h, clip.name);
          }
        } catch { drawPlaceholder(ctx, w, h, clip.name); }
      }
    } else {
      ctx.fillStyle = "#777783";
      ctx.textAlign = "center";
      ctx.font = "26px Arial";
      ctx.fillText("ПРЕДПРОСМОТР", w / 2, h / 2 - 15);
      ctx.font = "16px Arial";
      ctx.fillStyle = "#555562";
      ctx.fillText("Добавь изображение или видео", w / 2, h / 2 + 25);
    }
    ctx.restore();
  }, [activeClip, playhead, project.clips]);

  function drawPlaceholder(ctx: CanvasRenderingContext2D, w: number, h: number, name: string) {
    ctx.fillStyle = "#292936";
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "22px Arial";
    ctx.fillText(name.slice(0, 26), 0, 0);
  }

  async function exportVideo() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!("MediaRecorder" in window) || !canvas.captureStream) {
      setMessage("Экспорт видео не поддерживается этим WebView. Попробуй обновить Android System WebView.");
      return;
    }
    setExporting(true);
    setPlaying(false);
    setMessage("Подготовка экспорта...");
    const stream = canvas.captureStream(project.fps);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project.name.replace(/[^\wа-яё-]/gi, "_")}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      stream.getTracks().forEach(t => t.stop());
      setExporting(false);
      setMessage("Экспорт завершён. Файл сохранён через загрузки браузера.");
    };
    recorder.start();
    const start = performance.now();
    const durationMs = Math.max(1000, project.duration * 1000);
    const drawFrame = () => {
      const elapsed = performance.now() - start;
      setPlayhead(Math.min(project.duration, elapsed / 1000));
      if (elapsed < durationMs) requestAnimationFrame(drawFrame);
      else recorder.stop();
    };
    requestAnimationFrame(drawFrame);
  }

  const timeLabel = (t: number) => `${Math.floor(t / 60).toString().padStart(2, "0")}:${Math.floor(t % 60).toString().padStart(2, "0")}.${Math.floor((t % 1) * 10)}`;
  const timelineWidth = Math.max(560, project.duration * 34 * zoom);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-mark"><Clapperboard size={20}/></div>
        <div className="brand"><b>MANGA MOTION</b><span>STUDIO</span></div>
        <div className="project-name">{project.name}<ChevronDown size={14}/></div>
        <button className="icon-btn" title="Настройки" onClick={() => setTab("settings")}><Settings2 size={19}/></button>
        <button className="export-btn" onClick={exportVideo} disabled={exporting}><Download size={16}/><span>{exporting ? "Рендер..." : "Экспорт"}</span></button>
      </header>

      <section className="workspace">
        <aside className="tool-rail">
          <button className={tab === "media" ? "tool active" : "tool"} onClick={() => setTab("media")}><FolderOpen/><span>Медиа</span></button>
          <button className={tab === "text" ? "tool active" : "tool"} onClick={() => setTab("text")}><Type/><span>Текст</span></button>
          <button className={tab === "effects" ? "tool active" : "tool"} onClick={() => setTab("effects")}><Sparkles/><span>Эффекты</span></button>
          <button className={tab === "settings" ? "tool active" : "tool"} onClick={() => setTab("settings")}><Settings2/><span>Проект</span></button>
        </aside>

        <aside className="asset-panel">
          {tab === "media" && <>
            <div className="panel-heading"><h3>Медиа</h3><span>Библиотека</span></div>
            <button className="import-card" onClick={() => fileRef.current?.click()}><Plus size={22}/><b>Импортировать</b><small>Фото, видео и аудио</small></button>
            <input ref={fileRef} type="file" accept="image/*,video/*,audio/*" multiple hidden onChange={e => importFiles(e.target.files)}/>
            <div className="section-label">БЫСТРОЕ ДОБАВЛЕНИЕ</div>
            <button className="wide-action" onClick={addText}><Type size={17}/> Добавить текст</button>
            <div className="hint"><CircleHelp size={15}/> Выбери файлы с устройства. Они появятся на таймлайне.</div>
          </>}
          {tab === "text" && <>
            <div className="panel-heading"><h3>Текст</h3></div>
            <button className="import-card" onClick={addText}><Type size={23}/><b>Новый текст</b><small>Добавить текстовый слой</small></button>
            {selected?.kind === "text" && <div className="control-group"><label>Содержание</label><textarea value={selected.text || ""} onChange={e => updateClip(selected.id, { text: e.target.value })}/></div>}
            <div className="hint">Текстовые слои можно перемещать, масштабировать и вращать на панели свойств.</div>
          </>}
          {tab === "effects" && <>
            <div className="panel-heading"><h3>Эффекты</h3><span>Базовые</span></div>
            <button className="wide-action" onClick={() => selected && updateClip(selected.id, { rotation: selected.rotation + 5 })}><WandSparkles size={17}/> Поворот +5°</button>
            <button className="wide-action" onClick={() => selected && updateClip(selected.id, { scale: Math.min(3, selected.scale + .1) })}><ZoomIn size={17}/> Приблизить</button>
            <button className="wide-action" onClick={() => selected && updateClip(selected.id, { opacity: Math.max(.1, selected.opacity - .1) })}><Sparkles size={17}/> Уменьшить прозрачность</button>
            <div className="hint">Выбери клип на таймлайне, затем применяй эффекты.</div>
          </>}
          {tab === "settings" && <>
            <div className="panel-heading"><h3>Настройки проекта</h3></div>
            <div className="control-group"><label>Название</label><input value={project.name} onChange={e => setProject(p => ({ ...p, name: e.target.value }))}/></div>
            <div className="control-group"><label>Формат кадра</label><select value={`${project.width}x${project.height}`} onChange={e => { const [width,height] = e.target.value.split("x").map(Number); setProject(p => ({ ...p, width, height })); }}><option value="1080x1920">9:16 — Shorts / Reels</option><option value="1920x1080">16:9 — YouTube</option><option value="1080x1080">1:1 — Квадрат</option></select></div>
            <div className="control-group"><label>Частота кадров</label><select value={project.fps} onChange={e => setProject(p => ({ ...p, fps: Number(e.target.value) }))}><option value={24}>24 FPS</option><option value={30}>30 FPS</option><option value={60}>60 FPS</option></select></div>
            <div className="control-group"><label>Длительность: {project.duration} сек.</label><input type="range" min="5" max="120" value={project.duration} onChange={e => setProject(p => ({ ...p, duration: Number(e.target.value) }))}/></div>
          </>}
        </aside>

        <section className="editor-area">
          <div className="preview-toolbar"><span>ПРЕДПРОСМОТР</span><span>{project.width} × {project.height}</span></div>
          <div className="preview-stage">
            <div className="canvas-wrap" style={{ aspectRatio: `${project.width}/${project.height}` }}>
              <canvas ref={canvasRef} width={project.width} height={project.height}/>
            </div>
          </div>
          <div className="transport">
            <span className="timecode">{timeLabel(playhead)}</span>
            <div className="transport-buttons">
              <button className="icon-btn" onClick={() => setPlayhead(0)}><Undo2 size={17}/></button>
              <button className="play-btn" onClick={() => setPlaying(v => !v)}>{playing ? <Pause size={18}/> : <Play size={18} fill="currentColor"/>}</button>
            </div>
            <span className="timecode">{timeLabel(project.duration)}</span>
          </div>

          <div className="timeline-header">
            <div><b>ТАЙМЛАЙН</b><span>{project.clips.length} клипов</span></div>
            <div className="timeline-actions">
              <button className="icon-btn small" onClick={() => setZoom(z => Math.max(.5, z - .2))}><ZoomOut size={15}/></button>
              <button className="icon-btn small" onClick={() => setZoom(z => Math.min(2.5, z + .2))}><ZoomIn size={15}/></button>
              <button className="icon-btn small" onClick={addText}><Plus size={16}/></button>
            </div>
          </div>
          <div className="timeline-scroll">
            <div className="timeline-inner" style={{ width: timelineWidth }}>
              <div className="ruler">
                {Array.from({ length: Math.ceil(project.duration / 5) + 1 }, (_, i) => <div key={i} style={{ left: i * 5 * 34 * zoom }}><i/>{i * 5}s</div>)}
              </div>
              {TRACKS.map((track, index) => (
                <div className="track-row" key={track}>
                  <div className="track-name">{track}</div>
                  <div className="track-lane">
                    {project.clips.filter(c => c.track === index).map(clip => (
                      <button key={clip.id} className={`clip ${clip.kind} ${selectedId === clip.id ? "selected" : ""}`} style={{ left: clip.start * 34 * zoom, width: Math.max(42, clip.duration * 34 * zoom) }} onClick={() => setSelectedId(clip.id)}>
                        <span>{clip.kind === "image" ? <FileImage size={13}/> : clip.kind === "video" ? <Video size={13}/> : clip.kind === "audio" ? <Music2 size={13}/> : <Type size={13}/>}</span>{clip.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="playhead" style={{ left: 92 + playhead * 34 * zoom }}><div/></div>
            </div>
          </div>
          <div className="status-line"><span className="status-dot"/>{message}</div>
        </section>

        <aside className="properties-panel">
          <div className="panel-heading"><h3>Свойства</h3><span>{selected ? "Клип выбран" : "Нет выбора"}</span></div>
          {!selected ? <div className="empty-properties"><MousePointer2 size={26}/><b>Выбери клип</b><span>Нажми на любой элемент таймлайна, чтобы изменить его.</span></div> : <>
            <div className="selected-name">{selected.name}</div>
            <div className="control-group"><label>Начало · {selected.start.toFixed(1)} сек.</label><input type="range" min="0" max={Math.max(1, project.duration - selected.duration)} step=".1" value={selected.start} onChange={e => updateClip(selected.id, { start: Number(e.target.value) })}/></div>
            <div className="control-group"><label>Длительность · {selected.duration.toFixed(1)} сек.</label><input type="range" min=".5" max="30" step=".5" value={Math.min(30, selected.duration)} onChange={e => updateClip(selected.id, { duration: Number(e.target.value) })}/></div>
            <div className="control-group"><label>Масштаб · {selected.scale.toFixed(2)}×</label><input type="range" min=".2" max="3" step=".05" value={selected.scale} onChange={e => updateClip(selected.id, { scale: Number(e.target.value) })}/></div>
            <div className="control-group"><label>Поворот · {selected.rotation}°</label><input type="range" min="-180" max="180" value={selected.rotation} onChange={e => updateClip(selected.id, { rotation: Number(e.target.value) })}/></div>
            <div className="control-group"><label>Прозрачность · {Math.round(selected.opacity * 100)}%</label><input type="range" min="0" max="1" step=".05" value={selected.opacity} onChange={e => updateClip(selected.id, { opacity: Number(e.target.value) })}/></div>
            <div className="control-group"><label>Позиция X · {selected.x}</label><input type="range" min="-300" max="300" value={selected.x} onChange={e => updateClip(selected.id, { x: Number(e.target.value) })}/></div>
            <div className="control-group"><label>Позиция Y · {selected.y}</label><input type="range" min="-500" max="500" value={selected.y} onChange={e => updateClip(selected.id, { y: Number(e.target.value) })}/></div>
            <button className="delete-btn" onClick={deleteSelected}><Minus size={16}/> Удалить клип</button>
          </>}
        </aside>
      </section>
      <footer className="bottom-note"><span>● MANGA MOTION STUDIO V1.0</span><span>Локальный проект · Данные остаются на устройстве</span></footer>
    </main>
  );
}
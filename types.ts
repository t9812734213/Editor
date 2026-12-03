export type MediaKind = "image" | "video" | "audio" | "text";

export interface Clip {
  id: string;
  name: string;
  kind: MediaKind;
  url?: string;
  duration: number;
  start: number;
  track: number;
  opacity: number;
  scale: number;
  rotation: number;
  x: number;
  y: number;
  text?: string;
}

export interface Project {
  name: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  clips: Clip[];
}
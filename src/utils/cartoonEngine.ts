/**
 * 100% client-side 2D Cartoon Rendering & Video Export Engine:
 * - Procedural 2D vector-style backgrounds (Riverbank, Classroom, City, Living Room, Train Station, Mela)
 * - Articulated 2D characters (Boy, Girl, Elder, Monkey, Crocodile, Ghost) with blinking & lip-sync
 * - Speech bubbles & bottom subtitle captions (Bangla, English, Hindi, Urdu)
 * - Frame-by-frame WebCodecs H.264 + mp4-muxer MP4 export with WebM fallback
 */

import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type {
  BackgroundId,
  CartoonScene,
  CharacterPresetId,
  SceneCharacter,
  StoryFormat,
  StoryTemplate,
  SubtitleStyle,
} from '@/types/cartoon';

export const BACKGROUND_OPTIONS: Array<{ id: BackgroundId; label: string }> = [
  { id: 'riverbank', label: 'Riverbank / Jungle' },
  { id: 'classroom', label: 'Classroom' },
  { id: 'city', label: 'City Street / Cafe' },
  { id: 'living-room', label: 'Living Room' },
  { id: 'train-station', label: 'Train Station' },
  { id: 'mela', label: 'Boishakhi Mela / Fair' },
];

export const CHARACTER_PRESETS: Array<{ id: CharacterPresetId; label: string }> = [
  { id: 'boy', label: 'Boy' },
  { id: 'girl', label: 'Girl' },
  { id: 'elder', label: 'Elder / Teacher' },
  { id: 'monkey', label: 'Monkey' },
  { id: 'crocodile', label: 'Crocodile' },
  { id: 'ghost', label: 'Friendly Ghost' },
];

export function getStoryDimensions(
  format: StoryFormat,
  resolution: '720p' | '1080p' = '720p'
): { width: number; height: number } {
  if (format === 'Shorts') {
    return resolution === '1080p'
      ? { width: 1080, height: 1920 }
      : { width: 720, height: 1280 };
  }
  return resolution === '1080p'
    ? { width: 1920, height: 1080 }
    : { width: 1280, height: 720 };
}

export function getTotalStoryDuration(story: StoryTemplate): number {
  return story.scenes.reduce((acc, sc) => acc + Math.max(0.5, sc.duration), 0);
}

export function resolveSceneAtGlobalTime(
  story: StoryTemplate,
  globalTime: number
): { scene: CartoonScene; sceneIndex: number; localTime: number } | null {
  if (story.scenes.length === 0) return null;
  let elapsed = 0;
  for (let i = 0; i < story.scenes.length; i += 1) {
    const sc = story.scenes[i];
    const dur = Math.max(0.5, sc.duration);
    if (globalTime <= elapsed + dur || i === story.scenes.length - 1) {
      return {
        scene: sc,
        sceneIndex: i,
        localTime: Math.max(0, Math.min(dur, globalTime - elapsed)),
      };
    }
    elapsed += dur;
  }
  return null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Procedural 2D vector-style backgrounds.
 */
function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bgId: BackgroundId,
  time: number
) {
  const groundY = h * 0.72;

  if (bgId === 'riverbank') {
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.18, Math.min(w, h) * 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Distant hills
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.quadraticCurveTo(w * 0.25, h * 0.5, w * 0.55, groundY);
    ctx.quadraticCurveTo(w * 0.8, h * 0.54, w, groundY);
    ctx.closePath();
    ctx.fill();

    // River water
    const river = ctx.createLinearGradient(0, groundY, 0, h);
    river.addColorStop(0, '#0284c7');
    river.addColorStop(1, '#0369a1');
    ctx.fillStyle = river;
    ctx.fillRect(0, groundY, w, h - groundY);

    // Water ripples
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = Math.max(2, h * 0.004);
    for (let i = 0; i < 4; i += 1) {
      const rx = ((w * (0.2 + i * 0.22) + time * 18) % w);
      const ry = groundY + (h - groundY) * (0.25 + (i % 3) * 0.25);
      ctx.beginPath();
      ctx.moveTo(rx - 28, ry);
      ctx.lineTo(rx + 28, ry);
      ctx.stroke();
    }

    // Grassy bank
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(0, groundY - h * 0.03);
    ctx.quadraticCurveTo(w * 0.45, groundY + h * 0.05, w * 0.56, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Tree on left
    ctx.fillStyle = '#78350f';
    ctx.fillRect(w * 0.08, h * 0.36, w * 0.045, h * 0.36);
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(w * 0.1, h * 0.34, Math.min(w, h) * 0.13, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (bgId === 'classroom') {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, w, groundY);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, groundY, w, h - groundY);

    // Blackboard
    ctx.fillStyle = '#78350f';
    drawRoundedRect(ctx, w * 0.18, h * 0.14, w * 0.64, h * 0.36, 12);
    ctx.fill();
    ctx.fillStyle = '#064e3b';
    drawRoundedRect(ctx, w * 0.2, h * 0.16, w * 0.6, h * 0.32, 8);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = `bold ${Math.round(Math.min(w, h) * 0.032)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('A + B = C   ·   2 + 2 = 4', w * 0.5, h * 0.33);
    return;
  }

  if (bgId === 'city') {
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#1e293b');
    sky.addColorStop(1, '#38bdf8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, groundY);

    // City buildings
    const colors = ['#334155', '#475569', '#1e293b', '#3b82f6'];
    for (let i = 0; i < 6; i += 1) {
      const bw = w / 6;
      const bh = h * (0.28 + ((i * 17) % 25) / 100);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(i * bw + 4, groundY - bh, bw - 8, bh);
      ctx.fillStyle = '#fde047';
      for (let wy = groundY - bh + 18; wy < groundY - 24; wy += 28) {
        ctx.fillRect(i * bw + 14, wy, 10, 12);
        ctx.fillRect(i * bw + bw - 28, wy, 10, 12);
      }
    }

    // Sidewalk & road
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, groundY, w, h * 0.1);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, groundY + h * 0.1, w, h - (groundY + h * 0.1));
    return;
  }

  if (bgId === 'living-room') {
    ctx.fillStyle = '#312e81';
    ctx.fillRect(0, 0, w, groundY);
    ctx.fillStyle = '#4338ca';
    ctx.fillRect(0, groundY - h * 0.04, w, h * 0.04);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, groundY, w, h - groundY);

    // Window with moonlight
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, w * 0.36, h * 0.16, w * 0.28, h * 0.28, 10);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(w * 0.54, h * 0.25, Math.min(w, h) * 0.04, 0, Math.PI * 2);
    ctx.fill();

    // Sofa
    ctx.fillStyle = '#be123c';
    drawRoundedRect(ctx, w * 0.24, groundY - h * 0.14, w * 0.52, h * 0.14, 14);
    ctx.fill();
    return;
  }

  if (bgId === 'train-station') {
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(1, '#f97316');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, groundY);

    // Canopy roof
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, h * 0.18, w, h * 0.06);
    ctx.fillRect(w * 0.18, h * 0.24, 12, groundY - h * 0.24);
    ctx.fillRect(w * 0.82, h * 0.24, 12, groundY - h * 0.24);

    // Platform
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, groundY + 8, w, 6);
    return;
  }

  // 'mela' (Boishakhi Mela / Fair)
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#fb923c');
  sky.addColorStop(1, '#fde68a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, groundY);

  // Ferris wheel silhouette
  const fwX = w * 0.76;
  const fwY = h * 0.42;
  const fwR = Math.min(w, h) * 0.22;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(fwX, fwY, fwR, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (Math.PI / 4) * i + time * 0.4;
    ctx.beginPath();
    ctx.moveTo(fwX, fwY);
    ctx.lineTo(fwX + fwR * Math.cos(a), fwY + fwR * Math.sin(a));
    ctx.stroke();
  }

  // Colorful festival bunting
  const bannerColors = ['#ef4444', '#10b981', '#f59e0b', '#3b82f6'];
  for (let i = 0; i < 12; i += 1) {
    const bx = (w / 12) * i;
    ctx.fillStyle = bannerColors[i % bannerColors.length];
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + w / 12, 0);
    ctx.lineTo(bx + w / 24, h * 0.08);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#9a3412';
  ctx.fillRect(0, groundY, w, h - groundY);
}

/**
 * Draw an articulated 2D character with automatic blinking, lip-sync, and action animation.
 */
function drawCharacter(
  ctx: CanvasRenderingContext2D,
  char: SceneCharacter,
  canvasW: number,
  canvasH: number,
  time: number,
  isSpeaking: boolean
) {
  const unit = Math.min(canvasW, canvasH) * 0.14 * char.scale;
  const cx = char.x * canvasW;
  const cy = char.y * canvasH;

  const isWalking = char.action === 'walk';
  const isWaving = char.action === 'wave';
  const isTalking = isSpeaking || char.action === 'talk';

  const bounce = isWalking
    ? Math.abs(Math.sin(time * 8)) * unit * 0.08
    : Math.sin(time * 2.5) * unit * 0.02;

  // Periodic blink every 3.2s
  const blinkCycle = time % 3.2;
  const isBlinking = blinkCycle > 3.05;

  // Palette per preset
  const palette: Record<
    CharacterPresetId,
    { skin: string; shirt: string; pants: string; hair: string }
  > = {
    boy: { skin: '#f1c27d', shirt: '#2563eb', pants: '#1e293b', hair: '#0f172a' },
    girl: { skin: '#ffdbac', shirt: '#e11d48', pants: '#4c1d95', hair: '#1e1b4b' },
    elder: { skin: '#e0ac69', shirt: '#059669', pants: '#334155', hair: '#e2e8f0' },
    monkey: { skin: '#b45309', shirt: '#92400e', pants: '#78350f', hair: '#451a03' },
    crocodile: { skin: '#16a34a', shirt: '#15803d', pants: '#14532d', hair: '#22c55e' },
    ghost: { skin: '#e0f2fe', shirt: '#bae6fd', pants: '#7dd3fc', hair: '#ffffff' },
  };

  const colors = palette[char.presetId];

  ctx.save();
  ctx.translate(cx, cy - bounce);
  if (char.flipX) ctx.scale(-1, 1);

  if (char.presetId === 'ghost') {
    // Floating ghost silhouette
    ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
    ctx.beginPath();
    ctx.arc(0, -unit * 0.55, unit * 0.45, Math.PI, 0);
    ctx.lineTo(unit * 0.45, unit * 0.35);
    for (let i = 3; i >= -3; i -= 1) {
      ctx.lineTo((unit * 0.45 * i) / 3, unit * (i % 2 === 0 ? 0.25 : 0.4));
    }
    ctx.closePath();
    ctx.fill();
  } else {
    // Legs
    const legSwing = isWalking ? Math.sin(time * 8) * 0.35 : 0;
    ctx.strokeStyle = colors.pants;
    ctx.lineWidth = unit * 0.16;
    ctx.lineCap = 'round';

    ctx.save();
    ctx.translate(-unit * 0.14, 0);
    ctx.rotate(legSwing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, unit * 0.55);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(unit * 0.14, 0);
    ctx.rotate(-legSwing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, unit * 0.55);
    ctx.stroke();
    ctx.restore();

    // Torso
    ctx.fillStyle = colors.shirt;
    drawRoundedRect(ctx, -unit * 0.28, -unit * 0.65, unit * 0.56, unit * 0.72, unit * 0.14);
    ctx.fill();

    // Arms
    ctx.strokeStyle = colors.skin;
    ctx.lineWidth = unit * 0.13;

    // Left arm
    ctx.save();
    ctx.translate(-unit * 0.28, -unit * 0.52);
    ctx.rotate(isWalking ? -legSwing : isTalking ? Math.sin(time * 7) * 0.25 + 0.2 : 0.18);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-unit * 0.12, unit * 0.42);
    ctx.stroke();
    ctx.restore();

    // Right arm (wave or talk gesture)
    ctx.save();
    ctx.translate(unit * 0.28, -unit * 0.52);
    const rightAngle = isWaving
      ? -2.3 + Math.sin(time * 10) * 0.4
      : isTalking
        ? -0.6 + Math.sin(time * 9) * 0.3
        : isWalking
          ? legSwing
          : -0.18;
    ctx.rotate(rightAngle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(unit * 0.12, unit * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  // Head
  const headY = char.presetId === 'ghost' ? -unit * 0.55 : -unit * 1.02;
  ctx.fillStyle = colors.skin;
  ctx.beginPath();
  ctx.arc(0, headY, unit * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Preset details (Monkey ears / Croc snout / Hair)
  if (char.presetId === 'monkey') {
    ctx.fillStyle = colors.skin;
    ctx.beginPath();
    ctx.arc(-unit * 0.36, headY, unit * 0.12, 0, Math.PI * 2);
    ctx.arc(unit * 0.36, headY, unit * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (char.presetId === 'crocodile') {
    ctx.fillStyle = colors.skin;
    drawRoundedRect(ctx, unit * 0.12, headY - unit * 0.08, unit * 0.38, unit * 0.22, unit * 0.08);
    ctx.fill();
  } else if (char.presetId !== 'ghost') {
    ctx.fillStyle = colors.hair;
    ctx.beginPath();
    ctx.arc(0, headY - unit * 0.08, unit * 0.36, Math.PI, 0);
    ctx.fill();
  }

  // Eyes (with blinking)
  const eyeY = headY - unit * 0.04;
  ctx.fillStyle = '#0f172a';
  if (isBlinking) {
    ctx.lineWidth = Math.max(2, unit * 0.04);
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-unit * 0.18, eyeY);
    ctx.lineTo(-unit * 0.06, eyeY);
    ctx.moveTo(unit * 0.06, eyeY);
    ctx.lineTo(unit * 0.18, eyeY);
    ctx.stroke();
  } else {
    const eyeR = char.expression === 'surprised' ? unit * 0.065 : unit * 0.048;
    ctx.beginPath();
    ctx.arc(-unit * 0.12, eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(unit * 0.12, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows for angry/sad
  if (char.expression === 'angry') {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, unit * 0.04);
    ctx.beginPath();
    ctx.moveTo(-unit * 0.2, eyeY - unit * 0.12);
    ctx.lineTo(-unit * 0.05, eyeY - unit * 0.07);
    ctx.moveTo(unit * 0.2, eyeY - unit * 0.12);
    ctx.lineTo(unit * 0.05, eyeY - unit * 0.07);
    ctx.stroke();
  }

  // Mouth (Lip-sync flapping when speaking!)
  const mouthY = headY + unit * 0.16;
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(2, unit * 0.035);

  if (isTalking) {
    const openH = (0.04 + Math.abs(Math.sin(time * 16)) * 0.09) * unit;
    ctx.beginPath();
    ctx.ellipse(0, mouthY, unit * 0.1, openH, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (char.expression === 'happy') {
    ctx.beginPath();
    ctx.arc(0, mouthY - unit * 0.03, unit * 0.11, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (char.expression === 'sad') {
    ctx.beginPath();
    ctx.arc(0, mouthY + unit * 0.08, unit * 0.1, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
  } else if (char.expression === 'surprised') {
    ctx.beginPath();
    ctx.arc(0, mouthY, unit * 0.06, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-unit * 0.09, mouthY);
    ctx.lineTo(unit * 0.09, mouthY);
    ctx.stroke();
  }

  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawDialogueOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: CartoonScene,
  subtitleStyle: SubtitleStyle
) {
  const text = scene.dialogue.text.trim();
  if (!text) return;

  const speaker = scene.characters.find((c) => c.id === scene.dialogue.speakerId);
  const fontSize = Math.round(Math.min(w, h) * 0.036);
  ctx.font = `600 ${fontSize}px "Noto Sans Bengali", "Hind Siliguri", Inter, sans-serif`;

  if (subtitleStyle === 'caption') {
    const maxW = w * 0.86;
    const lines = wrapLines(ctx, text, maxW);
    const lineH = fontSize * 1.35;
    const boxH = lines.length * lineH + 26;
    const boxY = h - boxH - h * 0.04;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    drawRoundedRect(ctx, w * 0.05, boxY, w * 0.9, boxH, 14);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, boxY + 13 + lineH * (idx + 0.5));
    });
    return;
  }

  // Speech Bubble
  const maxBubbleW = w * 0.56;
  const lines = wrapLines(ctx, text, maxBubbleW - 32);
  const lineH = fontSize * 1.32;
  const measuredW = Math.max(...lines.map((l) => ctx.measureText(l).width), 80);
  const bubbleW = Math.min(maxBubbleW, measuredW + 34);
  const bubbleH = lines.length * lineH + 24;

  const anchorX = speaker ? speaker.x * w : w * 0.5;
  const anchorY = speaker ? Math.max(bubbleH + 30, speaker.y * h - Math.min(w, h) * 0.28) : h * 0.25;
  const bx = Math.max(16, Math.min(w - bubbleW - 16, anchorX - bubbleW / 2));
  const by = Math.max(16, anchorY - bubbleH);

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, bx, by, bubbleW, bubbleH, 16);
  ctx.fill();
  ctx.stroke();

  // Bubble pointer tail
  const tailX = Math.max(bx + 20, Math.min(bx + bubbleW - 20, anchorX));
  ctx.beginPath();
  ctx.moveTo(tailX - 10, by + bubbleH - 1);
  ctx.lineTo(tailX, by + bubbleH + 16);
  ctx.lineTo(tailX + 10, by + bubbleH - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, idx) => {
    ctx.fillText(line, bx + bubbleW / 2, by + 12 + lineH * (idx + 0.5));
  });
  ctx.restore();
}

export function renderCartoonSceneFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: CartoonScene,
  localTime: number,
  subtitleStyle: SubtitleStyle,
  selectedCharId?: string | null
) {
  ctx.save();
  const zoom = Math.max(1.0, Math.min(1.3, scene.cameraZoom || 1.0));
  if (zoom > 1.001) {
    ctx.translate(w / 2, h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -h / 2);
  }

  drawBackground(ctx, w, h, scene.backgroundId, localTime);

  const isDialogueActive =
    localTime >= scene.dialogue.startTime &&
    localTime <= scene.dialogue.startTime + scene.dialogue.duration;

  for (const char of scene.characters) {
    const speaking = isDialogueActive && char.id === scene.dialogue.speakerId;
    drawCharacter(ctx, char, w, h, localTime, speaking);

    if (selectedCharId && char.id === selectedCharId) {
      const unit = Math.min(w, h) * 0.14 * char.scale;
      ctx.save();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(
        char.x * w - unit * 0.55,
        char.y * h - unit * 1.45,
        unit * 1.1,
        unit * 2.1
      );
      ctx.restore();
    }
  }

  ctx.restore();

  if (isDialogueActive) {
    drawDialogueOverlay(ctx, w, h, scene, subtitleStyle);
  }
}

export function renderStoryFrameAtTime(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  story: StoryTemplate,
  globalTime: number,
  subtitleStyle: SubtitleStyle,
  selectedCharId?: string | null
) {
  const resolved = resolveSceneAtGlobalTime(story, globalTime);
  if (!resolved) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  renderCartoonSceneFrame(
    ctx,
    w,
    h,
    resolved.scene,
    resolved.localTime,
    subtitleStyle,
    selectedCharId
  );

  // Fade transition at start of scene
  if (resolved.scene.transition === 'fade' && resolved.localTime < 0.35) {
    const alpha = 1 - resolved.localTime / 0.35;
    ctx.fillStyle = `rgba(0,0,0,${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

export function hitTestCartoonCharacter(
  scene: CartoonScene,
  normX: number,
  normY: number
): SceneCharacter | null {
  for (let i = scene.characters.length - 1; i >= 0; i -= 1) {
    const ch = scene.characters[i];
    const halfW = 0.08 * ch.scale;
    const topY = ch.y - 0.22 * ch.scale;
    const bottomY = ch.y + 0.1 * ch.scale;
    if (
      Math.abs(normX - ch.x) <= halfW &&
      normY >= topY &&
      normY <= bottomY
    ) {
      return ch;
    }
  }
  return null;
}

export function isWebCodecsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof VideoEncoder !== 'undefined' &&
    typeof VideoFrame !== 'undefined'
  );
}

async function findAvcCodec(
  width: number,
  height: number,
  bitrate: number,
  fps: number
): Promise<string | null> {
  if (!isWebCodecsSupported()) return null;
  for (const codec of ['avc1.4d002a', 'avc1.640028', 'avc1.42001f']) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
      });
      if (res.supported) return codec;
    } catch {
      // Next profile
    }
  }
  return null;
}

export async function exportCartoonVideo(
  story: StoryTemplate,
  subtitleStyle: SubtitleStyle,
  resolution: '720p' | '1080p',
  onProgress: (frame: number, totalFrames: number) => void
): Promise<{ blob: Blob; ext: 'mp4' | 'webm' }> {
  const { width, height } = getStoryDimensions(story.format, resolution);
  const fps = 30;
  const totalDuration = Math.max(1, getTotalStoryDuration(story));
  const totalFrames = Math.round(totalDuration * fps);
  const bitrate = resolution === '1080p' ? 8_000_000 : 4_500_000;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create offscreen 2D canvas.');

  const codec = await findAvcCodec(width, height, bitrate, fps);

  if (codec) {
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width, height, frameRate: fps },
      fastStart: 'in-memory',
    });

    let encErr: Error | null = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encErr = err instanceof Error ? err : new Error(String(err));
      },
    });

    encoder.configure({ codec, width, height, bitrate, framerate: fps });
    const frameDurUs = Math.round(1_000_000 / fps);

    for (let i = 0; i < totalFrames; i += 1) {
      if (encErr) throw encErr;
      renderStoryFrameAtTime(ctx, width, height, story, i / fps, subtitleStyle, null);
      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDurUs,
        duration: frameDurUs,
      });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();
      onProgress(i + 1, totalFrames);
      if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    }

    await encoder.flush();
    encoder.close();
    muxer.finalize();
    return {
      blob: new Blob([target.buffer], { type: 'video/mp4' }),
      ext: 'mp4',
    };
  }

  // Fallback: MediaRecorder WebM
  const stream = canvas.captureStream(fps);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start();
  for (let i = 0; i < totalFrames; i += 1) {
    renderStoryFrameAtTime(ctx, width, height, story, i / fps, subtitleStyle, null);
    onProgress(i + 1, totalFrames);
    await new Promise((r) => setTimeout(r, 1000 / fps));
  }
  recorder.stop();
  return { blob: await done, ext: 'webm' };
}

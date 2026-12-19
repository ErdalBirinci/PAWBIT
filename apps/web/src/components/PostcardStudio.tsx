import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCharacter, renderPet, seasonForDate, type Season, type Stage } from '@pawbit/engine';
import { api, errorMessage } from '../lib/api';
import { useApp } from '../lib/store';
import { Modal, Spinner } from './ui';
import { HabitatRoom } from './HabitatRoom';
import { PixelGlyph } from './PixelGlyph';

type FrameChoice = 'auto' | Season;

const SEASON_META: Record<
  Season,
  { wallTop: string; wallBottom: string; floorTop: string; floorBottom: string; accent: string; particle: string }
> = {
  spring: {
    wallTop: '#3a2467',
    wallBottom: '#68408a',
    floorTop: '#b87862',
    floorBottom: '#8c5643',
    accent: '#ffb8d4',
    particle: '✿',
  },
  summer: {
    wallTop: '#12365f',
    wallBottom: '#26689b',
    floorTop: '#d39a62',
    floorBottom: '#a36c3e',
    accent: '#ffe066',
    particle: '✧',
  },
  autumn: {
    wallTop: '#3b1e3d',
    wallBottom: '#6b3a42',
    floorTop: '#b5723f',
    floorBottom: '#7e4a2a',
    accent: '#ffb067',
    particle: '❦',
  },
  winter: {
    wallTop: '#1c2147',
    wallBottom: '#3d497c',
    floorTop: '#a9b9d8',
    floorBottom: '#7283a8',
    accent: '#f4fbff',
    particle: '✦',
  },
};

const FRAME_CHOICES: FrameChoice[] = ['auto', 'spring', 'summer', 'autumn', 'winter'];

type T = (key: string, vars?: Record<string, string | number>) => string;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function speciesLabel(species: string, t: T): string {
  const key = `adopt.species.${slugify(species)}`;
  const out = t(key);
  return out === key ? species : out;
}

function stageLabel(stage: string, t: T): string {
  const key = `adopt.stage.${stage}`;
  const out = t(key);
  return out === key ? stage : out;
}

const DEFAULT_HABITAT = {
  wallpaper: 'wall-starlight',
  flooring: 'floor-wood',
  placed: ['cozy-mat', 'lamp', 'window', 'leafy-plant', 'sunny-rug'],
};

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines) {
    const consumed = lines.join(' ').split(' ').length;
    if (consumed < words.length) {
      let last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
}

export default function PostcardStudio({
  open,
  onClose,
  initialCaption = '',
  onShared,
}: {
  open: boolean;
  onClose: () => void;
  initialCaption?: string;
  onShared?: () => void;
}) {
  const { t } = useApp();
  const [pets, setPets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [caption, setCaption] = useState(initialCaption);
  const [frame, setFrame] = useState<FrameChoice>('auto');
  const [exporting, setExporting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCaption(initialCaption);
    setMessage(null);
    setFailure(null);
  }, [open, initialCaption]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    setError(null);
    api<any>('/pets')
      .then((res) => {
        if (!alive) return;
        const list = res.pets || [];
        setPets(list);
        setSelectedId((prev) => (prev && list.some((p: any) => p.id === prev) ? prev : list[0]?.id || null));
      })
      .catch((err) => {
        if (alive) setError(errorMessage(err));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, reloadKey]);

  const selected = useMemo(() => pets.find((p) => p.id === selectedId) || null, [pets, selectedId]);
  const character = selected ? getCharacter(selected.characterId) : null;
  const currentSeason = seasonForDate();
  const resolvedSeason: Season = frame === 'auto' ? currentSeason : frame;
  const season = SEASON_META[resolvedSeason];
  const text = caption.trim();
  const previewMessage =
    text || t('postcard.defaultMessage', { name: selected?.name || t('postcard.yourFriend') });

  async function downloadPng() {
    if (!selected || !character || exporting) return;
    setExporting(true);
    setFailure(null);
    setMessage(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error(t('postcard.error.canvas'));

      // Room background
      const wall = ctx.createLinearGradient(0, 0, 0, 560);
      wall.addColorStop(0, season.wallTop);
      wall.addColorStop(1, season.wallBottom);
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, 1200, 800);

      // Soft wall pattern and seasonal particles
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = season.accent;
      for (let i = 0; i < 26; i++) {
        const x = (i * 173 + 47) % 1160 + 20;
        const y = (i * 97 + 31) % 500 + 20;
        ctx.fillRect(x, y, i % 3 === 0 ? 5 : 3, i % 3 === 0 ? 5 : 3);
      }
      ctx.globalAlpha = 1;

      // Floor
      const floor = ctx.createLinearGradient(0, 540, 0, 800);
      floor.addColorStop(0, season.floorTop);
      floor.addColorStop(1, season.floorBottom);
      ctx.fillStyle = floor;
      ctx.fillRect(0, 540, 1200, 260);
      ctx.fillStyle = 'rgba(12, 8, 34, 0.24)';
      ctx.fillRect(0, 540, 1200, 6);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
      for (let x = 0; x <= 1200; x += 120) ctx.fillRect(x, 546, 3, 254);
      for (let y = 590; y < 800; y += 52) ctx.fillRect(0, y, 1200, 2);

      // Pixel moon / night sky window
      ctx.fillStyle = 'rgba(8, 5, 28, 0.38)';
      ctx.fillRect(860, 58, 210, 210);
      ctx.fillStyle = '#16123d';
      ctx.fillRect(872, 70, 186, 186);
      ctx.fillStyle = '#bfe3ff';
      ctx.fillRect(896, 94, 138, 138);
      ctx.fillStyle = season.accent;
      ctx.fillRect(936, 114, 24, 24);
      ctx.fillRect(958, 124, 30, 30);
      ctx.fillRect(978, 148, 24, 24);
      ctx.fillStyle = '#fff';
      ctx.fillRect(918, 132, 8, 8);
      ctx.fillRect(1000, 104, 8, 8);
      ctx.fillRect(916, 190, 6, 6);

      // Plant silhouette
      ctx.fillStyle = '#24573d';
      ctx.fillRect(70, 486, 84, 54);
      ctx.fillStyle = '#3a8a5e';
      ctx.fillRect(54, 438, 58, 48);
      ctx.fillRect(112, 450, 54, 48);
      ctx.fillStyle = '#9a5c3d';
      ctx.fillRect(78, 540, 68, 44);
      ctx.fillStyle = '#7a4630';
      ctx.fillRect(84, 548, 56, 36);

      // Warm lamp glow
      const glow = ctx.createRadialGradient(1040, 420, 10, 1040, 420, 200);
      glow.addColorStop(0, 'rgba(255, 214, 120, 0.48)');
      glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(820, 200, 380, 380);

      // Rug under the pet
      ctx.fillStyle = 'rgba(10, 6, 28, 0.26)';
      ctx.beginPath();
      ctx.ellipse(600, 676, 292, 64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = season.accent;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(600, 668, 254, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(12, 8, 34, 0.35)';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Pet sprite rendered from the shared engine
      const petCanvas = document.createElement('canvas');
      renderPet(petCanvas, {
        characterId: selected.characterId,
        stage: selected.stage as Stage,
        branchId: selected.branch || null,
        equipped: selected.equipped || [],
        animation: 'happy',
        particles: true,
        sleeping: !!selected.sleeping,
        seed: selected.id,
        size: 520,
        time: 1600,
      });
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(petCanvas, 340, 74, 520, 520);

      // Seasonal accents on top
      ctx.font = '700 34px "Nunito", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = 0.82;
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = season.accent;
        ctx.fillText(season.particle, 140 + ((i * 157) % 850), 96 + ((i * 83) % 330));
      }
      ctx.globalAlpha = 1;

      // Caption band
      ctx.fillStyle = 'rgba(10, 7, 26, 0.95)';
      ctx.fillRect(26, 606, 1148, 168);
      ctx.fillStyle = season.accent;
      ctx.fillRect(50, 630, 8, 120);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 44px "Fredoka", "Nunito", sans-serif';
      ctx.fillText(selected.name, 82, 654);
      ctx.fillStyle = 'rgba(201, 184, 255, 0.95)';
      ctx.font = '700 21px "Nunito", sans-serif';
      const metaVars = {
        character: character.name,
        species: speciesLabel(character.species, t),
        stage: stageLabel(String(selected.stage), t).toUpperCase(),
        level: selected.level,
        branch: selected.branch || '',
      };
      const meta = selected.branch
        ? t('postcard.metaBranch', metaVars)
        : t('postcard.meta', metaVars);
      ctx.fillText(meta, 82, 692);
      ctx.fillStyle = '#f7f2ff';
      ctx.font = '600 25px "Nunito", sans-serif';
      const lines = wrapText(ctx, previewMessage, 1010, 2);
      lines.forEach((line, i) => ctx.fillText(line, 82, 728 + i * 30));

      // PAWBIT pixel brand
      ctx.font = '700 20px "Silkscreen", monospace';
      ctx.fillStyle = '#ffd166';
      ctx.fillText('PAWBIT', 1010, 646);
      ctx.fillStyle = '#ff8fb8';
      ctx.fillRect(1124, 636, 14, 14);
      ctx.fillStyle = '#6fe7c8';
      ctx.fillRect(1110, 650, 14, 14);

      // Pixel border and corners
      ctx.strokeStyle = '#120e2b';
      ctx.lineWidth = 26;
      ctx.strokeRect(13, 13, 1174, 774);
      ctx.strokeStyle = '#c9b8ff';
      ctx.lineWidth = 6;
      ctx.strokeRect(26, 26, 1148, 748);
      const corners: [number, number, string][] = [
        [26, 26, '#ffd166'],
        [1132, 26, '#ff8fb8'],
        [26, 702, '#6fe7c8'],
        [1132, 702, '#ff8fb8'],
      ];
      for (const [cx, cy, color] of corners) {
        ctx.fillStyle = '#120e2b';
        ctx.fillRect(cx - 10, cy - 10, 42, 42);
        ctx.fillStyle = color;
        ctx.fillRect(cx, cy, 22, 22);
      }

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error(t('postcard.error.png'));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeName = selected.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'pet';
      link.href = url;
      link.download = `pawbit-postcard-${safeName}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setMessage(t('postcard.success.downloaded'));
    } catch (err) {
      setFailure(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  async function shareToFeed() {
    if (sharing) return;
    setSharing(true);
    setFailure(null);
    setMessage(null);
    try {
      await api('/social/posts', { body: { caption: caption.trim() || undefined } });
      setMessage(t('postcard.success.shared'));
      onShared?.();
    } catch (err) {
      setFailure(errorMessage(err));
    } finally {
      setSharing(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('postcard.title')} wide>
      {loading && pets.length === 0 ? (
        <div className="py-12 flex flex-col items-center gap-2" role="status">
          <Spinner size={24} />
          <p className="pw-muted text-sm">{t('postcard.loading')}</p>
        </div>
      ) : error && pets.length === 0 ? (
        <div className="pw-card p-5" role="alert">
          <p className="font-bold">{t('postcard.loadErrorTitle')}</p>
          <p className="pw-muted text-sm mt-1">{error}</p>
          <button type="button" className="pw-btn pw-btn-secondary pw-btn-sm mt-3" onClick={() => setReloadKey((k) => k + 1)}>
            {t('postcard.tryAgain')}
          </button>
        </div>
      ) : pets.length === 0 ? (
        <div className="pw-card p-6 text-center">
          <PixelGlyph name="heart" size={30} className="mx-auto mb-2" />
          <h3 className="font-display font-semibold text-xl">{t('postcard.emptyTitle')}</h3>
          <p className="pw-muted text-sm mt-1">{t('postcard.emptySub')}</p>
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            <Link to="/adopt" className="pw-btn pw-btn-sm" onClick={onClose}>{t('postcard.emptyCta')}</Link>
            <button type="button" className="pw-btn pw-btn-secondary pw-btn-sm" onClick={onClose}>{t('postcard.close')}</button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr] gap-5 items-start">
          {/* Live preview */}
          <div>
            <div className="pw-postcard-preview">
              <div className="relative">
                <HabitatRoom
                  habitat={selected?.habitat || DEFAULT_HABITAT}
                  pet={{
                    characterId: selected.characterId,
                    stage: selected.stage as Stage,
                    branch: selected.branch,
                    equipped: selected.equipped || [],
                    sleeping: selected.sleeping,
                    animation: selected.sleeping ? 'sleep' : 'happy',
                  }}
                  petSize={150}
                  season={resolvedSeason}
                  overlay={
                    <div className="absolute top-2 left-2 z-10 flex gap-1.5">
                      <span className="pw-chip pw-scene-chip">{t('postcard.chip', { season: t(`postcard.season.${resolvedSeason}`) })}</span>
                    </div>
                  }
                />
              </div>
              <div className="p-4" style={{ background: 'var(--surface-2)', borderTop: '2px solid var(--border)' }}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="pw-eyebrow !text-[10px]">{t('postcard.noteFrom', { name: selected.name })}</p>
                    <p className="font-display font-semibold text-xl mt-1 truncate">
                      {t('postcard.petLine', { name: selected.name, character: character?.name || '' })}
                    </p>
                  </div>
                  <PixelGlyph name="paw" size={24} accent="var(--gold)" />
                </div>
                <p className="text-sm mt-2 leading-relaxed break-words whitespace-pre-wrap">{previewMessage}</p>
                <div className="flex flex-wrap items-center gap-2 mt-3 text-[10px] pw-faint">
                  <span className="pw-chip !text-[10px] capitalize">{stageLabel(String(selected.stage), t)}</span>
                  <span className="pw-chip !text-[10px]">{t('postcard.level', { level: selected.level })}</span>
                  <span className="pw-chip !text-[10px]">{t('postcard.frameChip', { season: t(`postcard.season.${resolvedSeason}`) })}</span>
                  <span className="ml-auto font-pixel">PAWBIT</span>
                </div>
              </div>
            </div>
            <p className="text-[11px] pw-faint mt-2">{t('postcard.previewNote')}</p>
          </div>

          {/* Controls */}
          <div className="space-y-4">
            <div>
              <label className="pw-label" htmlFor="postcard-pet">{t('postcard.companion')}</label>
              {pets.length > 1 ? (
                <select
                  id="postcard-pet"
                  className="pw-select"
                  value={selectedId || ''}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {getCharacter(p.characterId).name}
                    </option>
                  ))}
                </select>
              ) : (
                <p id="postcard-pet" className="pw-panel p-3 text-sm font-bold">
                  {selected?.name} · {character?.name}
                </p>
              )}
            </div>

            <div>
              <p className="pw-label" id="postcard-frame-label">{t('postcard.seasonalFrame')}</p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="postcard-frame-label">
                {FRAME_CHOICES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`pw-btn pw-btn-sm ${frame === s ? '' : 'pw-btn-secondary'}`}
                    aria-pressed={frame === s}
                    onClick={() => setFrame(s)}
                  >
                    {t(`postcard.season.${s}`)}
                  </button>
                ))}
              </div>
              {frame === 'auto' && (
                <p className="text-[11px] pw-faint mt-1.5">
                  {t('postcard.autoPalette', { season: t(`postcard.season.${currentSeason}`) })}
                </p>
              )}
            </div>

            <div>
              <label className="pw-label" htmlFor="postcard-message">{t('postcard.message')}</label>
              <textarea
                id="postcard-message"
                className="pw-textarea"
                rows={3}
                maxLength={140}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={t('postcard.placeholder', { name: selected?.name || t('postcard.myCompanion') })}
              />
              <div className="flex justify-between mt-1 text-[11px] pw-faint">
                <span>{t('postcard.emptyHint')}</span>
                <span>{caption.length}/140</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" className="pw-btn" onClick={() => void downloadPng()} disabled={exporting || !selected}>
                {exporting ? <Spinner size={15} /> : <PixelGlyph name="star" size={15} />}
                {exporting ? t('postcard.creatingPng') : t('postcard.downloadPng')}
              </button>
              <button type="button" className="pw-btn pw-btn-secondary" onClick={() => void shareToFeed()} disabled={sharing}>
                {sharing ? <Spinner size={15} /> : <PixelGlyph name="send" size={15} />}
                {sharing ? t('postcard.sharing') : t('postcard.shareToFeed')}
              </button>
            </div>

            {message && (
              <p className="pw-panel p-3 text-sm font-bold text-[var(--mint)]" role="status">
                {message}
              </p>
            )}
            {failure && (
              <p className="pw-panel p-3 text-sm font-bold text-[var(--danger)]" role="alert">
                {failure}
              </p>
            )}
            <p className="text-[11] pw-faint leading-relaxed">{t('postcard.footnote')}</p>
          </div>
        </div>
      )}
    </Modal>
  );
}

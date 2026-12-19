import { Link } from 'react-router-dom';
import { ArrowRight, Check, Library, Heart, Lock, PawPrint, Sparkles } from 'lucide-react';
import { CHARACTERS, STAGES, getCharacter } from '@pawbit/engine';
import { api } from '../lib/api';
import { useApp, useAsync } from '../lib/store';
import { ErrorBox, PageHeader, PageLoader, Pill } from '../components/ui';
import { PetCard } from '../components/PetCard';
import { PetCanvas } from '../components/PetCanvas';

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

export default function Pets() {
  const { t } = useApp();
  const data = useAsync(async () => {
    const [petsRes, galleryRes] = await Promise.all([api<any>('/pets'), api<any>('/evolution/gallery')]);
    return { pets: petsRes.pets || [], slots: petsRes.slots || 2, gallery: galleryRes.pets || [] };
  }, []);

  if (data.loading && !data.data) return <PageLoader label={t('pets.loading')} />;
  if (data.error && !data.data) return <ErrorBox message={data.error} onRetry={data.reload} />;
  const d = data.data!;

  return (
    <div className="pw-page">
      <PageHeader
        eyebrow={t('pets.eyebrow')}
        title={t('pets.title')}
        subtitle={t('pets.subtitle', { count: d.pets.length, slots: d.slots })}
        actions={
          <Link to="/adopt" className="pw-btn pw-btn-sm">
            <Heart size={15} /> {t('pets.adopt')}
          </Link>
        }
      />

      <section className="mb-10">
        <h2 className="font-display font-semibold text-2xl mb-4 flex items-center gap-2">
          <PawPrint size={20} className="text-[var(--pink)]" /> {t('pets.myPets')}
        </h2>
        {d.pets.length === 0 ? (
          <div className="pw-card p-8 text-center">
            <p className="font-bold text-lg">{t('pets.emptyTitle')}</p>
            <p className="pw-muted text-sm mt-1">{t('pets.emptySub')}</p>
            <Link to="/adopt" className="pw-btn mt-4"><Heart size={16} /> {t('pets.openGallery')}</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {d.pets.map((pet: any) => (
              <PetCard key={pet.id} pet={pet} />
            ))}
          </div>
        )}
      </section>

      <section className="mb-10">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display font-semibold text-2xl flex items-center gap-2">
              <Library size={20} className="text-[var(--lav)]" /> {t('pets.collectionTitle')}
            </h2>
            <p className="pw-muted text-sm mt-1">
              {t('pets.collectionSub', { count: d.pets.length, total: CHARACTERS.length })}
            </p>
          </div>
          <Link to="/evolution" className="pw-btn pw-btn-secondary pw-btn-sm">
            <Sparkles size={14} /> {t('pets.evolutionGallery')}
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          {CHARACTERS.map((c) => {
            const mine = d.pets.find((p: any) => p.characterId === c.id);
            const owned = !!mine;
            return (
              <div key={c.id} className="pw-card p-3 text-center flex flex-col items-center gap-2" style={{ borderColor: owned ? 'rgba(111,231,200,.4)' : undefined }}>
                <div className="relative w-full rounded-2xl py-2 grid place-items-center" style={{ background: `radial-gradient(circle at 50% 58%, ${c.palette.accent}30, transparent 65%)` }}>
                  <PetCanvas characterId={c.id} stage={mine ? mine.stage : 'child'} branchId={mine ? mine.branch : null} size={92} particles={owned} title={c.name} />
                  {!owned && (
                    <span className="absolute top-1 right-1 pw-icon-btn !w-6 !h-6 !rounded-lg !bg-[rgba(10,7,26,.55)]">
                      <Lock size={12} />
                    </span>
                  )}
                  {owned && (
                    <span className="absolute top-1 right-1 w-5 h-5 rounded-lg grid place-items-center bg-[rgba(111,231,200,.9)] text-[#06281f]">
                      <Check size={12} />
                    </span>
                  )}
                </div>
                <div>
                  <p className="font-bold text-sm leading-tight">{c.name}</p>
                  <p className="text-[11px] pw-faint">{speciesLabel(c.species, t)}</p>
                </div>
                {mine ? (
                  <Link to={`/play/${mine.id}`} className="pw-btn pw-btn-secondary pw-btn-sm w-full !py-1 text-[12px]">
                    {t('pets.open')} <ArrowRight size={12} />
                  </Link>
                ) : (
                  <Link to={`/adopt?pick=${c.id}`} className="pw-chip w-full justify-center hover:border-[var(--lav)] text-[11px]">
                    {t('pets.adoptName', { name: c.name })}
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="font-display font-semibold text-2xl mb-1 flex items-center gap-2">
          <Sparkles size={20} className="text-[var(--gold)]" /> {t('pets.growthTitle')}
        </h2>
        <p className="pw-muted text-sm mb-4">{t('pets.growthSub')}</p>
        <div className="pw-card p-4 overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="text-left pw-faint text-xs">
                <th className="pb-2 font-bold">{t('pets.col.companion')}</th>
                {STAGES.map((s) => <th key={s} className="pb-2 font-bold capitalize">{t(`adopt.stage.${s}`)}</th>)}
                <th className="pb-2 font-bold">{t('pets.col.branches')}</th>
              </tr>
            </thead>
            <tbody>
              {(d.gallery as any[]).length === 0 && (
                <tr><td colSpan={8} className="py-4 pw-muted">{t('pets.growthEmpty')}</td></tr>
              )}
              {(d.gallery as any[]).map((g: any) => {
                const c = getCharacter(g.characterId);
                const curIdx = STAGES.indexOf(g.stage);
                return (
                  <tr key={g.petId} className="border-t" style={{ borderColor: 'var(--border)' }}>
                    <td className="py-2.5 pr-3">
                      <Link to={`/play/${g.petId}/evolution`} className="font-bold hover:underline">{g.name}</Link>
                      <span className="pw-faint text-xs block">{c.name}</span>
                    </td>
                    {STAGES.map((s, i) => (
                      <td key={s} className="py-2.5 pr-2">
                        {i <= curIdx ? <Check size={15} className={i === curIdx ? 'text-[var(--gold)]' : 'text-[var(--mint)]'} /> : <span className="pw-faint">·</span>}
                      </td>
                    ))}
                    <td className="py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {c.branches.map((b) => (
                          <Pill key={b.id} tone={g.branch === b.id ? 'pink' : 'default'} className="!text-[10px]">{b.title}</Pill>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

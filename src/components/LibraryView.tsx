import React, { useMemo, useState } from 'react';
import { SongChart, StudyList } from '../types/music';

interface LibraryViewProps {
  charts: SongChart[];
  studyLists: StudyList[];
  onOpenChart: (chartId: string) => void;
  onToggleFavorite: (chartId: string) => void;
  onToggleChartInList: (chartId: string, listId: string) => void;
  onCreateStudyList: (name: string) => void;
  onDeleteChart: (chartId: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  charts,
  studyLists,
  onOpenChart,
  onToggleFavorite,
  onToggleChartInList,
  onCreateStudyList,
  onDeleteChart,
}) => {
  const [activeListId, setActiveListId] = useState<string>('all');
  const [activeStyle, setActiveStyle] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'recent' | 'az' | 'bpm'>('recent');

  const [showNewListForm, setShowNewListForm] = useState(false);
  const [newListName, setNewListName] = useState('');

  const getListCount = (listId: string) => {
    if (listId === 'all') return charts.length;
    if (listId === 'favs') return charts.filter((c) => c.favorite).length;
    return charts.filter((c) => c.lists.includes(listId)).length;
  };

  const availableStyles = useMemo(() => {
    const base = ['Todos', 'Jazz Waltz', 'Bossa Nova', 'Medium Swing', 'Ballad'];
    const extras = charts
      .map((c) => c.style)
      .filter((s) => s && !base.includes(s));
    return [...base, ...Array.from(new Set(extras))];
  }, [charts]);

  const activeListObj = studyLists.find((l) => l.id === activeListId) || studyLists[0];

  const filteredCharts = useMemo(() => {
    const list = charts.filter((c) => {
      if (activeListId === 'favs' && !c.favorite) return false;
      if (activeListId !== 'all' && activeListId !== 'favs' && !c.lists.includes(activeListId)) {
        return false;
      }
      if (activeStyle !== 'Todos' && c.style !== activeStyle) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${c.title} ${c.composer} ${c.style} tom ${c.key}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'az') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'bpm') {
      return [...list].sort((a, b) => a.bpm - b.bpm);
    }
    return list;
  }, [charts, activeListId, activeStyle, searchQuery, sortBy]);

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newListName.trim();
    if (!trimmed) return;
    onCreateStudyList(trimmed);
    setNewListName('');
    setShowNewListForm(false);
  };

  const totalFavorites = charts.filter((c) => c.favorite).length;

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto p-gutter-lg pb-24 grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      {/* LEFT RAIL (3/12): Listas de Estudo */}
      <aside className="lg:col-span-3 flex flex-col gap-gutter-md" aria-label="Listas de estudo">
        <div className="p-gutter-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-lg text-light-on-surface">Listas de estudo</h2>
            <button
              type="button"
              onClick={() => setShowNewListForm((v) => !v)}
              aria-label="Criar nova lista de estudo"
              className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low border border-light-outline-variant text-light-primary hover:bg-light-surface-container transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">playlist_add</span>
            </button>
          </div>

          <ul className="flex flex-col gap-gutter-xs" role="listbox" aria-label="Filtrar por lista de estudo">
            {studyLists.map((list) => {
              const isActive = list.id === activeListId;
              return (
                <li key={list.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => setActiveListId(list.id)}
                    className={`w-full flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-sm rounded text-left transition-colors duration-state-change ${
                      isActive
                        ? 'bg-light-primary text-light-on-primary'
                        : 'text-light-on-surface hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span className="flex items-center gap-gutter-sm min-w-0">
                      <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                        {list.icon}
                      </span>
                      <span className="font-label text-label-lg truncate">{list.name}</span>
                    </span>
                    <span
                      className={`font-mono text-mono-sm tabular-nums px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-light-primary-container text-light-on-primary'
                          : 'bg-light-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      {getListCount(list.id)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {showNewListForm && (
            <form
              onSubmit={handleCreateList}
              className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant"
            >
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">Nome da lista</span>
                <input
                  type="text"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  autoFocus
                  placeholder="Ex: Repertório Sexta-feira"
                  className="w-full px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </label>
              <div className="flex items-center justify-end gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewListForm(false);
                    setNewListName('');
                  }}
                  className="px-gutter-sm py-gutter-xs rounded text-light-on-surface-variant font-label text-label-sm hover:bg-light-surface-container"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                >
                  Criar
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Quick Practice Summary Card */}
        <div className="p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-lg text-light-secondary" aria-hidden="true">music_note</span>
            <h3 className="font-title text-title-md text-light-on-surface">Resumo do repertório</h3>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
            <div className="p-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant">
              <span className="font-mono text-headline-md text-light-primary tabular-nums block">
                {charts.length}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">Cifras salvas</span>
            </div>
            <div className="p-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant">
              <span className="font-mono text-headline-md text-light-secondary tabular-nums block">
                {totalFavorites}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">Favoritas</span>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT (9/12): Search, Filters & Saved Charts Grid */}
      <section className="lg:col-span-9 flex flex-col gap-gutter-md" aria-label="Cifras salvas">
        {/* Page Heading + Search & Sort */}
        <div className="p-gutter-lg rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-baseline justify-between gap-gutter-md">
            <div>
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                {activeListObj?.name || 'Todas as cifras'}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {activeListObj?.desc ||
                  'Gerencie suas grades de compasso, organize listas de estudo e abra qualquer música no piano.'}
              </p>
            </div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {filteredCharts.length} {filteredCharts.length === 1 ? 'cifra' : 'cifras'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-md">
            <label className="flex-1 min-w-64">
              <span className="sr-only">Buscar cifra por título, estilo ou tom</span>
              <div className="relative flex items-center">
                <span className="material-symbols-outlined text-title-lg text-light-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">search</span>
                <input
                  id="lib-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por título, estilo ou tonalidade (ex: Moon River, Bossa, Tom F)"
                  className="w-full pl-10 pr-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </label>

            <div className="flex items-center gap-gutter-xs">
              <label htmlFor="lib-sort" className="font-label text-label-sm text-light-on-surface-variant">
                Ordenar:
              </label>
              <select
                id="lib-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'recent' | 'az' | 'bpm')}
                className="rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-sm py-gutter-sm pl-gutter-sm pr-gutter-lg focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              >
                <option value="recent">Mais recentes</option>
                <option value="az">Título (A–Z)</option>
                <option value="bpm">Andamento (BPM)</option>
              </select>
            </div>
          </div>

          {/* Style Filter Chips */}
          <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filtrar por estilo musical">
            {availableStyles.map((st) => {
              const isSel = st === activeStyle;
              return (
                <button
                  key={st}
                  type="button"
                  aria-pressed={isSel}
                  onClick={() => setActiveStyle(st)}
                  className={`inline-flex items-center px-gutter-md py-gutter-xs rounded-full font-label text-label-sm border transition-colors duration-state-change ${
                    isSel
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>

        {/* Saved Chord Charts Grid */}
        {filteredCharts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
            {filteredCharts.map((chart) => {
              const previewBars = chart.bars.slice(0, 4).map((b) => b.chords.join(' '));
              while (previewBars.length < 4) previewBars.push('—');

              return (
                <article
                  key={chart.id}
                  className="h-full p-gutter-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex flex-col justify-between gap-gutter-md hover:border-light-primary transition-colors duration-state-change"
                >
                  <div className="flex flex-col gap-gutter-sm">
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <div className="min-w-0">
                        <div className="flex items-center gap-gutter-xs mb-gutter-xs">
                          <span className="px-gutter-sm py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                            {chart.style}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {chart.updatedAt}
                          </span>
                        </div>
                        <h3 className="font-headline text-headline-md text-light-on-surface truncate">
                          {chart.title}
                        </h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {chart.composer}
                        </p>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(chart.id)}
                          aria-label={
                            chart.favorite
                              ? `Remover ${chart.title} dos favoritos`
                              : `Favoritar ${chart.title}`
                          }
                          className={`inline-flex items-center justify-center w-8 h-8 rounded hover:bg-light-surface-container transition-colors ${
                            chart.favorite ? 'text-light-secondary' : 'text-light-outline'
                          }`}
                        >
                          <span
                            className="material-symbols-outlined text-title-lg"
                            style={{ fontVariationSettings: `'FILL' ${chart.favorite ? 1 : 0}` }}
                            aria-hidden="true"
                          >
                            star
                          </span>
                        </button>
                        {charts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteChart(chart.id)}
                            aria-label={`Excluir ${chart.title}`}
                            title="Excluir cifra"
                            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-outline hover:text-light-error hover:bg-light-surface-container transition-colors"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        )}
                      </div>
                    </header>

                    {/* Mini 4-bar Real Book preview strip */}
                    <div className="grid grid-cols-4 rounded bg-light-surface-container-low border border-light-outline-variant overflow-hidden">
                      {previewBars.map((barText, i) => (
                        <div
                          key={i}
                          className={`px-gutter-xs py-gutter-sm text-center font-title text-title-md text-light-on-surface truncate ${
                            i > 0 ? 'border-l border-light-outline-variant' : ''
                          }`}
                        >
                          {barText}
                        </div>
                      ))}
                    </div>

                    {/* Metadata row */}
                    <div className="flex flex-wrap items-center gap-gutter-sm font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      <span className="px-1.5 py-0.5 rounded-sm bg-light-surface-container text-light-primary">
                        Tom {chart.key}
                      </span>
                      <span>{chart.bpm} BPM</span>
                      <span aria-hidden="true">·</span>
                      <span>{chart.timeSig}</span>
                      <span aria-hidden="true">·</span>
                      <span>{chart.bars.length} compassos</span>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                    <div className="flex items-center gap-gutter-xs">
                      <select
                        value=""
                        aria-label={`Adicionar ${chart.title} a uma lista`}
                        onChange={(e) => {
                          if (!e.target.value) return;
                          onToggleChartInList(chart.id, e.target.value);
                        }}
                        className="rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm py-1 pl-gutter-sm pr-gutter-lg focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                      >
                        <option value="">+ Lista de estudo</option>
                        {studyLists
                          .filter((l) => !l.isSystem)
                          .map((l) => (
                            <option key={l.id} value={l.id}>
                              {chart.lists.includes(l.id) ? `✓ ${l.name}` : l.name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenChart(chart.id)}
                      className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Abrir no editor</span>
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        ) : (
          /* Empty State */
          <div className="p-gutter-xl rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col items-center justify-center text-center gap-gutter-sm">
            <span className="material-symbols-outlined text-display-lg text-light-outline" aria-hidden="true">
              library_music
            </span>
            <h3 className="font-title text-title-lg text-light-on-surface">Nenhuma cifra encontrada</h3>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
              Tente limpar os filtros de busca ou crie uma nova cifra em grade de compassos.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveListId('all');
                setActiveStyle('Todos');
                setSearchQuery('');
              }}
              className="mt-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-lg text-light-primary hover:bg-light-surface-container"
            >
              Limpar filtros
            </button>
          </div>
        )}
      </section>
    </main>
  );
};

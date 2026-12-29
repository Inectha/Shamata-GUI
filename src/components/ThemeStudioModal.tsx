import {
  AlertTriangle,
  Check,
  Download,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  ACCENT_SWATCHES,
  applyCustomThemeCssVars,
  DEFAULT_CUSTOM_THEME,
  exportThemeProfileJson,
  loadSavedThemes,
  parseImportedThemeProfile,
  saveSavedThemes,
  STUDIO_BUNDLES,
  UI_THEMES,
  validateAndClampAccent,
} from '../core/themePresets';
import {
  getShortLicenseBadge,
  PIECE_SET_CATALOG,
} from '../core/pieceSetCatalog';
import {
  addCustomExportPieceSet,
  EXPORT_PIECE_STYLES,
  getExportPieceStyle,
  loadCustomExportPieceSets,
  removeCustomExportPieceSet,
  setExportPieceStyle,
  type CustomExportPieceSet,
  type ExportPieceStyle,
} from '../core/exportPieceVectors';
import type {
  BoardFrameStyleId,
  BoardTextureId,
  BoardThemeId,
  CoordsPlacementId,
  CustomThemeConfig,
  LanguageId,
  LegalMoveStyleId,
  PieceSetId,
  PieceShadowId,
  SavedThemeProfile,
  UiThemeId,
} from '../types/chess';
import {
  BOARD_FRAMES,
  BOARD_TEXTURES,
  BOARD_THEMES,
  ChessPieceSvg,
  getBoardFrameStyle,
  getCustomBoardImage,
  getCustomPieceImages,
  getSquareSurfaceStyle,
  PIECE_SETS,
  requestHubPieceImages,
  setCustomBoardImage,
  setCustomPieceImages,
} from './ChessPieces';

interface ThemeStudioModalProps {
  lang: LanguageId;
  uiTheme: UiThemeId;
  boardTheme: BoardThemeId;
  pieceSet: PieceSetId;
  customTheme: CustomThemeConfig;
  onChangeUiTheme: (t: UiThemeId) => void;
  onChangeBoardTheme: (b: BoardThemeId) => void;
  onChangePieceSet: (p: PieceSetId) => void;
  onChangeCustomTheme: (cfg: CustomThemeConfig) => void;
  onClose: () => void;
}

type StudioTab = 'presets' | 'board' | 'pieces' | 'app';

const PREVIEW_ROWS: Array<
  Array<{ piece?: { c: 'w' | 'b'; r: 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn' } }>
> = [
  [
    { piece: { c: 'b', r: 'rook' } },
    { piece: { c: 'b', r: 'knight' } },
    { piece: { c: 'b', r: 'bishop' } },
    { piece: { c: 'b', r: 'queen' } },
  ],
  [{ piece: { c: 'b', r: 'pawn' } }, {}, { piece: { c: 'b', r: 'pawn' } }, {}],
  [{}, { piece: { c: 'w', r: 'knight' } }, {}, { piece: { c: 'w', r: 'pawn' } }],
  [
    { piece: { c: 'w', r: 'rook' } },
    { piece: { c: 'w', r: 'queen' } },
    { piece: { c: 'w', r: 'king' } },
    { piece: { c: 'w', r: 'bishop' } },
  ],
];

const PREVIEW_FILES = ['a', 'b', 'c', 'd'];

export const ThemeStudioModal: React.FC<ThemeStudioModalProps> = ({
  lang,
  uiTheme,
  boardTheme,
  pieceSet,
  customTheme,
  onChangeUiTheme,
  onChangeBoardTheme,
  onChangePieceSet,
  onChangeCustomTheme,
  onClose,
}) => {
  const isNl = lang === 'nl';
  const [activeTab, setActiveTab] = useState<StudioTab>('presets');
  const [savedThemes, setSavedThemes] = useState<SavedThemeProfile[]>(() => loadSavedThemes());
  const [presetName, setPresetName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [exportPieceStyle, setExportPieceStyleState] = useState<ExportPieceStyle>(() =>
    getExportPieceStyle()
  );
  const [customExportSets, setCustomExportSets] = useState<CustomExportPieceSet[]>(() =>
    loadCustomExportPieceSets()
  );
  const [installedHubSets, setInstalledHubSets] = useState<
    Array<{
      id: string;
      name: string;
      author: string;
      license: string;
      installedAt: number;
      previews: Record<string, string>;
    }>
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadHubSets = () => {
      if (!window.shamata?.hubListInstalledPieceSets) return;
      void window.shamata
        .hubListInstalledPieceSets()
        .then((list) => setInstalledHubSets(list))
        .catch(() => {});
    };
    loadHubSets();
    window.addEventListener('shamata:hub-pieces-changed', loadHubSets);
    return () => window.removeEventListener('shamata:hub-pieces-changed', loadHubSets);
  }, []);

  useEffect(() => {
    if (activeTab !== 'pieces' || !window.shamata?.hubListInstalledPieceSets) return;
    void window.shamata
      .hubListInstalledPieceSets()
      .then((list) => setInstalledHubSets(list))
      .catch(() => {});
  }, [activeTab]);

  const activePieceSetLabel = (() => {
    if (pieceSet.startsWith('hub:')) {
      const hubId = pieceSet.slice(4);
      return (
        installedHubSets.find((s) => s.id === hubId)?.name ??
        PIECE_SET_CATALOG.find((e) => e.id === hubId)?.name ??
        hubId
      );
    }
    const found = PIECE_SETS.find((p) => p.id === pieceSet);
    return isNl ? found?.nameNl : found?.name;
  })();

  const activeBoardMeta = BOARD_THEMES[boardTheme] ?? BOARD_THEMES.walnut;
  const texture: BoardTextureId = customTheme.texture ?? 'none';
  const textureIntensity = customTheme.textureIntensity ?? 65;
  const frameStyle: BoardFrameStyleId = customTheme.frameStyle ?? 'classic';
  const coordsPlacement: CoordsPlacementId = customTheme.coordsPlacement ?? 'inside';
  const pieceScale = customTheme.pieceScale ?? 88;
  const pieceShadow: PieceShadowId = customTheme.pieceShadow ?? 'soft';
  const legalMoveStyle: LegalMoveStyleId = customTheme.legalMoveStyle ?? 'dots';
  const accentValidation = validateAndClampAccent(customTheme.accentColor, uiTheme);

  useEffect(() => {
    applyCustomThemeCssVars(customTheme, uiTheme);
  }, [customTheme, uiTheme]);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => {
      setStatusMsg((cur) => (cur === msg ? null : cur));
    }, 2400);
  };

  const updateField = <K extends keyof CustomThemeConfig>(key: K, value: CustomThemeConfig[K]) => {
    onChangeCustomTheme({ ...customTheme, [key]: value });
  };

  const handleSelectBoardTheme = (id: BoardThemeId) => {
    onChangeBoardTheme(id);
    const meta = BOARD_THEMES[id] ?? BOARD_THEMES.walnut;
    if (meta.defaultTexture) {
      updateField('texture', meta.defaultTexture);
    }
  };

  const handleHarmonizeAccent = () => {
    const targetAccent =
      boardTheme === 'custom'
        ? customTheme.darkSquare
        : activeBoardMeta.recommendedAccent ?? '#C99A5B';
    onChangeCustomTheme({
      ...customTheme,
      accentColor: targetAccent,
      useCustomAccent: true,
    });
    flashStatus(isNl ? 'Accent gesynchroniseerd met bord' : 'Accent synced with board');
  };

  const handleSaveTheme = () => {
    const trimmed = presetName.trim();
    if (!trimmed) {
      flashStatus(isNl ? 'Vul eerst een naam in' : 'Enter a theme name first');
      return;
    }
    const profile: SavedThemeProfile = {
      id: `theme-${Date.now()}`,
      name: trimmed.slice(0, 48),
      createdAt: Date.now(),
      uiTheme,
      boardTheme,
      pieceSet,
      customTheme: { ...customTheme },
    };
    const next = [profile, ...savedThemes].slice(0, 24);
    setSavedThemes(next);
    saveSavedThemes(next);
    setPresetName('');
    flashStatus(isNl ? `Opgeslagen: ${profile.name}` : `Saved: ${profile.name}`);
  };

  const handleApplySaved = (profile: SavedThemeProfile) => {
    onChangeUiTheme(profile.uiTheme);
    onChangeBoardTheme(profile.boardTheme);
    onChangePieceSet(profile.pieceSet);
    onChangeCustomTheme({ ...DEFAULT_CUSTOM_THEME, ...profile.customTheme });
    flashStatus(isNl ? `Toegepast: ${profile.name}` : `Applied: ${profile.name}`);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedThemes.filter((t) => t.id !== id);
    setSavedThemes(next);
    saveSavedThemes(next);
  };

  const handleExportCurrent = () => {
    const json = exportThemeProfileJson({
      name: presetName.trim() || `Shamata ${activeBoardMeta.name}`,
      uiTheme,
      boardTheme,
      pieceSet,
      customTheme,
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shamata-theme-${boardTheme}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashStatus(isNl ? 'Thema geëxporteerd (.json)' : 'Theme exported (.json)');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const imported = parseImportedThemeProfile(text);
      if (!imported) {
        flashStatus(isNl ? 'Ongeldig themabestand' : 'Invalid theme JSON file');
        return;
      }
      const next = [imported, ...savedThemes].slice(0, 24);
      setSavedThemes(next);
      saveSavedThemes(next);
      handleApplySaved(imported);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const tabs: Array<{ id: StudioTab; label: string }> = [
    { id: 'presets', label: isNl ? 'Collecties' : 'Presets' },
    { id: 'board', label: isNl ? 'Bord' : 'Board' },
    { id: 'pieces', label: isNl ? 'Stukken' : 'Pieces' },
    { id: 'app', label: isNl ? 'App-thema' : 'App Theme' },
  ];

  return (
    <div className="pointer-events-none fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] p-3 pt-12">
      <div
        role="dialog"
        aria-label={isNl ? 'Thema & Kleuren Studio' : 'Theme & Style Studio'}
        className="pointer-events-auto flex h-full w-full flex-col overflow-hidden rounded-[6px] border border-[var(--sh-border-strong)] bg-[var(--sh-bg-panel)] text-[var(--sh-text-primary)] shadow-[0_18px_50px_rgba(0,0,0,0.68)]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--sh-primary-border)] bg-sh-elevated">
              <Palette className="h-4 w-4 text-sh-accent-text" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-wide text-[var(--sh-text-primary)]">
                {isNl ? 'Thema & Stijl Studio' : 'Theme & Style Studio'}
              </h2>
              <p className="text-[10.5px] text-[var(--sh-text-muted)]">
                {isNl
                  ? 'Live aanpassen — bord, stukken & app-kleuren'
                  : 'Live customization — board, pieces & app colors'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={isNl ? 'Sluiten' : 'Close'}
            className="rounded p-1.5 text-[var(--sh-text-muted)] hover:bg-[var(--sh-bg-elevated)] hover:text-[var(--sh-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sticky Live Preview Card (always visible while editing!) */}
        <div className="shrink-0 border-b border-[var(--sh-border-subtle)] bg-[var(--sh-bg-subtle)] px-4 py-3">
          <div className="flex items-center gap-3.5">
            {/* Mini 4x4 preview board */}
            <div className="relative shrink-0">
              <div
                className="grid grid-cols-4 grid-rows-4 overflow-hidden"
                style={{
                  width: 132,
                  height: 132,
                  ...getBoardFrameStyle(activeBoardMeta.border, frameStyle),
                }}
              >
                {PREVIEW_ROWS.map((row, rIdx) =>
                  row.map((cell, cIdx) => {
                    const isLight = (rIdx + cIdx) % 2 === 0;
                    const isLastMove = (rIdx === 1 && cIdx === 1) || (rIdx === 2 && cIdx === 1);
                    const isLegal = rIdx === 1 && cIdx === 3;
                    const isCheck = rIdx === 3 && cIdx === 2;
                    return (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        className="relative flex items-center justify-center"
                        style={getSquareSurfaceStyle(
                          activeBoardMeta,
                          isLight,
                          texture,
                          textureIntensity,
                          rIdx * 8 + cIdx
                        )}
                      >
                        {isLastMove && (
                          <div
                            className="absolute inset-0"
                            style={{
                              backgroundColor: isLight
                                ? activeBoardMeta.lastMoveLight
                                : activeBoardMeta.lastMoveDark,
                            }}
                          />
                        )}
                        {isCheck && (
                          <div
                            className="absolute inset-0"
                            style={{
                              background: `radial-gradient(circle, ${customTheme.checkColor ?? '#D2443C'}cc 12%, transparent 74%)`,
                            }}
                          />
                        )}
                        {coordsPlacement === 'inside' && cIdx === 0 && (
                          <span
                            className="pointer-events-none absolute top-0.5 left-0.5 font-mono text-[7px] font-bold opacity-80"
                            style={{
                              color: isLight
                                ? activeBoardMeta.coordOnLight
                                : activeBoardMeta.coordOnDark,
                            }}
                          >
                            {4 - rIdx}
                          </span>
                        )}
                        {coordsPlacement === 'inside' && rIdx === 3 && (
                          <span
                            className="pointer-events-none absolute right-0.5 bottom-0 font-mono text-[7px] font-bold opacity-80"
                            style={{
                              color: isLight
                                ? activeBoardMeta.coordOnLight
                                : activeBoardMeta.coordOnDark,
                            }}
                          >
                            {PREVIEW_FILES[cIdx]}
                          </span>
                        )}
                        {cell.piece && (
                          <div
                            className="relative z-10 flex items-center justify-center"
                            style={{ width: `${pieceScale}%`, height: `${pieceScale}%` }}
                          >
                            <ChessPieceSvg
                              color={cell.piece.c}
                              role={cell.piece.r}
                              set={pieceSet}
                              shadowStyle={pieceShadow}
                              className="h-full w-full"
                            />
                          </div>
                        )}
                        {isLegal && (
                          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                            {legalMoveStyle === 'ring' ? (
                              <div className="h-[68%] w-[68%] rounded-full border-2 border-black/50" />
                            ) : legalMoveStyle === 'subtle' ? (
                              <div className="h-[22%] w-[22%] rounded-full bg-black/25" />
                            ) : (
                              <div className="h-[28%] w-[28%] rounded-full bg-black/40" />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              {coordsPlacement === 'outside' && (
                <div className="mt-0.5 flex justify-around px-1 font-mono text-[8px] text-sh-muted">
                  {PREVIEW_FILES.map((f) => (
                    <span key={f}>{f}</span>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Live Summary & Actions */}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="space-y-0.5 text-[11px]">
                <div className="truncate font-semibold text-sh-primary">
                  {isNl ? activeBoardMeta.nameNl : activeBoardMeta.name}
                </div>
                <div className="truncate text-sh-muted">
                  {activePieceSetLabel}
                </div>
                <div className="truncate text-sh-muted">
                  {isNl
                    ? UI_THEMES.find((u) => u.id === uiTheme)?.nameNl
                    : UI_THEMES.find((u) => u.id === uiTheme)?.name}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={handleHarmonizeAccent}
                  className="flex items-center gap-1 rounded border border-[var(--sh-primary-border)] bg-sh-elevated px-2 py-1 text-[10.5px] font-medium text-sh-accent-text transition hover:border-sh-accent"
                  title={
                    isNl
                      ? 'Stem de accentkleur van de app af op je bord'
                      : 'Match app accent color to your board'
                  }
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{isNl ? 'Sync Accent' : 'Sync Accent'}</span>
                </button>
                <button
                  data-testid="theme-reset-default"
                  onClick={() => {
                    onChangeUiTheme('dark');
                    onChangeBoardTheme('walnut');
                    onChangePieceSet('atelier');
                    onChangeCustomTheme({ ...DEFAULT_CUSTOM_THEME, useCustomAccent: false });
                    flashStatus(isNl ? 'Standaardthema hersteld' : 'Restored default theme');
                  }}
                  className="flex items-center gap-1 rounded border border-sh-border-strong bg-sh-elevated px-2 py-1 text-[10.5px] text-sh-secondary transition hover:border-sh-accent-text"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>

              {statusMsg && (
                <div className="flex items-center gap-1 text-[10.5px] text-[var(--sh-status-success)]">
                  <Check className="h-3 w-3 shrink-0" />
                  <span className="truncate">{statusMsg}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="grid shrink-0 grid-cols-4 border-b border-sh-border-subtle bg-sh-subtle px-2 pt-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 px-1 py-2 text-[11px] font-semibold transition ${
                activeTab === tab.id
                  ? 'border-sh-accent text-sh-primary'
                  : 'border-transparent text-sh-muted hover:text-sh-secondary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {activeTab === 'presets' && (
            <>
              <div>
                <div className="mb-2 text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                  {isNl ? 'Topcollecties (1 klik)' : 'Flagship Studio Looks (1 click)'}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {STUDIO_BUNDLES.slice(0, 3).map((bundle) => {
                    const isActive =
                      uiTheme === bundle.uiTheme &&
                      boardTheme === bundle.boardTheme &&
                      pieceSet === bundle.pieceSet;
                    return (
                      <button
                        key={bundle.id}
                        data-testid={`studio-bundle-${bundle.id}`}
                        onClick={() => {
                          onChangeUiTheme(bundle.uiTheme);
                          onChangeBoardTheme(bundle.boardTheme);
                          onChangePieceSet(bundle.pieceSet);
                          onChangeCustomTheme({
                            ...DEFAULT_CUSTOM_THEME,
                            ...customTheme,
                            ...bundle.customTheme,
                          });
                        }}
                        className={`flex items-center justify-between gap-2 rounded-[var(--sh-radius-card,4px)] border p-2.5 text-left transition ${
                          isActive
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)]'
                            : 'border-sh-border-subtle bg-sh-subtle hover:border-sh-border-strong'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[12px] font-semibold text-sh-primary">
                            {isNl ? bundle.nameNl : bundle.name}
                          </div>
                          <div className="truncate text-[10px] text-sh-muted">
                            {isNl ? bundle.subtitleNl : bundle.subtitle}
                          </div>
                        </div>
                        <span className="flex shrink-0 items-center -space-x-1">
                          {bundle.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="h-3.5 w-3.5 rounded-full border border-black/40"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 mb-2 text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                  {isNl ? 'Meer thema\'s' : 'More Themes'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {STUDIO_BUNDLES.slice(3).map((bundle) => {
                    const isActive =
                      uiTheme === bundle.uiTheme &&
                      boardTheme === bundle.boardTheme &&
                      pieceSet === bundle.pieceSet;
                    return (
                      <button
                        key={bundle.id}
                        data-testid={`studio-bundle-${bundle.id}`}
                        onClick={() => {
                          onChangeUiTheme(bundle.uiTheme);
                          onChangeBoardTheme(bundle.boardTheme);
                          onChangePieceSet(bundle.pieceSet);
                          onChangeCustomTheme({
                            ...DEFAULT_CUSTOM_THEME,
                            ...customTheme,
                            ...bundle.customTheme,
                          });
                        }}
                        className={`flex flex-col gap-1.5 rounded-[var(--sh-radius-card,4px)] border p-2.5 text-left transition ${
                          isActive
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)]'
                            : 'border-sh-border-subtle bg-sh-subtle hover:border-sh-border-strong'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-[11.5px] font-semibold text-sh-primary">
                            {isNl ? bundle.nameNl : bundle.name}
                          </span>
                          <span className="flex shrink-0 items-center -space-x-1">
                            {bundle.swatches.map((hex, i) => (
                              <span
                                key={i}
                                className="h-3 w-3 rounded-full border border-black/40"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                        </div>
                        <span className="truncate text-[10px] text-sh-muted">
                          {isNl ? bundle.subtitleNl : bundle.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Save / Export / Import Custom Profiles */}
              <div className="rounded-xl border border-sh-border-subtle bg-sh-subtle p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                    {isNl ? 'Mijn Opgeslagen Thema’s' : 'My Saved Themes'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleExportCurrent}
                      className="flex items-center gap-1 rounded border border-sh-border-strong bg-sh-elevated px-2 py-0.5 text-[10px] text-sh-secondary hover:border-sh-accent"
                      title={isNl ? 'Exporteer huidig thema als JSON' : 'Export current theme JSON'}
                    >
                      <Download className="h-3 w-3" />
                      <span>Export</span>
                    </button>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1 rounded border border-sh-border-strong bg-sh-elevated px-2 py-0.5 text-[10px] text-sh-secondary hover:border-sh-accent"
                      title={isNl ? 'Importeer thema uit JSON' : 'Import theme JSON'}
                    >
                      <Upload className="h-3 w-3" />
                      <span>Import</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={handleImportFile}
                    />
                  </div>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveTheme();
                    }}
                    placeholder={
                      isNl ? 'Naam voor huidig thema...' : 'Name for current theme...'
                    }
                    className="min-w-0 flex-1 rounded border border-sh-border-strong bg-sh-app px-2.5 py-1.5 text-xs text-sh-primary placeholder:text-sh-muted outline-none focus:border-sh-accent"
                  />
                  <button
                    onClick={handleSaveTheme}
                    className="flex shrink-0 items-center gap-1 rounded border border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] px-2.5 py-1.5 text-xs font-semibold text-sh-primary hover:bg-[var(--sh-primary-bg-hover)]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{isNl ? 'Bewaar' : 'Save'}</span>
                  </button>
                </div>

                {savedThemes.length === 0 ? (
                  <p className="text-[11px] text-sh-muted">
                    {isNl
                      ? 'Nog geen eigen thema’s opgeslagen. Stel je ideale combinatie samen en bewaar hem hier.'
                      : 'No custom themes saved yet. Dial in your ideal look and save it here.'}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {savedThemes.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-sh-border-subtle bg-[var(--sh-bg-panel)] px-2.5 py-1.5"
                      >
                        <button
                          onClick={() => handleApplySaved(st)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <span className="flex shrink-0 items-center -space-x-1">
                            <span
                              className="h-3 w-3 rounded-full border border-black/40"
                              style={{ backgroundColor: st.customTheme.lightSquare }}
                            />
                            <span
                              className="h-3 w-3 rounded-full border border-black/40"
                              style={{ backgroundColor: st.customTheme.darkSquare }}
                            />
                            <span
                              className="h-3 w-3 rounded-full border border-black/40"
                              style={{ backgroundColor: st.customTheme.accentColor }}
                            />
                          </span>
                          <span className="truncate text-xs font-medium text-sh-primary hover:text-sh-accent-text">
                            {st.name}
                          </span>
                        </button>
                        <button
                          onClick={() => handleDeleteSaved(st.id)}
                          aria-label={isNl ? 'Verwijderen' : 'Delete'}
                          className="rounded p-1 text-sh-muted hover:bg-sh-danger-bg hover:text-sh-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'board' && (
            <>
              <div>
                <div className="mb-2 text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                  {isNl ? 'Bordthema’s (10)' : 'Board Themes (10)'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(BOARD_THEMES).map((bt) => (
                    <button
                      key={bt.id}
                      onClick={() => handleSelectBoardTheme(bt.id)}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                        boardTheme === bt.id
                          ? 'border-sh-accent bg-[var(--sh-bg-elevated)] font-semibold text-sh-primary'
                          : 'border-sh-border-subtle bg-sh-subtle text-sh-secondary hover:border-sh-border-strong'
                      }`}
                    >
                      <span className="grid h-5 w-5 shrink-0 grid-cols-2 overflow-hidden rounded-[3px] border border-black/40">
                        <span style={{ backgroundColor: bt.light }} />
                        <span style={{ backgroundColor: bt.dark }} />
                        <span style={{ backgroundColor: bt.dark }} />
                        <span style={{ backgroundColor: bt.light }} />
                      </span>
                      <span className="truncate">{isNl ? bt.nameNl : bt.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Texture & Intensity */}
              <div className="rounded-xl border border-sh-border-subtle bg-sh-subtle p-3.5 space-y-3">
                <div className="text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                  {isNl ? 'Veldtextuur & Intensiteit' : 'Square Texture & Intensity'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {BOARD_TEXTURES.map((tex) => (
                    <button
                      key={tex.id}
                      onClick={() => updateField('texture', tex.id)}
                      className={`rounded border px-2 py-1.5 text-[11px] font-medium transition ${
                        texture === tex.id
                          ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                          : 'border-sh-border-subtle bg-sh-subtle text-sh-secondary hover:border-sh-border-strong'
                      }`}
                    >
                      {isNl ? tex.nameNl : tex.name}
                    </button>
                  ))}
                </div>
                {texture !== 'none' && (
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] text-sh-secondary">
                      <span>{isNl ? 'Textuurintensiteit' : 'Texture Intensity'}</span>
                      <span className="font-mono text-sh-accent-text">{textureIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={textureIntensity}
                      onChange={(e) => updateField('textureIntensity', Number(e.target.value))}
                      className="w-full"
                    />
                  </label>
                )}
              </div>

              {/* Frame, Coordinates & Legal Indicators */}
              <div className="rounded-xl border border-sh-border-subtle bg-sh-subtle p-3.5 space-y-3">
                <div>
                  <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                    {isNl ? 'Bordrand Stijl' : 'Board Frame Style'}
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {BOARD_FRAMES.map((fr) => (
                      <button
                        key={fr.id}
                        onClick={() => updateField('frameStyle', fr.id)}
                        className={`rounded border px-1 py-1.5 text-[10px] font-medium transition ${
                          frameStyle === fr.id
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                            : 'border-sh-border-subtle bg-sh-subtle text-sh-secondary hover:border-sh-border-strong'
                        }`}
                      >
                        {isNl ? fr.nameNl : fr.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                      {isNl ? 'Coördinaten' : 'Coordinates'}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'inside', label: isNl ? 'In' : 'In' },
                          { id: 'outside', label: isNl ? 'Uit' : 'Out' },
                          { id: 'hidden', label: isNl ? 'Geen' : 'Off' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => updateField('coordsPlacement', opt.id)}
                          className={`rounded border py-1 text-[10.5px] font-medium transition ${
                            coordsPlacement === opt.id
                              ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                              : 'border-sh-border-subtle bg-sh-subtle text-sh-secondary'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                      {isNl ? 'Zetstippen' : 'Move Dots'}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'dots', label: isNl ? 'Stip' : 'Dot' },
                          { id: 'ring', label: isNl ? 'Ring' : 'Ring' },
                          { id: 'subtle', label: isNl ? 'Zacht' : 'Soft' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => updateField('legalMoveStyle', opt.id)}
                          className={`rounded border py-1 text-[10.5px] font-medium transition ${
                            legalMoveStyle === opt.id
                              ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                              : 'border-sh-border-subtle bg-sh-subtle text-sh-secondary'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Custom Board Color Pickers & Background Image */}
              <div className="rounded-[5px] border border-sh-border-subtle bg-sh-subtle p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                    {isNl ? 'Eigen Bordafbeelding (PNG/JPG/WebP)' : 'Custom Board Image (PNG/JPG/WebP)'}
                  </span>
                  {getCustomBoardImage() && (
                    <button
                      onClick={() => {
                        setCustomBoardImage(null);
                        flashStatus(isNl ? 'Bordafbeelding gewist' : 'Board image cleared');
                      }}
                      className="rounded border border-sh-border-strong bg-sh-elevated px-2 py-0.5 text-[10px] text-sh-secondary hover:border-[var(--sh-status-danger-border)] hover:text-[var(--sh-status-danger)]"
                    >
                      {isNl ? 'Wissen' : 'Clear'}
                    </button>
                  )}
                </div>
                <button
                  onClick={async () => {
                    if (!window.shamata?.importBoardImage) {
                      flashStatus(
                        isNl ? 'Alleen beschikbaar in desktop-app' : 'Desktop app required for image import'
                      );
                      return;
                    }
                    const res = await window.shamata.importBoardImage();
                    if (res.canceled) return;
                    if (res.error || !res.dataUrl) {
                      flashStatus(res.error ?? (isNl ? 'Import mislukt' : 'Import failed'));
                      return;
                    }
                    setCustomBoardImage(res.dataUrl);
                    flashStatus(isNl ? `Bord geladen: ${res.name}` : `Board loaded: ${res.name}`);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-sh-border-strong bg-sh-panel py-1.5 text-[11px] font-medium text-sh-primary transition hover:border-sh-accent"
                >
                  <Upload className="h-3.5 w-3.5 text-sh-accent-text" />
                  <span>{isNl ? 'Kies bordafbeelding...' : 'Choose board image...'}</span>
                </button>
              </div>

              <div className="rounded-[5px] border border-sh-border-subtle bg-sh-subtle p-3.5">
                <div className="mb-2 text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                  {isNl ? 'Eigen Bordkleuren' : 'Custom Board Colors'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'lightSquare', label: isNl ? 'Licht veld' : 'Light Square', custom: true },
                      { key: 'darkSquare', label: isNl ? 'Donker veld' : 'Dark Square', custom: true },
                      { key: 'highlightColor', label: isNl ? 'Laatste zet' : 'Last Move', custom: true },
                      { key: 'borderColor', label: isNl ? 'Bordrand' : 'Board Border', custom: true },
                      { key: 'selectedColor', label: isNl ? 'Selectie' : 'Selected', custom: false },
                      { key: 'checkColor', label: isNl ? 'Schaakgloed' : 'Check Glow', custom: false },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded border border-sh-border-subtle bg-[var(--sh-bg-panel)] px-2.5 py-1.5"
                    >
                      <span className="truncate text-[11px] text-sh-secondary">{item.label}</span>
                      <input
                        type="color"
                        value={customTheme[item.key] ?? DEFAULT_CUSTOM_THEME[item.key] ?? '#C99A5B'}
                        onChange={(e) => {
                          if (item.custom) onChangeBoardTheme('custom');
                          updateField(item.key, e.target.value);
                        }}
                        className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'pieces' && (
            <>
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                    {isNl
                      ? `Klassieke stukkensets (${PIECE_SETS.length} stijlen)`
                      : `Classical Piece Sets (${PIECE_SETS.length} styles)`}
                  </div>
                  <button
                    type="button"
                    data-testid="theme-studio-browse-piece-hub-btn"
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('shamata:open-download-hub-pieces'));
                      onClose();
                    }}
                    className="btn-ghost rounded-[var(--sh-radius-btn,3px)] px-2 py-0.5 text-[10.5px] font-medium text-sh-accent-text hover:bg-[var(--sh-bg-elevated)]"
                  >
                    {isNl ? 'Meer sets (40+)…' : 'Browse 40+ sets…'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PIECE_SETS.map((ps) => (
                    <button
                      key={ps.id}
                      onClick={() => onChangePieceSet(ps.id)}
                      className={`flex items-center gap-2 rounded-[var(--sh-radius-card,4px)] border px-2 py-2 text-left transition ${
                        pieceSet === ps.id
                          ? 'border-sh-accent bg-[var(--sh-bg-elevated)]'
                          : 'border-sh-border-subtle bg-sh-subtle hover:border-sh-border-strong'
                      }`}
                    >
                      <div className="flex shrink-0 overflow-hidden rounded-[2px] border border-[var(--sh-border-subtle)]">
                        <div
                          className="flex h-7 w-7 items-center justify-center"
                          style={{ backgroundColor: activeBoardMeta.light }}
                        >
                          <ChessPieceSvg color="w" role="king" set={ps.id} className="h-6 w-6" />
                        </div>
                        <div
                          className="flex h-7 w-7 items-center justify-center"
                          style={{ backgroundColor: activeBoardMeta.dark }}
                        >
                          <ChessPieceSvg color="b" role="knight" set={ps.id} className="h-6 w-6" />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-medium text-sh-primary">
                          {isNl ? ps.nameNl : ps.name}
                        </div>
                        <div className="truncate text-[9.5px] text-sh-muted">
                          {isNl ? ps.subtitleNl : ps.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Downloaded Piece Sets (Download Hub) */}
              <div
                data-testid="theme-studio-installed-hub-pieces"
                className="rounded-[var(--sh-radius-card,4px)] border border-sh-border-subtle bg-sh-subtle p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                    {isNl
                      ? `Gedownloade stukkensets (${installedHubSets.length})`
                      : `Downloaded Piece Sets (${installedHubSets.length})`}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('shamata:open-download-hub-pieces'));
                      onClose();
                    }}
                    className="btn-ghost rounded-[var(--sh-radius-btn,3px)] px-2 py-0.5 text-[10px] font-medium text-sh-accent-text hover:bg-[var(--sh-bg-elevated)]"
                  >
                    {isNl ? 'Open Hub…' : 'Open Hub…'}
                  </button>
                </div>
                {installedHubSets.length === 0 ? (
                  <p className="text-[10.5px] text-sh-muted">
                    {isNl
                      ? 'Sets die je via Download Hub installeert (bijv. Merida, cburnett, Maestro) verschijnen hier automatisch.'
                      : 'Sets installed from Download Hub (e.g. Merida, cburnett, Maestro) appear here automatically.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {installedHubSets.map((hs) => {
                      const hubKey = `hub:${hs.id}` as PieceSetId;
                      const selected = pieceSet === hubKey;
                      return (
                        <button
                          key={hs.id}
                          type="button"
                          data-testid={`theme-studio-hub-piece-${hs.id}`}
                          onClick={() => {
                            requestHubPieceImages(hs.id);
                            onChangePieceSet(hubKey);
                          }}
                          className={`flex items-center gap-2 rounded-[var(--sh-radius-card,4px)] border px-2 py-2 text-left transition ${
                            selected
                              ? 'border-sh-accent bg-[var(--sh-bg-elevated)]'
                              : 'border-sh-border-subtle bg-[var(--sh-bg-panel)] hover:border-sh-border-strong'
                          }`}
                        >
                          <div className="flex shrink-0 overflow-hidden rounded-[2px] border border-[var(--sh-border-subtle)]">
                            <div
                              className="flex h-7 w-7 items-center justify-center p-0.5"
                              style={{ backgroundColor: activeBoardMeta.light }}
                            >
                              {hs.previews?.wK && (
                                <img
                                  src={hs.previews.wK}
                                  alt=""
                                  draggable={false}
                                  className="h-full w-full object-contain"
                                />
                              )}
                            </div>
                            <div
                              className="flex h-7 w-7 items-center justify-center p-0.5"
                              style={{ backgroundColor: activeBoardMeta.dark }}
                            >
                              {hs.previews?.bN && (
                                <img
                                  src={hs.previews.bN}
                                  alt=""
                                  draggable={false}
                                  className="h-full w-full object-contain"
                                />
                              )}
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-medium text-sh-primary">
                              {hs.name}
                            </div>
                            <div className="truncate text-[9.5px] text-sh-muted">
                              {getShortLicenseBadge(hs.license)}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Scale & Shadow */}
              <div className="rounded-[var(--sh-radius-card,4px)] border border-sh-border-subtle bg-sh-subtle p-3.5 space-y-3">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-sh-secondary">
                    <span>{isNl ? 'Stukgrootte' : 'Piece Scale'}</span>
                    <span className="font-mono text-sh-accent-text">{pieceScale}%</span>
                  </div>
                  <input
                    type="range"
                    min={74}
                    max={98}
                    step={1}
                    value={pieceScale}
                    onChange={(e) => updateField('pieceScale', Number(e.target.value))}
                    className="w-full"
                  />
                </label>

                <div>
                  <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                    {isNl ? 'Slagschaduw' : 'Drop Shadow'}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'none', label: isNl ? 'Geen' : 'None' },
                        { id: 'soft', label: isNl ? 'Zacht' : 'Soft' },
                        { id: 'deep', label: isNl ? 'Diep (3D)' : 'Deep (3D)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => updateField('pieceShadow', opt.id)}
                        className={`rounded border py-1.5 text-[11px] font-medium transition ${
                          pieceShadow === opt.id
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-sh-accent-text'
                            : 'border-sh-border-subtle bg-sh-subtle text-sh-secondary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Export Piece Set Selector (PDF, Coach Worksheet & Museum Card) */}
              <div className="rounded-[var(--sh-radius-card,4px)] border border-sh-border-subtle bg-sh-subtle p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                    {isNl ? 'Export-stukkenset (Print & PDF)' : 'Export Piece Set (Print & PDF)'}
                  </div>
                  <button
                    type="button"
                    data-testid="export-piece-add-folder-btn"
                    onClick={async () => {
                      if (!window.shamata?.importPieceSetFolder) {
                        flashStatus(
                          isNl ? 'Alleen beschikbaar in desktop-app' : 'Desktop app required for folder import'
                        );
                        return;
                      }
                      const res = await window.shamata.importPieceSetFolder();
                      if (res.canceled) return;
                      if (res.error || !res.images) {
                        flashStatus(res.error ?? (isNl ? 'Import mislukt' : 'Import failed'));
                        return;
                      }
                      const saved = addCustomExportPieceSet(res.name ?? 'Custom Export', res.images);
                      if (!saved) {
                        flashStatus(isNl ? 'Geen geldige stukken gevonden' : 'No valid piece images found');
                        return;
                      }
                      setCustomExportSets(loadCustomExportPieceSets());
                      setExportPieceStyleState(saved.id);
                      flashStatus(
                        isNl
                          ? `Exportstukken toegevoegd: ${saved.name}`
                          : `Added export pieces: ${saved.name}`
                      );
                    }}
                    className="btn-ghost rounded-[var(--sh-radius-btn,3px)] border border-sh-border-strong bg-[var(--sh-bg-panel)] px-2 py-0.5 text-[10px] font-medium text-sh-accent-text hover:border-sh-accent"
                  >
                    {isNl ? '+ Map…' : '+ Add Folder…'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {EXPORT_PIECE_STYLES.map((opt) => {
                    const selected = exportPieceStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`export-piece-style-${opt.id}`}
                        onClick={() => {
                          setExportPieceStyle(opt.id);
                          setExportPieceStyleState(opt.id);
                          flashStatus(
                            isNl
                              ? `Exportstukken: ${opt.nameNl}`
                              : `Export pieces: ${opt.name}`
                          );
                        }}
                        className={`flex items-center gap-2 rounded-[var(--sh-radius-btn,3px)] border p-2 text-left transition ${
                          selected
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-sh-primary'
                            : 'border-sh-border-subtle bg-[var(--sh-bg-panel)] text-sh-secondary hover:border-sh-border-strong'
                        }`}
                      >
                        <div
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border p-0.5"
                          style={{ backgroundColor: '#FAF6F0', borderColor: '#C9BFB0' }}
                        >
                          <ChessPieceSvg color="b" role="knight" set={opt.id} className="h-full w-full" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-semibold">
                            {isNl ? opt.nameNl : opt.name}
                          </div>
                          <div className="truncate text-[9.5px] text-sh-muted">
                            {isNl ? opt.subtitleNl : opt.subtitleEn}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {customExportSets.map((cs) => {
                    const selected = exportPieceStyle === cs.id;
                    const previewUri = cs.images.bN || cs.images.wK;
                    return (
                      <div
                        key={cs.id}
                        className={`flex items-center gap-1 rounded-[var(--sh-radius-btn,3px)] border p-1.5 transition ${
                          selected
                            ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-sh-primary'
                            : 'border-sh-border-subtle bg-[var(--sh-bg-panel)] text-sh-secondary hover:border-sh-border-strong'
                        }`}
                      >
                        <button
                          type="button"
                          data-testid={`export-piece-style-${cs.id}`}
                          onClick={() => {
                            setExportPieceStyle(cs.id);
                            setExportPieceStyleState(cs.id);
                            flashStatus(
                              isNl
                                ? `Exportstukken: ${cs.name}`
                                : `Export pieces: ${cs.name}`
                            );
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <div
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border p-0.5"
                            style={{ backgroundColor: '#FAF6F0', borderColor: '#C9BFB0' }}
                          >
                            {previewUri && (
                              <img
                                src={previewUri}
                                alt=""
                                draggable={false}
                                className="h-full w-full object-contain"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-semibold">{cs.name}</div>
                            <div className="truncate text-[9.5px] text-sh-muted">
                              {isNl ? 'Eigen export' : 'Custom export'}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={isNl ? `Verwijder ${cs.name}` : `Remove ${cs.name}`}
                          onClick={() => {
                            removeCustomExportPieceSet(cs.id);
                            setCustomExportSets(loadCustomExportPieceSets());
                            setExportPieceStyleState(getExportPieceStyle());
                          }}
                          className="shrink-0 rounded p-1 text-sh-muted hover:bg-sh-danger-bg hover:text-sh-danger"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                {(() => {
                  const promotable = installedHubSets.filter(
                    (hs) => !customExportSets.some((cs) => cs.id === `custom:hub-${hs.id}`)
                  );
                  if (promotable.length === 0) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-sh-border-subtle pt-2">
                      <span className="text-[10px] text-sh-muted">
                        {isNl ? 'Toevoegen uit Download Hub:' : 'Add from Download Hub:'}
                      </span>
                      {promotable.map((hs) => (
                        <button
                          key={hs.id}
                          type="button"
                          data-testid={`export-piece-promote-hub-${hs.id}`}
                          onClick={async () => {
                            if (!window.shamata?.hubLoadPieceSet) return;
                            const res = await window.shamata.hubLoadPieceSet(hs.id);
                            if (!res?.ok || !res.images) {
                              flashStatus(res?.error ?? (isNl ? 'Laden mislukt' : 'Load failed'));
                              return;
                            }
                            const saved = addCustomExportPieceSet(hs.name, res.images, `hub-${hs.id}`);
                            if (!saved) return;
                            setCustomExportSets(loadCustomExportPieceSets());
                            setExportPieceStyleState(saved.id);
                            flashStatus(
                              isNl
                                ? `Exportstukken toegevoegd: ${saved.name}`
                                : `Added export pieces: ${saved.name}`
                            );
                          }}
                          className="rounded-[var(--sh-radius-btn,3px)] border border-sh-border-subtle bg-[var(--sh-bg-panel)] px-2 py-0.5 text-[10px] font-medium text-sh-secondary transition hover:border-sh-accent hover:text-sh-primary"
                        >
                          + {hs.name}
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* Custom Piece Color Pickers & Local Import */}
              <div className="rounded-[5px] border border-sh-border-subtle bg-sh-subtle p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                    {isNl ? 'Eigen Stukkenset Laden (SVG/PNG)' : 'Import Local Piece Set (SVG/PNG)'}
                  </span>
                  {getCustomPieceImages() && (
                    <button
                      onClick={() => {
                        setCustomPieceImages(null, null);
                        flashStatus(isNl ? 'Eigen stukkenset gewist' : 'Custom piece set cleared');
                      }}
                      className="rounded border border-sh-border-strong bg-sh-elevated px-2 py-0.5 text-[10px] text-sh-secondary hover:border-[var(--sh-status-danger-border)] hover:text-[var(--sh-status-danger)]"
                    >
                      {isNl ? 'Wissen' : 'Clear'}
                    </button>
                  )}
                </div>
                <button
                  onClick={async () => {
                    if (!window.shamata?.importPieceSetFolder) {
                      flashStatus(
                        isNl ? 'Alleen beschikbaar in desktop-app' : 'Desktop app required for folder import'
                      );
                      return;
                    }
                    const res = await window.shamata.importPieceSetFolder();
                    if (res.canceled) return;
                    if (res.error || !res.images) {
                      flashStatus(res.error ?? (isNl ? 'Import mislukt' : 'Import failed'));
                      return;
                    }
                    setCustomPieceImages(res.name ?? 'Custom Folder', res.images);
                    onChangePieceSet('custom_tint');
                    flashStatus(
                      isNl
                        ? `${res.count ?? 0} stukken geladen (${res.name})`
                        : `Loaded ${res.count ?? 0} pieces (${res.name})`
                    );
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-sh-border-strong bg-sh-panel py-2 text-[11px] font-medium text-sh-primary transition hover:border-sh-accent"
                >
                  <Upload className="h-3.5 w-3.5 text-sh-accent-text" />
                  <span>
                    {isNl
                      ? 'Kies map (wK, wQ, wR, wB, wN, wP, bK...)'
                      : 'Choose folder (wK, wQ, wR, wB, wN, wP, bK...)'}
                  </span>
                </button>
                <p className="text-[10px] text-sh-muted">
                  {isNl
                    ? 'Tip: Werkt met SVG-, PNG- en WebP-stukkensets (bijv. Lichess / cburnett / merida).'
                    : 'Tip: Works with SVG, PNG & WebP piece folders (e.g. Lichess / cburnett / merida).'}
                </p>
              </div>

              <div className="rounded-[5px] border border-sh-border-subtle bg-sh-subtle p-3.5">
                <div className="mb-2 text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                  {isNl ? 'Eigen Stukkenkleuren' : 'Custom Piece Colors'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'whitePieceTop', label: isNl ? 'Wit (boven)' : 'White (Top)' },
                      { key: 'whitePieceBottom', label: isNl ? 'Wit (schaduw)' : 'White (Shade)' },
                      { key: 'whitePieceStroke', label: isNl ? 'Wit (omlijning)' : 'White (Outline)' },
                      { key: 'blackPieceTop', label: isNl ? 'Zwart (boven)' : 'Black (Top)' },
                      { key: 'blackPieceBottom', label: isNl ? 'Zwart (schaduw)' : 'Black (Shade)' },
                      { key: 'blackPieceStroke', label: isNl ? 'Zwart (omlijning)' : 'Black (Outline)' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded border border-sh-border-subtle bg-[var(--sh-bg-panel)] px-2.5 py-1.5"
                    >
                      <span className="truncate text-[11px] text-sh-secondary">{item.label}</span>
                      <input
                        type="color"
                        value={customTheme[item.key] ?? DEFAULT_CUSTOM_THEME[item.key] ?? '#231F1C'}
                        onChange={(e) => {
                          onChangePieceSet('custom_tint');
                          updateField(item.key, e.target.value);
                        }}
                        className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'app' && (
            <>
              <div className="space-y-3">
                <div className="text-[10.5px] font-semibold tracking-wider text-sh-muted uppercase">
                  {isNl ? 'Werkbank-omgeving (8 thema’s)' : 'App Environment (8 themes)'}
                </div>
                {([
                  {
                    label: isNl ? 'Donker (5)' : 'Dark (5)',
                    items: UI_THEMES.filter((u) => !u.isLight),
                  },
                  {
                    label: isNl ? 'Licht (3)' : 'Light (3)',
                    items: UI_THEMES.filter((u) => u.isLight),
                  },
                ] as const).map((group) => (
                  <div key={group.label} className="space-y-1.5">
                    <div className="text-[10px] font-medium tracking-wide text-sh-secondary">
                      {group.label}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map((tOpt) => (
                        <button
                          key={tOpt.id}
                          onClick={() => onChangeUiTheme(tOpt.id)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                            uiTheme === tOpt.id
                              ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-sh-primary'
                              : 'border-sh-border-subtle bg-sh-subtle text-sh-muted hover:text-sh-primary'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[11.5px] font-medium">
                              {isNl ? tOpt.nameNl : tOpt.name}
                            </div>
                          </div>
                          <span className="flex shrink-0 items-center -space-x-1">
                            {tOpt.swatches.map((hex, i) => (
                              <span
                                key={i}
                                className="h-3.5 w-3.5 rounded-full border border-black/35"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Universal Accent Color Control */}
              <div className="rounded-xl border border-sh-border-subtle bg-sh-subtle p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold tracking-wider text-sh-accent-text uppercase">
                    {isNl ? 'Universele Accentkleur' : 'Universal Accent Color'}
                  </span>
                  <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-sh-secondary">
                    <input
                      type="checkbox"
                      checked={Boolean(customTheme.useCustomAccent)}
                      onChange={(e) => updateField('useCustomAccent', e.target.checked)}
                    />
                    <span>{isNl ? 'Actief' : 'Active'}</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <label className="flex flex-1 cursor-pointer items-center justify-between rounded border border-sh-border-subtle bg-[var(--sh-bg-panel)] px-2.5 py-1.5">
                    <span className="text-[11px] text-sh-secondary">
                      {isNl ? 'Kies accentkleur' : 'Pick accent color'}
                    </span>
                    <input
                      type="color"
                      value={customTheme.accentColor}
                      onChange={(e) =>
                        onChangeCustomTheme({
                          ...customTheme,
                          accentColor: e.target.value,
                          useCustomAccent: true,
                        })
                      }
                      className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                  <button
                    onClick={handleHarmonizeAccent}
                    className="shrink-0 rounded border border-[var(--sh-primary-border)] bg-sh-elevated px-2.5 py-1.5 text-[11px] font-medium text-sh-accent-text hover:border-sh-accent"
                  >
                    {isNl ? 'Van bord' : 'From board'}
                  </button>
                </div>

                {Boolean(customTheme.useCustomAccent) && accentValidation.isLowContrast && (
                  <div
                    role="status"
                    data-testid="custom-accent-contrast-warning"
                    className="flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] leading-snug"
                    style={{
                      color: 'var(--sh-status-warning)',
                      backgroundColor: 'var(--sh-status-warning-bg)',
                      borderColor: 'var(--sh-status-warning-border)',
                    }}
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      {isNl
                        ? `Laag tekstcontrast (${accentValidation.contrastOnPanel.toFixed(1)}:1 op dit thema). Leesbare tekstkleur automatisch bijgesteld naar ${accentValidation.safeTextHex}.`
                        : `Low text contrast (${accentValidation.contrastOnPanel.toFixed(1)}:1 on this theme). Readable text automatically adjusted to ${accentValidation.safeTextHex}.`}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1.5">
                  {ACCENT_SWATCHES.map((sw) => (
                    <button
                      key={sw.color}
                      onClick={() =>
                        onChangeCustomTheme({
                          ...customTheme,
                          accentColor: sw.color,
                          useCustomAccent: true,
                        })
                      }
                      className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[10px] transition ${
                        customTheme.useCustomAccent &&
                        customTheme.accentColor.toUpperCase() === sw.color.toUpperCase()
                          ? 'border-sh-accent bg-[var(--sh-bg-elevated)] text-sh-primary'
                          : 'border-sh-border-subtle bg-[var(--sh-bg-panel)] text-sh-secondary hover:border-sh-border-strong'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: sw.color }}
                      />
                      <span className="truncate">{sw.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-sh-border-subtle bg-sh-subtle px-4 py-2.5">
          <button
            onClick={onClose}
            className="w-full rounded-[3px] border border-[var(--sh-primary-border)] bg-[var(--sh-primary-bg)] py-2 text-xs font-semibold text-sh-primary transition hover:bg-[var(--sh-primary-bg-hover)]"
          >
            {isNl ? 'Gereed' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};

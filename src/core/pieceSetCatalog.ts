export type PieceCatalogStyle = 'classical' | 'tournament' | 'book' | 'artistic';

export interface PieceCatalogEntry {
  id: string;
  name: string;
  author: string;
  license: string;
  style: PieceCatalogStyle;
  descriptionEn: string;
  descriptionNl: string;
}

/**
 * Curated metadata catalog of 41 verified open-source chess piece sets from lichess-org/lila.
 * Zero external URLs live in renderer code: previews and downloads run exclusively through
 * Electron main-process IPC (`electron/pieceSetHub.ts`) with SVG sanitization and offline storage.
 */
export const PIECE_SET_CATALOG: PieceCatalogEntry[] = [
  { id: 'merida', name: 'Merida', author: 'Armando Hernandez Marroquin', license: 'GPL-2.0+', style: 'classical', descriptionEn: 'Iconic balanced tournament classic with crisp black inner lines.', descriptionNl: 'Iconische klassieke toernooiset met heldere binnenlijnen.' },
  { id: 'cburnett', name: 'Burnett (Cburnett)', author: 'Colin M.L. Burnett', license: 'GPL-2.0+', style: 'classical', descriptionEn: 'Refined vector standard loved worldwide for maximum clarity.', descriptionNl: 'Verfijnde vectorstandaard, wereldwijd geliefd om leesbaarheid.' },
  { id: 'alpha', name: 'Alpha', author: 'Eric Bentzen', license: 'Free (non-commercial)', style: 'classical', descriptionEn: 'Traditional book-inspired Staunton proportions and bold crowns.', descriptionNl: 'Traditionele boek-geïnspireerde Staunton-proporties.' },
  { id: 'california', name: 'California', author: 'Jerry S.', license: 'CC-BY-NC-SA-4.0', style: 'classical', descriptionEn: 'Elegant slender tournament Staunton with refined shading.', descriptionNl: 'Elegante slanke toernooi-Staunton met zachte schaduwing.' },
  { id: 'maestro', name: 'Maestro', author: 'sadsnake1', license: 'CC-BY-NC-SA-4.0', style: 'classical', descriptionEn: 'Crisp high-detail classic tailored for rapid & classical play.', descriptionNl: 'Scherpe, detailrijke klassieker voor rapid & klassiek.' },
  { id: 'cardinal', name: 'Cardinal', author: 'sadsnake1', license: 'CC-BY-NC-SA-4.0', style: 'classical', descriptionEn: 'Warm sculpted curves with authoritative knight silhouette.', descriptionNl: 'Warme gebeeldhouwde rondingen en sprekend paardsilhouet.' },
  { id: 'staunty', name: 'Staunty', author: 'sadsnake1', license: 'CC-BY-NC-SA-4.0', style: 'classical', descriptionEn: 'Soft matte sculpted Staunton proportions.', descriptionNl: 'Zacht matte gebeeldhouwde Staunton-proporties.' },
  { id: 'chessnut', name: 'Chessnut', author: 'Alexis Luengas', license: 'Apache-2.0', style: 'classical', descriptionEn: 'Full-bodied tournament Staunton (already bundled in Shamata).', descriptionNl: 'Volle toernooi-Staunton (standaard meegebundeld in Shamata).' },
  { id: 'spatial', name: 'Spatial', author: 'Maurizio Monge', license: 'MIT', style: 'classical', descriptionEn: 'Timeless sculpted set with subtle shading (bundled in Shamata).', descriptionNl: 'Tijdloze klassieke set met lichte diepte (meegebundeld).' },
  { id: 'tatiana', name: 'Tatiana', author: 'sadsnake1', license: 'CC-BY-NC-SA-4.0', style: 'classical', descriptionEn: 'Graceful wooden-club silhouette with gentle ivory sheen.', descriptionNl: 'Sierlijk clubhout-silhouet met zachte ivoorglans.' },
  { id: 'dubrovny', name: 'Dubrovny', author: 'sadsnake1', license: 'CC-BY-NC-SA-4.0', style: 'classical', descriptionEn: 'Inspired by classic 1950s Dubrovnik wooden tournament pieces.', descriptionNl: 'Geïnspireerd op de klassieke Dubrovnik-houtset uit 1950.' },
  { id: 'gioco', name: 'Gioco', author: 'sadsnake1', license: 'CC-BY-NC-SA-4.0', style: 'classical', descriptionEn: 'Rounded warm wood-club aesthetic with thick outlines.', descriptionNl: 'Afgeronde warme clubstijl met stevige contouren.' },
  { id: 'chessboart', name: 'ChessboArt', author: 'Michał Fudalej / ChessboArt', license: 'CC-BY-NC-SA-4.0', style: 'classical', descriptionEn: 'Artisan sculpted wooden club Staunton silhouette.', descriptionNl: 'Ambachtelijke houten club-Staunton vormgeving.' },
  { id: 'shahi-ivory-brown', name: 'Shahi Ivory & Brown', author: 'Tamer Karatekin', license: 'Shahi v1.0 (no-deriv)', style: 'classical', descriptionEn: 'Warm ivory and walnut classical diagram heritage set.', descriptionNl: 'Warm ivoor en walnoot klassieke diagramstijl.' },
  { id: 'fresca', name: 'Fresca', author: 'sadsnake1', license: 'CC-BY-NC-SA-4.0', style: 'tournament', descriptionEn: 'Clean balanced lines with effortless board separation.', descriptionNl: 'Strakke lijnen met directe contrastscheiding.' },
  { id: 'caliente', name: 'Caliente', author: 'avi', license: 'CC-BY-NC-SA-4.0', style: 'tournament', descriptionEn: 'Bold warm-edged tournament pieces built for focus.', descriptionNl: 'Krachtige toernooistukken voor lange analyses.' },
  { id: 'governor', name: 'Governor', author: 'Lichess Contributors', license: 'CC-BY-NC-SA-4.0', style: 'tournament', descriptionEn: 'Broad stately bases with unmistakable piece silhouettes.', descriptionNl: 'Brede statige voeten met onmiskenbare silhouetten.' },
  { id: 'kosal', name: 'Kosal', author: 'phil', license: 'CC-BY-NC-SA-4.0', style: 'tournament', descriptionEn: 'Ultra-clean modern tournament clarity with gentle curves.', descriptionNl: 'Uiterst heldere moderne toernooistijl.' },
  { id: 'companion', name: 'Companion', author: 'David L. Brown', license: 'Freeware', style: 'tournament', descriptionEn: 'Compact friendly tournament set great on smaller boards.', descriptionNl: 'Compacte vriendelijke set, ideaal op kleinere borden.' },
  { id: 'mpchess', name: 'MP Chess', author: 'Maxime Chupin', license: 'GPL-3.0+', style: 'tournament', descriptionEn: 'Classic heavy-rimmed tournament geometry.', descriptionNl: 'Klassieke stevig omlijnde toernooigeometrie.' },
  { id: 'cooke', name: 'Cooke', author: 'fejfar', license: 'CC-BY-NC-SA-4.0', style: 'tournament', descriptionEn: 'Sharp traditional British-style Staunton proportions.', descriptionNl: 'Scherpe traditionele Britse Staunton-proporties.' },
  { id: 'firi', name: 'Firi', author: 'James Faure', license: 'CC-BY-4.0', style: 'tournament', descriptionEn: 'Clean modern tournament proportions with sharp silhouettes.', descriptionNl: 'Strakke moderne toernooivormen met helder contrast.' },
  { id: 'riohacha', name: 'Riohacha', author: 'Lichess Contributors', license: 'CC-BY-NC-SA-4.0', style: 'tournament', descriptionEn: 'Smooth sweeping contours designed for effortless scanning.', descriptionNl: 'Soepele vloeiende lijnen voor snel overzicht.' },
  { id: 'icpieces', name: 'IC Pieces', author: 'sadsnake1', license: 'CC-BY-NC-SA-4.0', style: 'book', descriptionEn: 'Classic crisp printed diagram style for deep study.', descriptionNl: 'Klassieke scherpe boekdiagramstijl voor studie.' },
  { id: 'leipzig', name: 'Leipzig', author: 'Armando Hernandez Marroquin', license: 'Freeware', style: 'book', descriptionEn: 'Traditional German chess-book aesthetic with rich hatching.', descriptionNl: 'Traditionele Duitse schaakboek-esthetiek.' },
  { id: 'reillycraig', name: 'Reillycraig', author: 'Reilly Craig', license: 'CC-BY-NC-SA-4.0', style: 'book', descriptionEn: 'Distinctive vintage chess-magazine silhouettes.', descriptionNl: 'Karakteristieke vintage schaakblad-silhouetten.' },
  { id: 'chess7', name: 'Chess 7', author: 'Style-7', license: 'Freeware', style: 'book', descriptionEn: 'Print-inspired crisp diagram shapes for clear reading.', descriptionNl: 'Drukwerk-geïnspireerde scherpe diagramvormen.' },
  { id: 'minimal-warmth', name: 'Minimal Warmth', author: 'blunder_reign', license: 'CC-BY-NC-SA-4.0', style: 'book', descriptionEn: 'Warm toned minimal diagram pieces with soft edges.', descriptionNl: 'Warm getinte rustige diagramstukken.' },
  { id: 'shapes', name: 'Shapes', author: 'flugsio', license: 'CC-BY-SA-4.0', style: 'book', descriptionEn: 'Geometric abstract study symbols for pattern focus.', descriptionNl: 'Geometrische abstracte symbolen voor patroonfocus.' },
  { id: 'letter', name: 'Letter', author: 'usolando', license: 'AGPL-3.0+', style: 'book', descriptionEn: 'Minimal letter-tokens (K/Q/R/B/N/P) for blindfold drills.', descriptionNl: 'Lettersymbolen (K/Q/R/B/N/P) voor blindoefeningen.' },
  { id: 'fantasy', name: 'Fantasy', author: 'Maurizio Monge', license: 'MIT', style: 'artistic', descriptionEn: 'Ornamental hand-crafted curves by Maurizio Monge.', descriptionNl: 'Sierlijke kunstzinnige vormen door Maurizio Monge.' },
  { id: 'celtic', name: 'Celtic', author: 'Maurizio Monge', license: 'MIT', style: 'artistic', descriptionEn: 'Stylized carved Celtic knots and expressive knight.', descriptionNl: 'Gestileerde Keltische gravures en karaktervol paard.' },
  { id: 'rhosgfx', name: 'RhosGFX', author: 'RhosGFX', license: 'CC0-1.0', style: 'artistic', descriptionEn: 'Crisp public-domain flat-vector studio pieces.', descriptionNl: 'Strakke publiek-domein vectorstukken.' },
  { id: 'kiwen-suwi', name: 'Kiwen-Suwi', author: 'neverRare', license: 'CC-BY-4.0', style: 'artistic', descriptionEn: 'Playful thick-outlined rounded pieces.', descriptionNl: 'Speelse rondingen met dikke contouren.' },
  { id: 'horsey', name: 'Horsey', author: 'cham, michael1241', license: 'CC-BY-NC-SA-4.0', style: 'artistic', descriptionEn: 'Charming illustrated hand-drawn aesthetic.', descriptionNl: 'Charmante handgetekende illustratiestijl.' },
  { id: 'anarcandy', name: 'Anarcandy', author: 'caderek', license: 'CC-BY-NC-SA-4.0', style: 'artistic', descriptionEn: 'Warm candy-gloss expressive silhouettes.', descriptionNl: 'Warme glanzende expressieve vormen.' },
  { id: 'papercut', name: 'Papercut', author: 'Nikolay Anzarov', license: 'CC-BY-4.0', style: 'artistic', descriptionEn: 'Layered paper-cut vector depth with gentle shadows.', descriptionNl: 'Gelaagde knipkunst-stijl met zachte schaduw.' },
  { id: 'totoy', name: 'Totoy', author: 'Kosal Sen', license: 'CC-BY-4.0', style: 'artistic', descriptionEn: 'Playful sculptural stylized chess pieces.', descriptionNl: 'Speelse gebeeldhouwde schaakstukken.' },
  { id: 'pirouetti', name: 'Pirouetti', author: 'pirouetti', license: 'AGPL-3.0+', style: 'artistic', descriptionEn: 'Dynamic tilted silhouette design.', descriptionNl: 'Dynamische gekantelde silhouetvormen.' },
  { id: 'pixel', name: 'Pixel', author: 'therealqtpi', license: 'AGPL-3.0+', style: 'artistic', descriptionEn: 'Crisp retro 8-bit pixel-art chess pieces.', descriptionNl: 'Scherpe retro 8-bit pixel-art schaakstukken.' },
  { id: 'xkcd', name: 'XKCD Sketch', author: 'Randall Munroe', license: 'CC-BY-NC-SA-2.5', style: 'artistic', descriptionEn: 'Light-hearted hand-sketched comic chess pieces.', descriptionNl: 'Luchtige handgeschetste schaakstukken.' },
];

export const VALID_CATALOG_IDS: ReadonlySet<string> = new Set(PIECE_SET_CATALOG.map((e) => e.id));

export function filterPieceCatalog(
  entries: PieceCatalogEntry[],
  query: string,
  styleFilter: 'all' | 'installed' | PieceCatalogStyle,
  installedIds: ReadonlySet<string>
): PieceCatalogEntry[] {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (styleFilter === 'installed' && !installedIds.has(entry.id)) return false;
    if (styleFilter !== 'all' && styleFilter !== 'installed' && entry.style !== styleFilter) {
      return false;
    }
    if (!q) return true;
    return (
      entry.name.toLowerCase().includes(q) ||
      entry.id.toLowerCase().includes(q) ||
      entry.author.toLowerCase().includes(q) ||
      entry.license.toLowerCase().includes(q) ||
      entry.style.toLowerCase().includes(q) ||
      entry.descriptionEn.toLowerCase().includes(q) ||
      entry.descriptionNl.toLowerCase().includes(q)
    );
  });
}

export function getShortLicenseBadge(license: string): string {
  if (/^GPL-2\.0\+/i.test(license)) return 'GPL-2.0+';
  if (/^GPL-3\.0\+/i.test(license)) return 'GPL-3.0+';
  if (/^AGPL-3\.0\+/i.test(license)) return 'AGPL-3.0';
  if (/^CC-BY-NC-SA/i.test(license)) return 'CC BY-NC-SA';
  if (/^CC-BY-NC/i.test(license)) return 'CC BY-NC';
  if (/^CC-BY-SA/i.test(license)) return 'CC BY-SA';
  if (/^CC-BY-4/i.test(license)) return 'CC BY 4.0';
  if (/^CC0/i.test(license)) return 'CC0';
  if (/^Apache/i.test(license)) return 'Apache-2.0';
  if (/^MIT/i.test(license)) return 'MIT';
  if (/^Free \(non-commercial\)/i.test(license)) return 'Free NC';
  if (/^Freeware/i.test(license)) return 'Freeware';
  if (/^Shahi/i.test(license)) return 'Shahi v1.0';
  return license;
}

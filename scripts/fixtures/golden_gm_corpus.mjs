/**
 * Golden GM-Regression Corpus (25 curated games & critical positions)
 * Used by Tier-2 deterministic live engine audit (`scripts/audit_studio_corpus.mjs --full`).
 * No fragile raw-prose snapshots — checks structural, tactical, grammar & coherence invariants.
 */

export const GOLDEN_GM_CORPUS = [
  { id: '01_kasparov_topalov_1999', tags: ['brilliant', 'pin_check', 'king_hunt'], pgn: '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0' },
  { id: '02_bharathakoti_jagirapu_2026', tags: ['phantom_pin_guard', 'lost_pos', 'strong_find_cap'], pgn: '1. Nf3 Nf6 2. c4 c6 3. g3 d5 4. Bg2 dxc4 5. O-O Nbd7 6. Na3 Nb6 7. Qc2 Be6 8. Ne5 Qd4 9. Nxc6 bxc6 10. Bxc6+ Nfd7 11. Bxa8 Nxa8 12. d3 Nab6 13. dxc4 Bh3 14. Rd1 Qf6 15. Qe4 e6 16. Nb5 Bc5 17. Be3 O-O 18. b3 Bf5 19. Qf4 Bxe3 20. Qxe3 a6 21. Nd6 Bg6 22. Rac1 Qb2 23. c5 Nd5 24. Qd2 Qa3 25. b4 N7f6 26. c6 Nc7 27. Rc5 Nfd5 28. Ra5 Qxb4 29. Rxd5 Qb6 30. Nc8 1-0' },
  { id: '03_opening_book_quiet', tags: ['book_ply6', 'no_false_blunder'], pgn: '1. c4 Nf6 2. g3 e6 3. Bg2 d5 4. Nf3 Be7 5. O-O O-O 6. d4 dxc4 1/2-1/2' },
  { id: '04_opening_blunder_fools_mate', tags: ['opening_blunder', 'mate'], pgn: '1. f3 e5 2. g4 Qh4# 0-1' },
  { id: '05_scholars_mate_refutation', tags: ['mate', 'blunder'], pgn: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0' },
  { id: '06_legal_trap_sacrifice', tags: ['sacrifice', 'mate'], pgn: '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5# 1-0' },
  { id: '07_smothered_mate_classic', tags: ['smothered', 'mate'], pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1' },
  { id: '08_opera_game_morphy', tags: ['deflection', 'pin', 'mate'], pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0' },
  { id: '09_underpromotion_trap', tags: ['underpromotion'], fen: 'R7/6kp/6p1/8/8/1Q6/2p1K1PP/8 b - - 0 42', pgn: '[FEN "R7/6kp/6p1/8/8/1Q6/2p1K1PP/8 b - - 0 42"]\n42... c1=N+ 43. Kd2 Nxb3+ *' },
  { id: '10_en_passant_capture', tags: ['en_passant'], pgn: '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 f5 6. exf6 *' },
  { id: '11_lucena_rook_endgame', tags: ['endgame', 'rook'], fen: '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1', pgn: '[FEN "1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1"]\n1. Rd1+ Ke7 2. Rd4 *' },
  { id: '12_philidor_draw_endgame', tags: ['endgame', 'rook'], fen: '4k3/8/8/4P3/4K3/8/r7/5R2 b - - 0 1', pgn: '[FEN "4k3/8/8/4P3/4K3/8/r7/5R2 b - - 0 1"]\n1... Ra6 2. Kf5 Ke7 *' },
  { id: '13_fifty_move_cursed_win', tags: ['fifty_move', 'syzygy'], fen: '8/8/8/8/4K3/8/1N1B4/6k1 w - - 98 120', pgn: '[FEN "8/8/8/8/4K3/8/1N1B4/6k1 w - - 98 120"]\n120. Kf3 Kf1 *' },
  { id: '14_opposite_colored_bishops', tags: ['ocb', 'fortress'], fen: '8/5pk1/6p1/8/3b4/6P1/5P1P/3B2K1 w - - 0 45', pgn: '[FEN "8/5pk1/6p1/8/3b4/6P1/5P1P/3B2K1 w - - 0 45"]\n45. Kg2 Kf6 46. Kf3 *' },
  { id: '15_trivial_recapture_sequence', tags: ['recapture'], pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 dxc6 5. O-O Bg4 6. h3 Bxf3 7. Qxf3 *' },
  { id: '16_back_rank_mate', tags: ['back_rank'], fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 30', pgn: '[FEN "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 30"]\n30. Rd8# 1-0' },
  { id: '17_royal_knight_fork', tags: ['fork'], fen: '4k3/8/8/3N4/8/8/8/4K2q w - - 0 30', pgn: '[FEN "4k3/8/8/3N4/8/8/8/4K2q w - - 0 30"]\n30. Ke2 *' },
  { id: '18_skewer_rook_win', tags: ['skewer'], fen: '4k3/8/8/8/8/8/8/R3K2r w - - 0 30', pgn: '[FEN "4k3/8/8/8/8/8/8/R3K2r w - - 0 30"]\n30. Kf2 Rxa1 *' },
  { id: '19_chess960_castle', tags: ['chess960'], fen: 'bbqnnrkr/pppppppp/8/8/8/8/PPPPPPPP/BBQNNRKR w KQkq - 0 1', pgn: '[FEN "bbqnnrkr/pppppppp/8/8/8/8/PPPPPPPP/BBQNNRKR w KQkq - 0 1"]\n[Variant "Chess960"]\n1. e4 e5 2. d4 d6 *' },
  { id: '20_decided_plus_conversion', tags: ['decided_win', 'volatility_damp'], fen: '6k1/5ppp/8/8/8/8/5PPP/QR4K1 w - - 0 35', pgn: '[FEN "6k1/5ppp/8/8/8/8/5PPP/QR4K1 w - - 0 35"]\n35. Qa8+ Kh7 36. Qe4+ *' },
  { id: '21_lost_pos_blunder', tags: ['lost_pos'], fen: '6k1/5ppp/8/8/8/8/qr3PPP/6K1 w - - 0 35', pgn: '[FEN "6k1/5ppp/8/8/8/8/qr3PPP/6K1 w - - 0 35"]\n35. h3 Rxf2 *' },
  { id: '22_outpost_knight', tags: ['positional', 'outpost'], fen: 'r2q1rk1/pp2bppp/4pn2/3N4/3P4/8/PP3PPP/R2Q1RK1 b - - 0 15', pgn: '[FEN "r2q1rk1/pp2bppp/4pn2/3N4/3P4/8/PP3PPP/R2Q1RK1 b - - 0 15"]\n15... Qxd5 *' },
  { id: '23_bad_bishop_good_knight', tags: ['positional', 'minor_pieces'], fen: '6k1/1p3pp1/p1p1p2p/P2pP3/3P1P2/2b1N3/6PP/6K1 w - - 0 35', pgn: '[FEN "6k1/1p3pp1/p1p1p2p/P2pP3/3P1P2/2b1N3/6PP/6K1 w - - 0 35"]\n35. Nc2 Bxa5 *' },
  { id: '24_queen_trade_berlin', tags: ['queen_trade'], pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Nxe4 5. d4 Nd6 6. Bxc6 dxc6 7. dxe5 Nf5 8. Qxd8+ Kxd8 1/2-1/2' },
  { id: '25_stalemate_trap', tags: ['stalemate', 'endgame'], fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 60', pgn: '[FEN "7k/5Q2/6K1/8/8/8/8/8 b - - 0 60"]\n*' },
];

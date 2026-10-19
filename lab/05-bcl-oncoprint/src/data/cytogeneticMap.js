/**
 * Gene → cytogenetic band and known recurrent DLBCL/NHL cytogenetic abnormalities.
 *
 * Curated from: Chapuy et al. 2018 (Nat Med), Schmitz et al. 2018 (NEJM),
 * Lacy et al. 2020 (Blood), Wright et al. 2020 (Cancer Cell), Lenz et al. 2008
 * (PNAS), COSMIC CGC. Keys are current HGNC symbols; retired symbols and common
 * aliases resolve through LEGACY_SYMBOLS below.
 *
 * Fields:
 *   cytoband   – chromosomal band (e.g., "18q21.33")
 *   event      – recurrent cytogenetic event in DLBCL/NHL (null if none known)
 *   direction  – expected CNV direction: 'gain' (amp/gain), 'loss' (deletion/LOH),
 *                'fusion' (translocation — no expected CNV direction), or null.
 *   note       – brief clinical/biological context
 */

const CYTOGENETIC_MAP = {
  // ── GC Trafficking ──────────────────────────────────
  ARHGEF1:  { cytoband: '19q13.2',  event: null, direction: null, note: 'RhoA GEF; GC retention signaling' },
  CXCR4:    { cytoband: '2q22.1',   event: null, direction: null, note: 'Chemokine receptor; GC retention' },
  CXCR5:    { cytoband: '11q23.3',  event: null, direction: null, note: 'Follicular homing receptor' },
  GNA13:    { cytoband: '17q24.1',  event: null, direction: null, note: 'Heterotrimeric G-protein; S1PR2 signaling' },
  P2RY8:    { cytoband: 'Xp22.33 / Yp11.2', event: 'del(X/Yp22)', direction: 'loss', note: 'Pseudoautosomal region; recurrent deletions in DLBCL/BL' },
  RHOA:     { cytoband: '3p21.31',  event: null, direction: null, note: 'Small GTPase; GC confinement' },
  S1PR2:    { cytoband: '19p13.2',  event: null, direction: null, note: 'S1P receptor; GC B-cell retention' },
  CDC42:    { cytoband: '1p36.12',  event: null, direction: null, note: 'Small GTPase; cell migration/egress' },
  GNAI2:    { cytoband: '3p21.31',  event: null, direction: null, note: 'Inhibitory G-protein; opposes S1PR2 retention' },
  RAC1:     { cytoband: '7p22.1',   event: null, direction: null, note: 'Small GTPase; cell motility' },
  RAC2:     { cytoband: '22q13.1',  event: null, direction: null, note: 'Hematopoietic-specific Rac GTPase' },
  S1PR1:    { cytoband: '1p21.2',   event: null, direction: null, note: 'S1P receptor; lymphocyte egress from GC' },

  // ── Major DLBCL translocations / focal events ───────
  BCL2:     { cytoband: '18q21.33', event: 't(14;18)(q32;q21)', direction: 'fusion', note: 'IGH-BCL2 translocation; hallmark of EZB/GCB-DLBCL and FL; also gain(18q)' },
  BCL6:     { cytoband: '3q27.3',   event: 't(3;14)(q27;q32) / 3q27 rearr.', direction: 'fusion', note: 'IGH-BCL6 or non-IG partner translocations; GC master regulator' },
  MYC:      { cytoband: '8q24.21',  event: 't(8;14)(q24;q32) / 8q24 rearr.', direction: 'fusion', note: 'MYC translocation; high-grade B-cell lymphoma; "double/triple hit"' },
  TP53:     { cytoband: '17p13.1',  event: 'del(17p)', direction: 'loss', note: '17p deletion with mutation = biallelic TP53 inactivation; A53 subtype' },
  CDKN2A:   { cytoband: '9p21.3',   event: 'del(9p21)', direction: 'loss', note: 'Homozygous 9p21 deletion; loss of p16/p14ARF; characteristic of ABC-DLBCL and the MCD subtype (Lenz 2008; Wright 2020)' },
  CDKN2B:   { cytoband: '9p21.3',   event: 'del(9p21)', direction: 'loss', note: 'Co-deleted with CDKN2A at 9p21' },
  REL:      { cytoband: '2p16.1',   event: 'amp(2p16) / gain(2p)', direction: 'gain', note: 'NF-kB subunit; 2p16 gain/amplification is characteristic of GCB-DLBCL (EZB) and PMBL, and rare in ABC-DLBCL (Lenz 2008; Wright 2020)' },
  RB1:      { cytoband: '13q14.2',  event: 'del(13q14)', direction: 'loss', note: 'Retinoblastoma tumor suppressor; recurrent deletion' },
  ATM:      { cytoband: '11q22.3',  event: 'del(11q)', direction: 'loss', note: 'DNA damage response; recurrent 11q deletion in lymphomas' },
  PTEN:     { cytoband: '10q23.31', event: 'del(10q23)', direction: 'loss', note: 'PI3K antagonist; recurrent deletion in GCB-DLBCL' },

  // ── 9p24 amplification locus ────────────────────────
  CD274:    { cytoband: '9p24.1',   event: 'amp(9p24)', direction: 'gain', note: 'PD-L1; 9p24 amplification = immune evasion; enriched in PMBL' },
  PDCD1LG2: { cytoband: '9p24.1',  event: 'amp(9p24)', direction: 'gain', note: 'PD-L2; co-amplified with PD-L1 and JAK2 at 9p24' },
  JAK2:     { cytoband: '9p24.1',   event: 'amp(9p24)', direction: 'gain', note: '9p24 amplicon includes JAK2, PD-L1, PD-L2; JAK-STAT signaling' },

  // ── 6q deletions ───────────────────────────────────
  PRDM1:    { cytoband: '6q21',     event: 'del(6q21)', direction: 'loss', note: 'BLIMP1; plasma cell differentiation repressed in GCB-DLBCL; MCD subtype' },
  TNFAIP3:  { cytoband: '6q23.3',   event: 'del(6q23)', direction: 'loss', note: 'A20; NF-kB negative regulator; biallelic inactivation in ABC-DLBCL' },

  // ── 1p36 deletions ─────────────────────────────────
  TNFRSF14: { cytoband: '1p36.32',  event: 'del(1p36)', direction: 'loss', note: 'HVEM; recurrent deletion/mutation in EZB/FL; immune microenvironment' },

  // ── 16p13 / CIITA ──────────────────────────────────
  CIITA:    { cytoband: '16p13.13', event: 'del(16p13) / CIITA break', direction: 'fusion', note: 'MHC-II transactivator; structural rearrangements reduce antigen presentation' },

  // ── 15q (B2M) ──────────────────────────────────────
  B2M:      { cytoband: '15q21.1',  event: 'del(15q21) / LOH', direction: 'loss', note: 'Beta-2-microglobulin; biallelic loss abolishes MHC-I; immune escape' },

  // ── 12q amplification ──────────────────────────────
  MDM2:     { cytoband: '12q15',    event: 'amp(12q15)', direction: 'gain', note: 'p53 antagonist; amplification functionally equivalent to TP53 loss' },
  CDK4:     { cytoband: '12q14.1',  event: 'amp(12q14)', direction: 'gain', note: 'Cell cycle kinase; co-amplified near MDM2 at 12q' },

  // ── 18q gain (MALT1) ──────────────────────────────
  MALT1:    { cytoband: '18q21.32', event: 'gain(18q) / t(14;18) region', direction: 'gain', note: 'Paracaspase; CARD11-BCL10-MALT1 complex; near BCL2 at 18q21' },

  // ── 1q gain / MCL1 ────────────────────────────────
  MCL1:     { cytoband: '1q21.2',   event: 'gain(1q21)', direction: 'gain', note: 'Anti-apoptotic BCL2 family; 1q gain provides survival advantage' },

  // ── Epigenetic regulators ──────────────────────────
  CREBBP:   { cytoband: '16p13.3',  event: null, direction: null, note: 'Histone acetyltransferase; recurrent mutations in EZB/FL' },
  EP300:    { cytoband: '22q13.2',  event: null, direction: null, note: 'Histone acetyltransferase; mutations alter enhancer regulation' },
  EZH2:     { cytoband: '7q36.1',   event: null, direction: null, note: 'PRC2 methyltransferase; Y641 hotspot GoF in GCB-DLBCL/FL' },
  KMT2D:    { cytoband: '12q13.12', event: null, direction: null, note: 'H3K4 methyltransferase; most frequently mutated gene in DLBCL' },
  KMT2C:    { cytoband: '7q36.1',   event: null, direction: null, note: 'H3K4 methyltransferase; near EZH2 on 7q' },
  KMT2A:    { cytoband: '11q23.3',  event: null, direction: null, note: 'MLL1; H3K4 methyltransferase; translocations mainly in acute leukemias' },
  SETD2:    { cytoband: '3p21.31',  event: null, direction: null, note: 'H3K36 trimethylase; 3p loss-of-function' },
  NSD2:     { cytoband: '4p16.3',   event: 't(4;14) in myeloma', direction: 'fusion', note: 'H3K36 methyltransferase; rare rearrangements in DLBCL' },
  DOT1L:    { cytoband: '19p13.3',  event: null, direction: null, note: 'H3K79 methyltransferase' },
  TET2:     { cytoband: '4q24',     event: null, direction: null, note: 'DNA demethylase; mutations in DLBCL (ST2 subtype)' },
  ARID1A:   { cytoband: '1p36.11',  event: 'del(1p36)', direction: 'loss', note: 'SWI/SNF chromatin remodeler; 1p36 deletion region' },
  ARID1B:   { cytoband: '6q25.3',   event: 'del(6q)', direction: 'loss', note: 'SWI/SNF subunit; within recurrent 6q deletion region' },
  SMARCA4:  { cytoband: '19p13.2',  event: null, direction: null, note: 'SWI/SNF catalytic subunit (BRG1)' },
  SMARCB1:  { cytoband: '22q11.23', event: null, direction: null, note: 'SWI/SNF core subunit (INI1/SNF5)' },
  PBRM1:    { cytoband: '3p21.1',   event: null, direction: null, note: 'PBAF-specific SWI/SNF subunit' },
  BRD4:     { cytoband: '19p13.12', event: null, direction: null, note: 'BET bromodomain reader; therapeutic target' },
  KDM5C:    { cytoband: 'Xp11.22',  event: null, direction: null, note: 'H3K4 demethylase' },
  KDM6A:    { cytoband: 'Xp11.3',   event: null, direction: null, note: 'H3K27 demethylase (UTX); opposes EZH2' },
  HDAC1:    { cytoband: '1p35.2-p35.1', event: null, direction: null, note: 'Histone deacetylase class I' },
  HDAC2:    { cytoband: '6q21',     event: 'del(6q)', direction: 'loss', note: 'Histone deacetylase; within 6q deletion region' },
  HDAC7:    { cytoband: '12q13.11', event: null, direction: null, note: 'Class IIa histone deacetylase' },
  KAT6A:    { cytoband: '8p11.21',  event: null, direction: null, note: 'MYST-family histone acetyltransferase (MOZ)' },

  // ── Histones ───────────────────────────────────────
  'H3-3A':  { cytoband: '1q42.12',  event: null, direction: null, note: 'Histone H3.3 (formerly H3F3A); rare mutations in lymphomas' },
  'H3-3B':  { cytoband: '17q25.1',  event: null, direction: null, note: 'Histone H3.3 variant (formerly H3F3B)' },
  'H1-2':   { cytoband: '6p22.2',   event: null, direction: null, note: 'Linker histone H1.2 (formerly HIST1H1C); recurrent mutations in FL/DLBCL' },
  'H1-3':   { cytoband: '6p22.2',   event: null, direction: null, note: 'Linker histone H1.3 (formerly HIST1H1D); histone H1 cluster at 6p22' },
  'H1-4':   { cytoband: '6p22.2',   event: null, direction: null, note: 'Linker histone H1.4 (formerly HIST1H1E); histone H1 cluster at 6p22' },

  // ── MHC / immune evasion ───────────────────────────
  'HLA-A':    { cytoband: '6p22.1', event: 'del(6p21-22) / LOH', direction: 'loss', note: 'MHC-I heavy chain; 6p LOH = immune escape' },
  'HLA-B':    { cytoband: '6p21.33', event: 'del(6p21-22) / LOH', direction: 'loss', note: 'MHC-I heavy chain; 6p LOH' },
  'HLA-C':    { cytoband: '6p21.33', event: 'del(6p21-22) / LOH', direction: 'loss', note: 'MHC-I heavy chain; 6p LOH' },
  'HLA-DRA':  { cytoband: '6p21.32', event: 'del(6p21)', direction: 'loss', note: 'MHC-II alpha chain' },
  'HLA-DRB1': { cytoband: '6p21.32', event: 'del(6p21)', direction: 'loss', note: 'MHC-II beta chain' },
  'HLA-DRB5': { cytoband: '6p21.32', event: 'del(6p21)', direction: 'loss', note: 'MHC-II beta chain variant' },
  NLRC5:    { cytoband: '16q13',    event: null, direction: null, note: 'MHC-I transactivator (CITA)' },
  TAP1:     { cytoband: '6p21.32',  event: 'del(6p21)', direction: 'loss', note: 'Peptide transporter; antigen processing' },
  TAP2:     { cytoband: '6p21.32',  event: 'del(6p21)', direction: 'loss', note: 'Peptide transporter; antigen processing' },
  CD74:     { cytoband: '5q33.1',   event: null, direction: null, note: 'Invariant chain; MHC-II antigen presentation' },
  CD58:     { cytoband: '1p13.1',   event: null, direction: null, note: 'LFA-3; T-cell co-stimulation; recurrent mutations in DLBCL' },
  FAS:      { cytoband: '10q23.31', event: 'del(10q)', direction: 'loss', note: 'Death receptor; extrinsic apoptosis' },
  FASLG:    { cytoband: '1q24.3',   event: null, direction: null, note: 'FAS ligand' },

  // ── Cytokines ──────────────────────────────────────
  IFNG:     { cytoband: '12q15',    event: null, direction: null, note: 'Interferon gamma' },
  IL10:     { cytoband: '1q32.1',   event: null, direction: null, note: 'Anti-inflammatory cytokine' },
  IL6:      { cytoband: '7p15.3',   event: null, direction: null, note: 'Pro-inflammatory cytokine; B-cell survival' },
  TGFB1:    { cytoband: '19q13.2',  event: null, direction: null, note: 'TGF-beta; immune suppression' },

  // ── BCR / NF-kB signaling ──────────────────────────
  CD79A:    { cytoband: '19q13.2',  event: null, direction: null, note: 'BCR signaling subunit (Ig-alpha)' },
  CD79B:    { cytoband: '17q23.3',  event: null, direction: null, note: 'BCR signaling subunit (Ig-beta); ITAM mutations in MCD/ABC-DLBCL' },
  BTK:      { cytoband: 'Xq22.1',   event: null, direction: null, note: 'Bruton tyrosine kinase; ibrutinib target' },
  SYK:      { cytoband: '9q22.2',   event: null, direction: null, note: 'Spleen tyrosine kinase; BCR signaling' },
  BLNK:     { cytoband: '10q24.1',  event: null, direction: null, note: 'B-cell linker protein; BCR scaffold' },
  PLCG2:    { cytoband: '16q23.3-q24.1', event: null, direction: null, note: 'Phospholipase C gamma 2; BCR effector' },
  CARD11:   { cytoband: '7p22.2',   event: null, direction: null, note: 'CBM complex scaffolding; activating mutations in ABC-DLBCL' },
  BCL10:    { cytoband: '1p22.3',   event: null, direction: null, note: 'CBM complex; NF-kB activation' },
  NFKB1:    { cytoband: '4q24',     event: null, direction: null, note: 'NF-kB p105/p50 subunit' },
  NFKB2:    { cytoband: '10q24.32', event: null, direction: null, note: 'NF-kB p100/p52 subunit; alternative pathway' },
  NFKBIA:   { cytoband: '14q13.2',  event: null, direction: null, note: 'IkB-alpha; NF-kB inhibitor; mutations in DLBCL' },
  NFKBIE:   { cytoband: '6p21.1',   event: null, direction: null, note: 'IkB-epsilon; NF-kB inhibitor' },
  RELA:     { cytoband: '11q13.1',  event: null, direction: null, note: 'NF-kB p65 subunit; canonical pathway' },
  RELB:     { cytoband: '19q13.32', event: null, direction: null, note: 'NF-kB subunit; alternative pathway' },
  BIRC3:    { cytoband: '11q22.2',  event: 'del(11q)', direction: 'loss', note: 'cIAP2; NF-kB regulation; 11q deletion' },
  TRAF2:    { cytoband: '9q34.3',   event: null, direction: null, note: 'TNF receptor signaling; NF-kB regulation' },
  TRAF3:    { cytoband: '14q32.32', event: null, direction: null, note: 'NF-kB negative regulator; recurrent deletions/mutations' },
  TRAF6:    { cytoband: '11p12',    event: null, direction: null, note: 'E3 ubiquitin ligase; NF-kB activation' },

  // ── JAK-STAT ───────────────────────────────────────
  JAK1:     { cytoband: '1p31.3',   event: null, direction: null, note: 'Janus kinase 1; cytokine signaling' },
  JAK3:     { cytoband: '19p13.11', event: null, direction: null, note: 'Janus kinase 3; lymphocyte development' },
  TYK2:     { cytoband: '19p13.2',  event: null, direction: null, note: 'Tyrosine kinase 2; type I IFN signaling' },
  STAT3:    { cytoband: '17q21.2',  event: null, direction: null, note: 'Signal transducer; activating mutations in ABC-DLBCL' },
  STAT5A:   { cytoband: '17q21.2',  event: null, direction: null, note: 'STAT5a; growth factor signaling' },
  STAT5B:   { cytoband: '17q21.2',  event: null, direction: null, note: 'STAT5b; clustered with STAT3/5A at 17q21' },
  STAT6:    { cytoband: '12q13.3',  event: null, direction: null, note: 'IL-4/IL-13 signaling; recurrent mutations in EZB/FL' },
  PTPN1:    { cytoband: '20q13.13', event: null, direction: null, note: 'PTP1B; JAK-STAT negative regulator' },
  PTPN6:    { cytoband: '12p13.31', event: null, direction: null, note: 'SHP-1; JAK-STAT negative regulator' },
  PTPN11:   { cytoband: '12q24.13', event: null, direction: null, note: 'SHP-2; RAS-MAPK / JAK-STAT signaling' },
  SOCS1:    { cytoband: '16p13.13', event: null, direction: null, note: 'JAK-STAT inhibitor; frequent mutations in DLBCL (ST2/EZB)' },
  SOCS3:    { cytoband: '17q25.3',  event: null, direction: null, note: 'JAK-STAT inhibitor' },

  // ── Cell cycle / Apoptosis ─────────────────────────
  CDKN1A:   { cytoband: '6p21.2',   event: null, direction: null, note: 'p21; CDK inhibitor; p53 target gene' },
  CDKN1B:   { cytoband: '12p13.1',  event: null, direction: null, note: 'p27; CDK inhibitor' },
  CCND1:    { cytoband: '11q13.3',  event: 't(11;14) in MCL', direction: 'fusion', note: 'Cyclin D1; diagnostic for mantle cell lymphoma' },
  CCND2:    { cytoband: '12p13.32', event: null, direction: null, note: 'Cyclin D2' },
  CCND3:    { cytoband: '6p21.1',   event: null, direction: null, note: 'Cyclin D3; stabilizing mutations in BN2/BL' },
  CCNE1:    { cytoband: '19q12',    event: null, direction: null, note: 'Cyclin E1; G1-S transition' },
  CDK6:     { cytoband: '7q21.2',   event: null, direction: null, note: 'CDK6; cell cycle kinase' },
  BAK1:     { cytoband: '6p21.31',  event: null, direction: null, note: 'Pro-apoptotic BCL2 family' },
  BAX:      { cytoband: '19q13.33', event: null, direction: null, note: 'Pro-apoptotic BCL2 family' },
  BCL2L1:   { cytoband: '20q11.21', event: null, direction: null, note: 'BCL-XL; anti-apoptotic' },
  BCL2L11:  { cytoband: '2q13',     event: null, direction: null, note: 'BIM; BH3-only pro-apoptotic' },
  PMAIP1:   { cytoband: '18q21.32', event: null, direction: null, note: 'NOXA; BH3-only pro-apoptotic' },
  BBC3:     { cytoband: '19q13.32', event: null, direction: null, note: 'PUMA; BH3-only pro-apoptotic; p53 target' },
  ATR:      { cytoband: '3q23',     event: null, direction: null, note: 'ATR kinase; replication stress response' },
  CHEK1:    { cytoband: '11q24.2',  event: null, direction: null, note: 'CHK1; DNA damage checkpoint' },
  CHEK2:    { cytoband: '22q12.1',  event: null, direction: null, note: 'CHK2; DNA damage checkpoint' },
  MDM4:     { cytoband: '1q32.1',   event: null, direction: null, note: 'MDMX; p53 negative regulator' },

  // ── PI3K/AKT/mTOR ─────────────────────────────────
  PIK3CA:   { cytoband: '3q26.32',  event: null, direction: null, note: 'PI3K catalytic subunit alpha' },
  PIK3CB:   { cytoband: '3q22.3',   event: null, direction: null, note: 'PI3K catalytic subunit beta' },
  PIK3CD:   { cytoband: '1p36.22',  event: null, direction: null, note: 'PI3K catalytic subunit delta; leukocyte-specific' },
  PIK3R1:   { cytoband: '5q13.1',   event: null, direction: null, note: 'PI3K regulatory subunit; recurrent mutations' },
  PIK3R2:   { cytoband: '19p13.11', event: null, direction: null, note: 'PI3K regulatory subunit' },
  INPP4B:   { cytoband: '4q31.21',  event: null, direction: null, note: 'PI3K pathway negative regulator' },
  AKT1:     { cytoband: '14q32.33', event: null, direction: null, note: 'AKT/PKB; survival signaling' },
  AKT2:     { cytoband: '19q13.2',  event: null, direction: null, note: 'AKT2; metabolic signaling' },
  MTOR:     { cytoband: '1p36.22',  event: null, direction: null, note: 'Mechanistic target of rapamycin' },
  RICTOR:   { cytoband: '5p13.1',   event: null, direction: null, note: 'mTORC2 subunit' },
  RPTOR:    { cytoband: '17q25.3',  event: null, direction: null, note: 'mTORC1 subunit (raptor)' },
  TSC1:     { cytoband: '9q34.13',  event: null, direction: null, note: 'Tuberous sclerosis 1; mTOR negative regulator' },
  TSC2:     { cytoband: '16p13.3',  event: null, direction: null, note: 'Tuberous sclerosis 2; mTOR negative regulator' },
  FOXO1:    { cytoband: '13q14.11', event: 'del(13q14)', direction: 'loss', note: 'Forkhead TF; pro-apoptotic; near RB1 at 13q14' },
  FOXO3:    { cytoband: '6q21',     event: 'del(6q)', direction: 'loss', note: 'Forkhead TF; within 6q deletion region' },

  // ── Transcription Factors ──────────────────────────
  PAX5:     { cytoband: '9p13.2',   event: null, direction: null, note: 'B-cell lineage TF; recurrent mutations in ALL/DLBCL' },
  IRF4:     { cytoband: '6p25.3',   event: null, direction: null, note: 'MUM1; ABC-DLBCL marker; regulates plasma cell differentiation' },
  IRF8:     { cytoband: '16q24.1',  event: null, direction: null, note: 'GC B-cell TF; mutations in EZB subtype' },
  EBF1:     { cytoband: '5q33.3',   event: null, direction: null, note: 'Early B-cell factor 1' },
  TCF3:     { cytoband: '19p13.3',  event: null, direction: null, note: 'E2A; E-protein; BCR signaling TF' },
  SPIB:     { cytoband: '19q13.33', event: null, direction: null, note: 'ETS-family TF; ABC-DLBCL program' },
  SPI1:     { cytoband: '11p11.2',  event: null, direction: null, note: 'PU.1; myeloid/B-cell TF' },
  BACH2:    { cytoband: '6q15',     event: 'del(6q)', direction: 'loss', note: 'GC maintenance TF; within 6q deletion region' },
  BATF:     { cytoband: '14q24.3',  event: null, direction: null, note: 'AP-1 family; GC and T-cell program' },
  MEF2B:    { cytoband: '19p13.11', event: null, direction: null, note: 'GC-specific TF; activating mutations in EZB/FL' },
  MEF2C:    { cytoband: '5q14.3',   event: null, direction: null, note: 'MEF2 family TF' },
  XBP1:     { cytoband: '22q12.1',  event: null, direction: null, note: 'Unfolded protein response; plasma cell differentiation' },
  MAX:      { cytoband: '14q23.3',  event: null, direction: null, note: 'MYC dimerization partner' },
  MXD1:     { cytoband: '2p13.3',   event: null, direction: null, note: 'MYC antagonist (MAD1)' },
  MYCN:     { cytoband: '2p24.3',   event: null, direction: null, note: 'N-MYC; rare amplification in DLBCL' },

  // ── LymphGen driver mutations ──────────────────────
  MYD88:    { cytoband: '3p22.2',   event: null, direction: null, note: 'TLR signaling; L265P hotspot defines MCD-DLBCL' },
  BTG1:     { cytoband: '12q21.33', event: null, direction: null, note: 'Anti-proliferative; recurrent mutations in DLBCL' },
  ETV6:     { cytoband: '12p13.2',  event: null, direction: null, note: 'ETS-family TF; translocations in leukemia' },
  KLHL14:   { cytoband: '18q12.1',  event: null, direction: null, note: 'Kelch-like protein; recurrent mutations in MCD' },
  OSBPL10:  { cytoband: '3p23',     event: null, direction: null, note: 'Oxysterol binding; recurrent mutations in MCD' },
  PIM1:     { cytoband: '6p21.2',   event: null, direction: null, note: 'Oncogenic kinase; aSHM target in DLBCL' },
  TBL1XR1:  { cytoband: '3q26.32',  event: null, direction: null, note: 'WNT/SMRT co-repressor; recurrent mutations in MCD' },
  TOX:      { cytoband: '8q12.1',   event: null, direction: null, note: 'HMG-box TF; recurrent mutations in MCD' },
  DTX1:     { cytoband: '12q24.13', event: null, direction: null, note: 'Notch pathway regulator; recurrent mutations in BN2' },
  NOTCH2:   { cytoband: '1p12',     event: null, direction: null, note: 'Notch receptor; activating mutations define BN2-DLBCL' },
  SPEN:     { cytoband: '1p36.21',  event: 'del(1p36)', direction: 'loss', note: 'Notch co-repressor; within 1p36 region' },
  UBE2A:    { cytoband: 'Xq24',     event: null, direction: null, note: 'Ubiquitin-conjugating enzyme; recurrent mutations in BN2' },
  BRAF:     { cytoband: '7q34',     event: null, direction: null, note: 'MAPK kinase; V600E in hairy cell leukemia; rare in DLBCL' },
  ID3:      { cytoband: '1p36.12',  event: 'del(1p36)', direction: 'loss', note: 'E-protein inhibitor; recurrent mutations in BL/N1-DLBCL' },
  NOTCH1:   { cytoband: '9q34.3',   event: null, direction: null, note: 'Notch receptor; activating mutations in N1 subtype' },
  SGK1:     { cytoband: '6q23.2',   event: 'del(6q)', direction: 'loss', note: 'Serum/glucocorticoid kinase; mutations in ST2/GCB-DLBCL; 6q region' },
  DUSP2:    { cytoband: '2q11.2',   event: null, direction: null, note: 'MAPK phosphatase; recurrent mutations in ST2' },
  ZFP36L1:  { cytoband: '14q24.1',  event: null, direction: null, note: 'RNA-binding protein; mRNA decay; mutations in ST2' },

  // ── Notch pathway ──────────────────────────────────
  NOTCH3:   { cytoband: '19p13.12', event: null, direction: null, note: 'Notch receptor 3' },
  NOTCH4:   { cytoband: '6p21.32',  event: null, direction: null, note: 'Notch receptor 4; within MHC locus' },
  DLL1:     { cytoband: '6q27',     event: null, direction: null, note: 'Delta-like Notch ligand 1' },
  DLL3:     { cytoband: '19q13.2',  event: null, direction: null, note: 'Delta-like Notch ligand 3' },
  DLL4:     { cytoband: '15q15.1',  event: null, direction: null, note: 'Delta-like Notch ligand 4' },
  JAG1:     { cytoband: '20p12.2',  event: null, direction: null, note: 'Jagged Notch ligand 1' },
  JAG2:     { cytoband: '14q32.33', event: null, direction: null, note: 'Jagged Notch ligand 2' },
  FBXW7:    { cytoband: '4q31.3',   event: null, direction: null, note: 'E3 ubiquitin ligase; Notch/MYC degradation' },
  MAML1:    { cytoband: '5q35.3',   event: null, direction: null, note: 'Mastermind-like Notch co-activator' },
  RBPJ:     { cytoband: '4p15.2',   event: null, direction: null, note: 'CSL; Notch transcriptional effector' },

  // ── RNA Splicing ───────────────────────────────────
  DDX3X:    { cytoband: 'Xp11.4',   event: null, direction: null, note: 'RNA helicase; recurrent mutations in DLBCL/BL/medulloblastoma' },
  SF3B1:    { cytoband: '2q33.1',   event: null, direction: null, note: 'Splicing factor; hotspot mutations in CLL/MDS' },
  SRSF2:    { cytoband: '17q25.2',  event: null, direction: null, note: 'Splicing factor; hotspot mutations in myeloid neoplasms' },
  U2AF1:    { cytoband: '21q22.3',  event: null, direction: null, note: 'Splicing factor; mutations in MDS/AML' },
  XPO1:     { cytoband: '2p15',     event: null, direction: null, note: 'Exportin 1 (CRM1); E571K hotspot in PMBL/CLL; selinexor target' },
  ZRSR2:    { cytoband: 'Xp22.2',   event: null, direction: null, note: 'Splicing factor; X-linked mutations in MDS' },

  // ── Frequently mutated (additional genes not yet covered) ──
  TTN:      { cytoband: '2q31.2',   event: null, direction: null, note: 'Titin; large gene with passenger mutations (not a driver)' },
  MUC16:    { cytoband: '19p13.2',  event: null, direction: null, note: 'CA-125; large gene; likely passenger mutations' },
  MUC4:     { cytoband: '3q29',     event: null, direction: null, note: 'Mucin; large gene; likely passenger' },
  MUC3A:    { cytoband: '7q22.1',   event: null, direction: null, note: 'Mucin; likely passenger' },
  MUC19:    { cytoband: '12q12',    event: null, direction: null, note: 'Mucin; likely passenger' },
  FAT3:     { cytoband: '11q14.3',  event: null, direction: null, note: 'Cadherin superfamily; likely passenger' },
  FAT4:     { cytoband: '4q28.1',   event: null, direction: null, note: 'Cadherin superfamily; possible tumor suppressor' },
  FAT1:     { cytoband: '4q35.2',   event: null, direction: null, note: 'Cadherin superfamily; WNT pathway' },
  LRP1B:    { cytoband: '2q22.1',   event: null, direction: null, note: 'LDL receptor; large gene; likely passenger' },
  USH2A:    { cytoband: '1q41',     event: null, direction: null, note: 'Usher syndrome gene; large; likely passenger' },
  AHNAK2:   { cytoband: '14q32.33', event: null, direction: null, note: 'Large structural protein; likely passenger' },
  'MT-CYB': { cytoband: 'MT',       event: null, direction: null, note: 'Mitochondrial cytochrome b' },
  'MT-ND5': { cytoband: 'MT',       event: null, direction: null, note: 'Mitochondrial NADH dehydrogenase subunit 5' },
  'MT-ND4': { cytoband: 'MT',       event: null, direction: null, note: 'Mitochondrial NADH dehydrogenase subunit 4' },
  'MT-ND6': { cytoband: 'MT',       event: null, direction: null, note: 'Mitochondrial NADH dehydrogenase subunit 6' },
  PCLO:     { cytoband: '7q21.11',  event: null, direction: null, note: 'Piccolo; aSHM target in DLBCL' },
  BCOR:     { cytoband: 'Xp11.4',   event: null, direction: null, note: 'BCL6 co-repressor; recurrent mutations in DLBCL' },
  FBXO11:   { cytoband: '2p16.3',   event: null, direction: null, note: 'F-box protein; BCL6 degradation; near REL at 2p16' },
  EP400:    { cytoband: '12q24.33', event: null, direction: null, note: 'Chromatin remodeling ATPase' },
  GLI2:     { cytoband: '2q14.2',   event: null, direction: null, note: 'Hedgehog pathway TF' },
  ROS1:     { cytoband: '6q22.1',   event: 'del(6q)', direction: 'loss', note: 'Receptor tyrosine kinase; within 6q region' },
  ROBO1:    { cytoband: '3p12.3',   event: null, direction: null, note: 'Roundabout receptor; axon guidance' },
  DMD:      { cytoband: 'Xp21.2-p21.1', event: null, direction: null, note: 'Dystrophin; very large gene; passenger mutations' },
  OBSCN:    { cytoband: '1q42.13',  event: null, direction: null, note: 'Obscurin; large gene; likely passenger' },
  CSMD1:    { cytoband: '8p23.2',   event: null, direction: null, note: 'CUB/sushi domain; possible tumor suppressor at 8p' },
  CSMD3:    { cytoband: '8q23.3',   event: null, direction: null, note: 'CUB/sushi domain; large gene' },
  SDK1:     { cytoband: '7p22.2',   event: null, direction: null, note: 'Sidekick 1; cell adhesion' },
  APOB:     { cytoband: '2p24.1',   event: null, direction: null, note: 'Apolipoprotein B; very large gene; passenger' },
  LILRB1:   { cytoband: '19q13.42', event: null, direction: null, note: 'Leukocyte Ig-like receptor; immune regulation' },
  LILRB3:   { cytoband: '19q13.42', event: null, direction: null, note: 'Leukocyte Ig-like receptor' },
  TYRO3:    { cytoband: '15q15.1',  event: null, direction: null, note: 'TAM receptor tyrosine kinase' },
  SALL3:    { cytoband: '18q23',    event: null, direction: null, note: 'Spalt-like TF' },
};

// Retired HGNC symbols and common aliases → current HGNC symbol (the map's keys)
const LEGACY_SYMBOLS = {
  HIST1H1C: 'H1-2', HIST1H1D: 'H1-3', HIST1H1E: 'H1-4',
  H3F3A: 'H3-3A', H3F3B: 'H3-3B',
  BIM: 'BCL2L11', NOXA: 'PMAIP1', PUMA: 'BBC3', 'PU.1': 'SPI1', E2A: 'TCF3',
};

/**
 * Look up cytogenetic context for a gene.
 * Returns { cytoband, event, direction, note } or null if gene is not in the map.
 */
export function getCytogeneticInfo(gene) {
  return CYTOGENETIC_MAP[gene] || CYTOGENETIC_MAP[LEGACY_SYMBOLS[gene]] || null;
}

/**
 * Determine concordance between observed CNV and expected recurrent event.
 * Returns 'concordant', 'discrepant', or null (no recurrent event / fusion).
 *
 * For fusion events (translocations), there is no expected CNV direction,
 * so any observed CNV is additional context — not concordant or discrepant.
 *
 * @param {string} cnvStatus - 'amp', 'gain', 'het_loss', 'hom_del', 'neutral'
 * @param {object} cytoInfo  - from getCytogeneticInfo()
 */
export function getCnvConcordance(cnvStatus, cytoInfo) {
  if (!cytoInfo || !cytoInfo.direction || cnvStatus === 'neutral') return null;

  // Fusion events have no expected CNV direction
  if (cytoInfo.direction === 'fusion') return null;

  const isGain = cnvStatus === 'amp' || cnvStatus === 'gain';
  const isLoss = cnvStatus === 'het_loss' || cnvStatus === 'hom_del';

  if (cytoInfo.direction === 'gain' && isGain) return 'concordant';
  if (cytoInfo.direction === 'gain' && isLoss) return 'discrepant';
  if (cytoInfo.direction === 'loss' && isLoss) return 'concordant';
  if (cytoInfo.direction === 'loss' && isGain) return 'discrepant';

  return null;
}

export default CYTOGENETIC_MAP;

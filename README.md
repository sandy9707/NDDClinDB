# NDDClinDB (v2.0.0)

**Pan-Neurodegenerative (Alzheimer's Disease, Parkinson's Disease, and Amyotrophic Lateral Sclerosis) Clinical Metadata Governance, Donor Provenance, and Validation Benchmark Resource**

- **Interactive Static Web Portal**: [https://sandy9707.github.io/NDDClinDB/](https://sandy9707.github.io/NDDClinDB/)
- **Source & Release Archive**: [https://github.com/sandy9707/NDDClinDB](https://github.com/sandy9707/NDDClinDB) (`v2.0.0`)
- **Catalog Cutoff**: 2026-12-13 (935 canonical cohorts across AD, PD, and ALS; 53,866 eligible human assays; 43,184 within-study donor records; 15,460 provenance edges)

## Repository Contents

- `index.html`, `app.js`, `*.json`: Zero-backend static interactive portal featuring the **Train/Test Provenance Auditor**, **Study & Clinical Readiness Explorer**, **Cross-NDD Gene Explorer**, **Intervention Response Explorer**, and **Methodological Bias Benchmarks**.
- `downloads/`: 18 public-safe FAIR relational deliverables (`studies_unified.tsv`, `donors_unified.tsv`, `biospecimens_unified.tsv`, `assay_records_unified.tsv.gz`, `overlap_edges_unified.tsv`, `modeling_blocking_manifest.tsv`, schema, data dictionary, and benchmark tables) verified with `SHA256SUMS_PUBLIC_SAFE.txt`.
- `scripts/run_blocked_split_demo.py` & `scripts/run_blocked_split_demo.R`: Runnable donor-blocked cross-validation split templates (`scikit-learn` `StratifiedGroupKFold` and R `groupdata2::fold`) operating directly on `downloads/modeling_blocking_manifest.tsv`.

## Quick Verification

### Verify Download Integrity
```bash
cd downloads && shasum -a 256 -c SHA256SUMS_PUBLIC_SAFE.txt
```

### Run Donor-Blocked Split Verification (Python & R)
```bash
python3 scripts/run_blocked_split_demo.py
Rscript scripts/run_blocked_split_demo.R
```

## Privacy & Governance Boundaries

Public exports strictly exclude individual-level records from all 274 controlled-access indices, apply HIPAA Safe-Harbor `90+` age top-coding, mask postmortem brain-bank donor tokens, and omit private edge covariates.

## Licensing

- Code, browser UI, and split scripts (`index.html`, `app.js`, `scripts/*`, `CITATION.cff`): **MIT License** ([LICENSE](LICENSE)).
- Curated metadata tables and benchmark summaries (`downloads/*`): **CC BY 4.0** ([LICENSE-DATA](LICENSE-DATA)).

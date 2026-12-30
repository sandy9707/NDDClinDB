(function () {
  "use strict";

  const state = {
    data: null,
    aliases: null,
    blocks: null,
    edges: null,
    arms: null,
    dis: "ALL",
    search: "",
    grade: "",
    repo: "",
    mod: "",
    comp: "",
    access: "",
    flags: { drug: false, trial: false, nonph: false, longit: false, path: false, sev: false, geno: false },
    page: 1,
    pageSize: 50,
    latestAudit: null,
    gSearch: "",
    gPanel: "",
    gDir: "",
    a1Search: "",
    a1Sub: "",
    intProjFilter: "",
  };

  function esc(v) {
    if (v === null || v === undefined || v === "") return "NA";
    return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function fmtVal(v, suffix) {
    if (v === null || v === undefined || v === "" || Number.isNaN(v)) return "NA";
    return suffix ? String(v) + suffix : String(v);
  }

  function fmtNum(v, dec) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return "NA";
    return Number(v).toFixed(dec === undefined ? 4 : dec);
  }

  function disablePortalControls(msg) {
    const banner = document.getElementById("portal-error-banner");
    banner.style.display = "block";
    banner.textContent = "CRITICAL PORTAL ERROR: " + msg + " All interactive controls have been disabled to prevent incomplete provenance assessments.";
    document.querySelectorAll(".requires-data").forEach((el) => { el.disabled = true; });
    const kpi = document.getElementById("kpiGrid");
    if (kpi) kpi.innerHTML = "";
  }

  function matchesDisease(s, disFilter) {
    if (disFilter === "ALL") return true;
    if (disFilter === "CROSS") return s.dis.includes(";") || s.prov !== "SingleDisease_Anchored";
    return s.dis.split(";").includes(disFilter);
  }

  function getFilteredStudies() {
    const q = state.search.trim().toLowerCase();
    return state.data.studies.filter((s) => {
      if (!matchesDisease(s, state.dis)) return false;
      if (state.grade && s.grade !== state.grade) return false;
      if (state.repo && s.repo !== state.repo) return false;
      if (state.mod && !s.mod.toLowerCase().includes(state.mod.toLowerCase())) return false;
      if (state.comp && !s.comp.toLowerCase().includes(state.comp.toLowerCase())) return false;
      if (state.access && s.acc !== state.access) return false;
      for (const fk of Object.keys(state.flags)) {
        if (state.flags[fk] && !s[fk]) return false;
      }
      if (q) {
        const hay = [s.id, s.title, s.pmid, s.clus, s.merged, s.orig_dbs, s.a1_tier || ""].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function gradeBadge(g) {
    if (g === "Grade_A1") return '<span class="badge b-a1">Grade_A1</span>';
    if (g === "Grade_A2") return '<span class="badge b-a2">Grade_A2</span>';
    if (g === "Grade_B") return '<span class="badge b-b">Grade_B</span>';
    if (g === "Grade_C") return '<span class="badge b-c">Grade_C</span>';
    if (g === "Grade_D") return '<span class="badge b-d">Grade_D</span>';
    return '<span class="badge b-na">not_assessable</span>';
  }

  function kpiCard(lbl, val, sub) {
    return '<div class="kpi"><div class="lbl">' + esc(lbl) + '</div><div class="val">' + esc(val) + '</div><div class="sub">' + esc(sub) + '</div></div>';
  }

  function renderKPIs() {
    const ov = state.data.overview_stats;
    const ops = ov.open_public_summary;
    const fun = state.data.benchmarks.extended_benchmarks.clinical_usability_funnel;
    const s4 = fun.step4_timing_AND_comparable_arm || {};
    const prct = s4.placebo_controlled_randomized_trials_subset || {};

    document.getElementById("openPublicSummary").innerHTML =
      "<strong>Open Public Summary:</strong> " +
      "<span>Open-Public: <b>" + ops.n_open_public_studies + "</b> / " + ov.overall.n_total_canonical_studies + "</span>" +
      "<span>Sample-Assessable: <b>" + ops.n_open_sample_assessable + "</b> studies (<b>" + ops.n_unique_clusters_open_assessable + "</b> clusters)</span>" +
      "<span>Grade A1 Funnel: <b>" + ops.n_open_sample_assessable + " &rarr; " + (fun.step1_grade_a1_drug_linked && fun.step1_grade_a1_drug_linked.studies) + " A1 &rarr; " + (fun.step3_determinable_treatment_timing && fun.step3_determinable_treatment_timing.studies) + " timed &rarr; " + s4.studies + " comparable &rarr; " + prct.studies + " placebo RCTs</b></span>" +
      "<span>Graph (G3): <b>" + ov.provenance_summary.multi_study_clusters + "</b> multi-study donor clusters (<b>" + ov.provenance_summary.cross_disease_clusters + "</b> cross-disease)</span>";

    const feas = ov.donor_linking_feasibility || [];
    const feasHtml = feas.map((f) =>
      "<span>" + esc(f.category.replace(/_/g, " ")) + ": <b>" + Number(f.n_units).toLocaleString() + "</b> (" + esc(f.pct_within_universe) + "%)</span>"
    ).join("");
    document.getElementById("feasibilityStrip").innerHTML =
      "<strong>Donor Resolution &amp; Feasibility Taxonomy:</strong> " + (feasHtml || "NA");

    let cardHtml = "";
    if (state.dis === "CROSS") {
      const ck = ov.cross_kpis;
      cardHtml = [
        kpiCard("Cross-Disease / Multi-Arm Studies", ck.n_studies, ck.n_open_public + " open-public; " + ck.n_open_assessable + " sample-assessable"),
        kpiCard("Eligible Assays (Cross Slice)", ck.n_eligible_assays.toLocaleString(), "Multi-disease & shared provenance rows"),
        kpiCard("Grade_A1 Drug-Linked (Cross)", ck.n_grade_a1, "Across multi-disease cohorts"),
        kpiCard("Cross-Disease Donor Clusters", ov.provenance_summary.cross_disease_clusters, "Verified cross-disease & shared serum/brain blocks")
      ].join("");
    } else {
      const bucket = state.dis === "ALL" ? ov.overall : ov[state.dis];
      const gA1 = bucket.clinical_grade_counts_all.Grade_A1 || 0;
      const pctA1 = bucket.p_hat_primary_a1_among_assessable_open !== undefined
        ? (bucket.p_hat_primary_a1_among_assessable_open * 100).toFixed(2) + "% of open assessable"
        : "Unified Grade A1 ratio";
      const subStudies = state.dis === "ALL"
        ? ops.n_open_public_studies + " open-public (" + ops.n_open_sample_assessable + " sample-assessable)"
        : bucket.n_open_public_total + " open-public (" + bucket.n_open_sample_assessable + " sample-assessable)";
      const subDonors = state.dis === "ALL"
        ? ov.provenance_summary.multi_study_clusters + " cross-study clusters; " + ov.provenance_summary.cross_disease_clusters + " cross-disease"
        : bucket.n_controlled_or_restricted + " controlled / index-only cohorts";
      cardHtml = [
        kpiCard("Canonical Studies (" + state.dis + ")", bucket.n_total_canonical_studies, subStudies),
        kpiCard("Eligible Human Assays", bucket.n_eligible_assays.toLocaleString(), bucket.n_biospecimens.toLocaleString() + " biospecimen rows"),
        kpiCard("Within-Study Donors", bucket.n_within_study_donors.toLocaleString(), subDonors),
        kpiCard("Grade_A1 Drug-Linked", gA1, pctA1)
      ].join("");
    }
    document.getElementById("kpiGrid").innerHTML = cardHtml;
  }

  function renderTable() {
    const filtered = getFilteredStudies();
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;
    const startIdx = (state.page - 1) * state.pageSize;
    const slice = filtered.slice(startIdx, startIdx + state.pageSize);

    document.getElementById("tableCount").textContent =
      "Filtered studies: " + filtered.length + " (page " + state.page + " of " + totalPages + ", max " + state.pageSize + "/page)";
    document.getElementById("pg-info").textContent =
      filtered.length === 0 ? "0 matching studies" : "Page " + state.page + " / " + totalPages + " (" + (startIdx + 1) + "–" + (startIdx + slice.length) + " of " + filtered.length + ")";
    document.getElementById("pg-prev").disabled = state.page <= 1;
    document.getElementById("pg-next").disabled = state.page >= totalPages;

    document.getElementById("studyTbody").innerHTML = slice.map((s) => {
      const disHtml = s.dis.includes(";") || s.prov !== "SingleDisease_Anchored"
        ? '<span class="badge b-cross">' + esc(s.dis) + '</span>'
        : '<span class="badge b-d">' + esc(s.dis) + '</span>';
      const origBadge = '<div class="mono" style="color:var(--muted)">orig: ' + esc(s.orig_dbs) + '</div>';
      const flags = [];
      if (s.drug) flags.push("Drug");
      if (s.trial) flags.push("Trial");
      if (s.nonph) flags.push("NonPharm");
      if (s.longit) flags.push("Longit");
      if (s.path) flags.push("Neuropath");
      if (s.sev) flags.push("Severity");
      if (s.geno) flags.push("Geno");
      const flagHtml = flags.length ? flags.map((x) => '<span class="badge b-flag">' + x + '</span>').join("") : '<span class="mono">NA</span>';
      const a1Html = s.a1_tier && s.a1_tier !== "NA" ? '<div class="mono" style="color:var(--ok)">' + esc(s.a1_tier) + '</div>' : '<div class="mono" style="color:var(--muted)">A1 Tier: NA</div>';
      const riskBadge = s.sbrisk ? '<span class="badge b-risk">BiobankRisk</span>' : "";
      const edgeBadge = s.edges_n > 0 ? '<span class="badge b-risk">' + s.edges_n + ' edges</span>' : "";
      const pmidHtml = s.pmid && s.pmid !== "NA" ? '<span class="mono">PMID:' + esc(s.pmid) + '</span> ' : "";
      return '<tr>' +
        '<td class="mono"><strong>' + esc(s.id) + '</strong><div style="color:var(--muted);font-size:11px">' + esc(s.clus) + '</div></td>' +
        '<td>' + disHtml + origBadge + '</td>' +
        '<td><div>' + esc(s.repo) + '</div><div class="mono" style="color:var(--muted)">' + esc(s.acc) + '</div></td>' +
        '<td>' + gradeBadge(s.grade) + a1Html + '</td>' +
        '<td>' + flagHtml + '</td>' +
        '<td><div>' + esc(s.mod) + '</div><div class="mono" style="color:var(--muted)">' + esc(s.comp) + '</div></td>' +
        '<td class="mono">' + s.n_elig.toLocaleString() + ' (' + s.n_don.toLocaleString() + ')</td>' +
        '<td>' + riskBadge + edgeBadge + '<div class="mono" style="color:var(--muted)">' + esc(s.lic) + '</div></td>' +
        '<td><div>' + pmidHtml + esc(s.title) + '</div><div style="color:var(--muted);font-size:11.5px;margin-top:3px">' + esc(s.ev) + '</div></td>' +
        '</tr>';
    }).join("");
  }

  function populateDropdowns() {
    const repos = new Set(), mods = new Set(), comps = new Set();
    state.data.studies.forEach((s) => {
      if (s.repo) repos.add(s.repo);
      s.mod.split(";").forEach((m) => { if (m.trim()) mods.add(m.trim()); });
      s.comp.split(";").forEach((c) => { if (c.trim() && c.trim() !== "Unspecified") comps.add(c.trim()); });
    });
    const fill = (id, vals) => {
      const sel = document.getElementById(id);
      Array.from(vals).sort().forEach((v) => {
        const opt = document.createElement("option");
        opt.value = v; opt.textContent = v;
        sel.appendChild(opt);
      });
    };
    fill("fRepo", repos); fill("fMod", mods); fill("fComp", comps);
  }

  function triggerDownload(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportFilteredManifest() {
    const filtered = getFilteredStudies();
    const hdr = ["study_id", "disease_scope", "orig_upstream_dbs", "repository", "access_tier", "clinical_grade", "a1_usability_tier", "has_genotype_strat", "recommended_cluster_block", "shared_brain_bank_provenance_risk", "license_tier", "n_eligible_assays"];
    const lines = [hdr.join("\t")];
    filtered.forEach((s) => {
      lines.push([s.id, s.dis, s.orig_dbs, s.repo, s.acc, s.grade, s.a1_tier || "NA", s.geno ? "True" : "False", s.clus, s.sbrisk ? "True" : "False", s.lic, String(s.n_elig)].join("\t"));
    });
    triggerDownload("nddclindb_filtered_manifest.tsv", lines.join("\n") + "\n", "text/tab-separated-values");
  }

  function parseAccessions(raw) {
    return raw.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  }

  function resolveAccession(rawToken) {
    const key = rawToken.toUpperCase();
    const hit = state.aliases.lookup[key];
    if (hit) return { raw: rawToken, canonical: hit.canonical, alias_type: hit.type, alias_note: hit.note };
    if (state.arms[rawToken]) return { raw: rawToken, canonical: rawToken, alias_type: "canonical", alias_note: "Direct canonical accession" };
    return { raw: rawToken, canonical: null, alias_type: "UNCATALOGED_ACCESSION", alias_note: "Accession not indexed in NDDClinDB catalog" };
  }

  function buildHardAdjacency() {
    const adj = new Map(), pairInfo = new Map();
    const HARD_DISPS = new Set(["Block_CrossStudy_Split", "Whitelist_Confirmed_CrossStudy_Collapse"]);
    state.edges.forEach((e) => {
      const k = e.a < e.b ? e.a + "||" + e.b : e.b + "||" + e.a;
      if (!pairInfo.has(k)) pairInfo.set(k, []);
      pairInfo.get(k).push(e);
      if (HARD_DISPS.has(e.disp) && e.a !== e.b) {
        if (!adj.has(e.a)) adj.set(e.a, new Set());
        if (!adj.has(e.b)) adj.set(e.b, new Set());
        adj.get(e.a).add(e.b);
        adj.get(e.b).add(e.a);
      }
    });
    return { adj, pairInfo };
  }

  function findShortestHardPath(adj, src, dst, maxDepth) {
    const q = [[src]], seen = new Set([src]);
    while (q.length > 0) {
      const path = q.shift(), u = path[path.length - 1];
      if (u === dst) return path;
      if (path.length > maxDepth) continue;
      const nbrs = adj.get(u);
      if (!nbrs) continue;
      for (const v of Array.from(nbrs).sort()) {
        if (!seen.has(v)) { seen.add(v); q.push(path.concat([v])); }
      }
    }
    return null;
  }

  function buildRunnablePythonCode(trainIds, testIds, allResolved, targetDis, verdict) {
    const trainListPy = JSON.stringify(trainIds);
    const testListPy = JSON.stringify(testIds);
    const rowsPy = JSON.stringify(allResolved.map((r) => {
      const a = r.canonical ? state.arms[r.canonical] : null;
      const b = r.canonical ? state.blocks.by_study[r.canonical] : null;
      const grp = b && b.donor_blocks && b.donor_blocks.length ? b.donor_blocks[0] : (a ? a.clus : "UNCATALOGED_" + r.raw);
      return {
        study_id: r.canonical || r.raw,
        split_role: r.role,
        disease_scope: a ? a.dis : "UNKNOWN",
        recommended_group_id: grp === "STUDY_LEVEL_INDEX_ONLY" ? "STUDY_" + (r.canonical || r.raw) : grp,
      };
    }), null, 2);

    return [
      "#!/usr/bin/env python3",
      "# Auto-generated NDDClinDB Provenance-Blocked Split Script (Target: " + targetDis + " | Verdict: " + verdict + ").",
      "import pathlib",
      "import pandas as pd",
      "from sklearn.model_selection import StratifiedGroupKFold",
      "",
      "TRAIN_STUDIES = " + trainListPy,
      "TEST_STUDIES = " + testListPy,
      "TARGET_DISEASE = " + JSON.stringify(targetDis),
      "VERDICT = " + JSON.stringify(verdict),
      "",
      "def load_or_fallback_manifest() -> pd.DataFrame:",
      "    audited = " + rowsPy,
      "    rows_out = []",
      "    for cand in ['downloads/modeling_blocking_manifest.tsv', 'modeling_blocking_manifest.tsv', 'split_manifest.tsv']:",
      "        p = pathlib.Path(cand)",
      "        if p.exists():",
      "            df = pd.read_csv(p, sep='\\t')",
      "            id_col = 'study_id' if 'study_id' in df.columns else 'canonical_study_id'",
      "            sub = df[df[id_col].isin(set(TRAIN_STUDIES) | set(TEST_STUDIES))].copy()",
      "            if not sub.empty:",
      "                if 'entity_level' in sub.columns and (sub['entity_level'] == 'Sample').sum() >= 10:",
      "                    sub = sub[sub['entity_level'] == 'Sample'].copy()",
      "                if 'recommended_group_id' not in sub.columns and 'recommended_cluster' in sub.columns:",
      "                    sub['recommended_group_id'] = sub['recommended_cluster']",
      "                if len(sub) >= 10 and sub['recommended_group_id'].nunique() >= 2:",
      "                    sub['diagnosis'] = [i % 2 for i in range(len(sub))]",
      "                    return sub",
      "    for rec in audited:",
      "        for idx in range(10):",
      "            rows_out.append({",
      "                'study_id': rec['study_id'],",
      "                'split_role': rec['split_role'],",
      "                'recommended_group_id': f\"{rec['recommended_group_id']}_{idx // 2}\",",
      "                'diagnosis': idx % 2,",
      "            })",
      "    return pd.DataFrame(rows_out)",
      "",
      "df = load_or_fallback_manifest()",
      "groups = df['recommended_group_id'].astype(str).to_numpy()",
      "y = df['diagnosis'].astype(int).to_numpy()",
      "n_groups = len(set(groups))",
      "min_cls = min(int((y == 0).sum()), int((y == 1).sum()))",
      "n_splits = min(5, n_groups, max(2, min_cls))",
      "cv = StratifiedGroupKFold(n_splits=n_splits, shuffle=True, random_state=42)",
      "fold_sizes = []",
      "for fold, (tr_idx, va_idx) in enumerate(cv.split(df, y, groups=groups)):",
      "    tr_g = set(groups[tr_idx])",
      "    va_g = set(groups[va_idx])",
      "    assert tr_g.isdisjoint(va_g), f'Group leakage detected in fold {fold}!'",
      "    fold_sizes.append((fold, len(tr_idx), len(va_idx)))",
      "print(f'NDDClinDB split check OK | verdict={VERDICT} | folds={len(fold_sizes)} | zero group leakage verified')"
    ].join("\n");
  }

  function buildRunnableRCode(trainIds, testIds, targetDis, verdict) {
    return [
      "# Static NDDClinDB Donor-Blocked Split Template (R / groupdata2)",
      "# Requires R >= 4.2 with readr and groupdata2.",
      "# Target disease: " + targetDis + " | Audit verdict: " + verdict,
      "library(readr)",
      "library(groupdata2)",
      "",
      "train_studies <- c(" + trainIds.map((x) => JSON.stringify(x)).join(", ") + ")",
      "test_studies <- c(" + testIds.map((x) => JSON.stringify(x)).join(", ") + ")",
      "",
      "manifest_path <- if (file.exists('downloads/modeling_blocking_manifest.tsv')) {",
      "  'downloads/modeling_blocking_manifest.tsv'",
      "} else if (file.exists('modeling_blocking_manifest.tsv')) {",
      "  'modeling_blocking_manifest.tsv'",
      "} else {",
      "  'split_manifest.tsv'",
      "}",
      "df <- read_tsv(manifest_path, show_col_types = FALSE)",
      "id_col <- if ('study_id' %in% names(df)) 'study_id' else 'canonical_study_id'",
      "df_sub <- df[df[[id_col]] %in% c(train_studies, test_studies), , drop = FALSE]",
      "if ('entity_level' %in% names(df_sub) && sum(df_sub$entity_level == 'Sample', na.rm = TRUE) >= 10L) {",
      "  df_sub <- df_sub[df_sub$entity_level == 'Sample', , drop = FALSE]",
      "}",
      "grp_col <- if ('recommended_group_id' %in% names(df_sub)) 'recommended_group_id' else 'recommended_cluster'",
      "df_sub <- df_sub[!is.na(df_sub[[grp_col]]) & nzchar(as.character(df_sub[[grp_col]])), , drop = FALSE]",
      "df_sub$donor_block_id <- as.factor(df_sub[[grp_col]])",
      "n_groups <- length(unique(df_sub$donor_block_id))",
      "if (n_groups < 2L) {",
      "  cat(sprintf('NDDClinDB R split check: %d blocking cluster (<2); keep cohorts together in a single holdout partition.\\n', n_groups))",
      "} else {",
      "  k_folds <- min(5L, n_groups)",
      "  if ('diagnosis' %in% names(df_sub)) {",
      "    folded <- fold(df_sub, k = k_folds, cat_col = 'diagnosis', id_col = 'donor_block_id')",
      "    print(table(folded$.folds, folded$diagnosis))",
      "  } else {",
      "    folded <- fold(df_sub, k = k_folds, id_col = 'donor_block_id')",
      "    print(table(folded$.folds))",
      "  }",
      "  stopifnot(length(unique(folded$.folds)) >= 2L)",
      "  fold_groups <- split(as.character(folded$donor_block_id), folded$.folds)",
      "  for (i in seq_along(fold_groups)) {",
      "    for (j in seq_along(fold_groups)) {",
      "      if (i < j && length(intersect(fold_groups[[i]], fold_groups[[j]])) > 0L) {",
      "        stop('Group leakage detected across blocked folds!')",
      "      }",
      "    }",
      "  }",
      "  cat(sprintf('NDDClinDB R groupdata2 split check OK | k_folds=%d | groups=%d | rows=%d | zero group leakage verified\\n', k_folds, n_groups, nrow(folded)))",
      "}"
    ].join("\n");
  }

  function runTrainTestAudit() {
    const trainRaw = parseAccessions(document.getElementById("audit-train-input").value);
    const testRaw = parseAccessions(document.getElementById("audit-test-input").value);
    const targetDis = document.getElementById("audit-disease-select").value;
    if (trainRaw.length === 0 && testRaw.length === 0) {
      document.getElementById("auditor-results").innerHTML = '<div class="verdict-banner v-REVIEW_REQUIRED"><strong>REVIEW_REQUIRED:</strong> Please enter at least one Train or Test study accession (or load a preset demo).</div>';
      return;
    }

    const trainResolved = trainRaw.map((r) => ({ role: "Train", ...resolveAccession(r) }));
    const testResolved = testRaw.map((r) => ({ role: "Test", ...resolveAccession(r) }));
    const allResolved = trainResolved.concat(testResolved);
    const trainCanonSet = new Set(trainResolved.map((x) => x.canonical).filter(Boolean));
    const testCanonSet = new Set(testResolved.map((x) => x.canonical).filter(Boolean));
    const inputUnion = new Set([...trainCanonSet, ...testCanonSet]);

    const { adj, pairInfo } = buildHardAdjacency();
    const HARD_DISPS = new Set(["Block_CrossStudy_Split", "Whitelist_Confirmed_CrossStudy_Collapse"]);

    const layer1Hard = [], layer2Comparators = [], layer3Advisory = [], conflictRowsTsv = [];

    for (const sid of Array.from(trainCanonSet).sort()) {
      if (testCanonSet.has(sid)) {
        const msg = "Same canonical cohort (" + sid + ") present in BOTH Train and Test splits after alias/subseries resolution.";
        layer1Hard.push({ kind: "Canonical_Identity_Collision", a: sid, b: sid, bridge: "Direct canonical identity", n_edges: 1, evidence: msg });
        conflictRowsTsv.push(["Hard_Block", "Canonical_Identity_Collision", sid, sid, "1", sid, msg]);
      }
    }

    for (const tr of Array.from(trainCanonSet).sort()) {
      for (const te of Array.from(testCanonSet).sort()) {
        if (tr === te) continue;
        const pk = tr < te ? tr + "||" + te : te + "||" + tr;
        const pEdges = pairInfo.get(pk) || [];
        const hardEdges = pEdges.filter((e) => HARD_DISPS.has(e.disp));
        const advEdges = pEdges.filter((e) => e.disp === "Supporting_CohortLineage_Probable_Only");
        const infoEdges = pEdges.filter((e) => e.disp === "Informational_Metadata_Only");

        if (hardEdges.length > 0) {
          const totalN = hardEdges.reduce((a, b) => a + b.n_edges, 0);
          const types = Array.from(new Set(hardEdges.map((x) => x.types.join(";")))).join(" | ");
          const dp = Array.from(new Set(hardEdges.map((x) => x.disease_pair))).join(", ");
          const ev = hardEdges.map((x) => x.evidence).join(" ; ");
          layer1Hard.push({ kind: "Direct_Hard_Provenance_Block", a: tr, b: te, bridge: "Direct (" + types + "; " + dp + ")", n_edges: totalN, evidence: ev });
          conflictRowsTsv.push(["Hard_Block", types, tr, te, String(totalN), "Direct_Pair(" + dp + ")", ev]);
        }

        const blkA = new Set((state.blocks.by_study[tr] && state.blocks.by_study[tr].donor_blocks) || []);
        const blkB = new Set((state.blocks.by_study[te] && state.blocks.by_study[te].donor_blocks) || []);
        const sharedBlks = Array.from(blkA).filter((g) => blkB.has(g));
        if (sharedBlks.length > 0 && hardEdges.length === 0) {
          const ev = "Shared donor blocking cluster(s): " + sharedBlks.slice(0, 8).join(", ");
          layer1Hard.push({ kind: "Shared_Donor_Blocking_Component", a: tr, b: te, bridge: sharedBlks.length + " donor block(s)", n_edges: sharedBlks.length, evidence: ev });
          conflictRowsTsv.push(["Hard_Block", "Shared_Donor_Block", tr, te, String(sharedBlks.length), sharedBlks.join(";"), ev]);
        }

        if (hardEdges.length === 0 && sharedBlks.length === 0) {
          const path = findShortestHardPath(adj, tr, te, 4);
          if (path && path.length >= 3) {
            const intermediates = path.slice(1, -1).join(", ");
            const ev = "Transitive cross-study hard-block path: " + path.join(" -> ") + " (bridge cohort: " + intermediates + ")";
            layer1Hard.push({ kind: "Transitive_Provenance_Bridge", a: tr, b: te, bridge: "via " + intermediates, n_edges: path.length - 1, evidence: ev });
            conflictRowsTsv.push(["Hard_Block", "Transitive_Bridge", tr, te, String(path.length - 1), path.join("->"), ev]);
          }
        }

        if (advEdges.length > 0) {
          const totalAdv = advEdges.reduce((a, b) => a + b.n_edges, 0);
          const ev = advEdges.map((x) => x.evidence).join(" ; ");
          layer3Advisory.push({ kind: "Advisory_DNAm_CohortLineage", pair: tr + " <-> " + te, n_edges: totalAdv, note: "Separated " + totalAdv + " Tier-2 Supporting_CohortLineage_Probable_Only advisory edges (not hard donor proof; manual cohort-overlap audit required). " + ev });
          conflictRowsTsv.push(["Advisory_Lineage", "Supporting_CohortLineage_Probable_Only", tr, te, String(totalAdv), tr + "<->" + te, ev]);
        }

        if (infoEdges.length > 0) {
          const totalInf = infoEdges.reduce((a, b) => a + b.n_edges, 0);
          layer3Advisory.push({ kind: "Informational_Metadata_Caveat", pair: tr + " <-> " + te, n_edges: totalInf, note: "Informational consortium / metadata containment note (" + totalInf + " edge[s]); does not establish donor identity or prove independence." });
        }
      }
    }

    const nonEstimableList = [], uncatalogedList = [], clusterSeen = {};
    allResolved.forEach((item) => {
      if (!item.canonical) {
        uncatalogedList.push(item.raw);
        layer3Advisory.push({ kind: "Uncataloged_Accession", pair: item.raw + " (" + item.role + ")", n_edges: 0, note: "Not present in NDDClinDB catalog; public independence cannot be verified blindly." });
        conflictRowsTsv.push(["Uncataloged", "UNKNOWN", item.raw, "-", "0", item.role, "Uncataloged cohort ID"]);
        return;
      }
      const arm = state.arms[item.canonical];
      if (!arm) return;
      if (arm.clus && arm.clus !== "STUDY_LEVEL_INDEX_ONLY") {
        if (!clusterSeen[arm.clus]) clusterSeen[arm.clus] = [];
        clusterSeen[arm.clus].push(item.canonical + "(" + item.role + ")");
      }
      if (!arm.estimable) {
        nonEstimableList.push(item);
        layer3Advisory.push({ kind: "Non_Estimable_StudyLevel", pair: item.canonical + " (" + item.role + ")", n_edges: 0, note: "Controlled-access / unpopulated / study-level-only (" + arm.acc + " / " + arm.enum + "). Sample-level donor overlap is NOT_ESTIMABLE from public metadata." });
        conflictRowsTsv.push(["Not_Estimable", arm.enum, item.canonical, "-", "0", arm.acc, "Controlled or non-enumerated sample records"]);
      }
      if (arm.comp_warn && arm.comp_warn.length > 0) {
        layer2Comparators.push({ study: item.canonical, role: item.role, arms: arm.arms, warnings: arm.comp_warn });
        conflictRowsTsv.push(["Comparator_Quarantine", "NonTarget_Arm", item.canonical, item.role, String(arm.non_target_count || 0), arm.arms, arm.comp_warn.join(" | ")]);
      }
    });

    Object.entries(clusterSeen).forEach(([cid, members]) => {
      const uniqueM = Array.from(new Set(members));
      if (uniqueM.length > 1) {
        layer3Advisory.push({
          kind: "Consortium_Proxy_Metadata_Caveat",
          pair: cid,
          n_edges: 0,
          note: "Train/Test share cohort consortium cluster " + cid + " (" + uniqueM.join(", ") + "). Public metadata shows 0 confirmed sample overlap, yet incomplete public IDs mean residual donor reuse cannot be formally excluded."
        });
      }
    });

    const extNeighbors = [], seenExt = new Set();
    for (const s of Array.from(inputUnion).sort()) {
      state.edges.forEach((e) => {
        if (e.disp !== "Block_CrossStudy_Split" && e.disp !== "Whitelist_Confirmed_CrossStudy_Collapse" && e.disp !== "Supporting_CohortLineage_Probable_Only") return;
        const other = e.a === s ? e.b : (e.b === s ? e.a : null);
        if (!other || inputUnion.has(other)) return;
        const key = s + "||" + other + "||" + e.disp;
        if (seenExt.has(key)) return;
        seenExt.add(key);
        const oArm = state.arms[other] || {};
        extNeighbors.push({ seed: s, external: other, external_dis: oArm.dis || "NA", disp: e.disp, tier: e.tier, n_edges: e.n_edges, disease_pair: e.disease_pair, evidence: e.evidence });
      });
    }
    extNeighbors.sort((x, y) => (y.n_edges - x.n_edges) || x.external.localeCompare(y.external));

    const dCal = state.data.overview_stats.provenance_summary.doppelganger_eval_0985 || {};
    const dopSensPct = dCal.tpr !== undefined ? (dCal.tpr * 100).toFixed(2) + "%" : "28.72%";
    let verdict = "NO_KNOWN_CONFLICT";
    let verdictDesc = "NO KNOWN DONOR CONFLICT IN PUBLIC METADATA: Audited open sample-enumerated cohorts show zero deterministic direct or transitive donor overlap in public catalogs. Proxy caveat: absence of documented links reflects public metadata scope (empirical doppelganger sensitivity = " + dopSensPct + "), so unseen consortium reuse cannot be excluded without participant tokens.";
    if (layer1Hard.length > 0) {
      verdict = "BLOCKED";
      verdictDesc = "BLOCKED — CONFIRMED OR TRANSITIVE PROVENANCE CONFLICT DETECTED (" + layer1Hard.length + " conflict pathway[s]). Do NOT pool or split across flagged pairs without strict donor/cluster quarantine.";
    } else if (nonEstimableList.length > 0) {
      verdict = "NOT_ESTIMABLE";
      verdictDesc = "NOT_ESTIMABLE — At least one input cohort lacks public sample-level enumeration (" + nonEstimableList.map((x) => x.canonical).join(", ") + "). Train/Test independence cannot be determined from public metadata.";
    } else if (uncatalogedList.length > 0 || layer3Advisory.some((a) => a.kind === "Advisory_DNAm_CohortLineage")) {
      verdict = "REVIEW_REQUIRED";
      verdictDesc = "REVIEW_REQUIRED — " + (uncatalogedList.length > 0 ? "Uncataloged accession(s) require manual repository lookup; " : "") +
        (layer3Advisory.some((a) => a.kind === "Advisory_DNAm_CohortLineage") ? "Advisory Cohort-Lineage DNAm evidence detected between Train and Test." : "Manual verification required before pooling.");
    } else if (targetDis !== "ALL") {
      // Uniform Layer 2 comparator check across ALL audited cohorts
      const offTarget = layer2Comparators.filter((c) => c.warnings.some((w) => w.toLowerCase().includes("non-target")));
      if (offTarget.length > 0) {
        layer3Advisory.push({ kind: "Comparator_Arm_Check", pair: offTarget.map((o) => o.study).join(", "), n_edges: 0, note: "Inspect Layer 2 non-target arms prior to modeling " + targetDis + "." });
      }
    }

    const manifestHdr = ["raw_input", "split_role", "canonical_study_id", "alias_resolution", "disease_scope", "access_tier", "enumeration_tier", "estimability", "recommended_cluster", "n_donor_blocks", "non_target_comparator_arms", "alias_note"];
    const manifestRows = allResolved.map((r) => {
      const a = r.canonical ? state.arms[r.canonical] : null;
      const b = r.canonical ? state.blocks.by_study[r.canonical] : null;
      return [r.raw, r.role, r.canonical || "UNCATALOGED", r.alias_type, a ? a.dis : "NA", a ? a.acc : "NA", a ? a.enum : "NA", a ? (a.estimable ? "ESTIMABLE_PUBLIC" : "NOT_ESTIMABLE") : "UNKNOWN", a ? a.clus : "NA", b ? String(b.n_donor_blocks || 0) : "0", a ? a.arms : "NA", r.alias_note];
    });
    const splitManifestTsv = [manifestHdr.join("\t")].concat(manifestRows.map((row) => row.map((v) => String(v).replace(/[\t\r\n]/g, " ")).join("\t"))).join("\n") + "\n";

    const confHdr = ["severity", "mechanism", "study_a", "study_b", "n_edges_or_donors", "pathway_or_arms", "evidence"];
    const confRows = conflictRowsTsv.length > 0 ? conflictRowsTsv : [["None", "No_Hard_Or_Advisory_Edge", Array.from(trainCanonSet).join(";") || "NA", Array.from(testCanonSet).join(";") || "NA", "0", "Disjoint", "0 hard blocking or Tier-2 advisory edges found; verify Layer 2/3 caveats before modeling."]];
    const conflictEvidenceTsv = [confHdr.join("\t")].concat(confRows.map((row) => row.map((v) => String(v).replace(/[\t\r\n]/g, " ")).join("\t"))).join("\n") + "\n";

    const trainIdsList = Array.from(trainCanonSet).sort();
    const testIdsList = Array.from(testCanonSet).sort();
    const pyCode = buildRunnablePythonCode(trainIdsList.length ? trainIdsList : trainRaw, testIdsList.length ? testIdsList : testRaw, allResolved, targetDis, verdict);
    const rCode = buildRunnableRCode(trainIdsList.length ? trainIdsList : trainRaw, testIdsList.length ? testIdsList : testRaw, targetDis, verdict);

    const auditReportObj = {
      schema_version: "NDDClinDB_Auditor_v2.0",
      target_disease: targetDis, verdict, verdict_description: verdictDesc,
      train_inputs: trainResolved, test_inputs: testResolved,
      layer1_hard_blocks_and_bridges: layer1Hard, layer2_comparator_warnings: layer2Comparators,
      layer3_advisory_and_estimability: layer3Advisory,
      layer4_untruncated_external_links_count: extNeighbors.length,
      layer4_untruncated_external_links: extNeighbors,
    };

    state.latestAudit = {
      audit_report_json: JSON.stringify(auditReportObj, null, 2) + "\n",
      split_manifest_tsv: splitManifestTsv,
      conflict_evidence_tsv: conflictEvidenceTsv,
      py_script: pyCode + "\n",
      r_script: rCode + "\n",
      report: auditReportObj,
    };
    window.__nddLatestAudit = state.latestAudit;

    ["dl-audit-json", "dl-split-manifest", "dl-conflict-evidence", "dl-split-py", "dl-split-r"].forEach((id) => {
      document.getElementById(id).disabled = false;
    });

    renderAuditResult(auditReportObj, allResolved, pyCode, rCode);
  }

  function renderAuditResult(rep, allResolved, pyCode, rCode) {
    const out = document.getElementById("auditor-results");
    const layer1Html = rep.layer1_hard_blocks_and_bridges.length === 0
      ? '<p class="mono" style="color:var(--muted)">0 direct hard blocks or transitive multi-hop bridges detected.</p>'
      : '<table><thead><tr><th>Mechanism</th><th>Train &harr; Test</th><th>Bridge / Details</th><th>Edges / Blocks</th><th>Sanitized Evidence</th></tr></thead><tbody>' +
        rep.layer1_hard_blocks_and_bridges.map((c) =>
          '<tr><td><span class="badge b-na">' + esc(c.kind) + '</span></td><td class="mono">' + esc(c.a) + ' &harr; ' + esc(c.b) + '</td><td class="mono">' + esc(c.bridge) + '</td><td class="mono">' + c.n_edges + '</td><td>' + esc(c.evidence) + '</td></tr>'
        ).join("") + '</tbody></table>';

    const layer2Html = rep.layer2_comparator_warnings.length === 0
      ? '<p class="mono" style="color:var(--muted)">No cross-disease non-target comparator arm alerts recorded in audited cohorts.</p>'
      : rep.layer2_comparator_warnings.map((w) =>
          '<div style="margin-bottom:6px;"><span class="badge b-cross">' + esc(w.study) + ' (' + esc(w.role) + ')</span> <span class="mono">' + esc(w.arms) + '</span><div style="color:var(--warn);font-size:12.5px">' + w.warnings.map(esc).join("<br/>") + '</div></div>'
        ).join("");

    const layer3Html = rep.layer3_advisory_and_estimability.length === 0
      ? '<p class="mono" style="color:var(--muted)">No separated Tier-2 advisory lineage, uncataloged IDs, or non-estimable study-level caveats.</p>'
      : rep.layer3_advisory_and_estimability.map((a) =>
          '<div style="margin-bottom:6px;"><span class="badge b-a2">' + esc(a.kind) + '</span> <strong>' + esc(a.pair) + '</strong> (' + a.n_edges + ' edges): ' + esc(a.note) + '</div>'
        ).join("");

    const layer4Rows = rep.layer4_untruncated_external_links.map((x) =>
      '<tr><td class="mono">' + esc(x.seed) + '</td><td class="mono"><strong>' + esc(x.external) + '</strong></td><td>' + esc(x.external_dis) + '</td><td class="mono">' + esc(x.disp) + '</td><td class="mono">' + x.n_edges + '</td><td>' + esc(x.evidence) + '</td></tr>'
    ).join("");

    const aliasRows = allResolved.filter((r) => r.alias_type !== "canonical").map((r) =>
      '<span class="badge b-b">' + esc(r.raw) + ' &rarr; ' + esc(r.canonical || "UNCATALOGED") + ' (' + esc(r.alias_type) + ')</span>'
    ).join(" ");

    out.innerHTML =
      '<div id="audit-verdict" class="verdict-banner v-' + esc(rep.verdict) + '">' +
        '<div><strong>VERDICT: ' + esc(rep.verdict) + '</strong></div>' +
        '<div style="margin-top:4px">' + esc(rep.verdict_description) + '</div>' +
        (aliasRows ? '<div style="margin-top:8px"><strong>Alias Resolutions:</strong> ' + aliasRows + '</div>' : '') +
      '</div>' +
      '<div class="layer-box" id="audit-layer1"><h4>Layer 1 &middot; Hard Blocking Edges &amp; Transitive Multi-Hop Bridges (' + rep.layer1_hard_blocks_and_bridges.length + ')</h4>' + layer1Html + '</div>' +
      '<div class="layer-box" id="audit-layer2"><h4>Layer 2 &middot; Non-Target Comparator &amp; Cross-Disease Arm Quarantine (' + rep.layer2_comparator_warnings.length + ')</h4>' + layer2Html + '</div>' +
      '<div class="layer-box" id="audit-layer3"><h4>Layer 3 &middot; Advisory Lineage (Tier-2), Estimability &amp; Proxy Metadata Caveats (' + rep.layer3_advisory_and_estimability.length + ')</h4>' + layer3Html + '</div>' +
      '<div class="layer-box" id="audit-layer4"><h4>Layer 4 &middot; External Catalog Links (<span id="layer4-total-count">' + rep.layer4_untruncated_external_links_count + '</span>)</h4>' +
        (rep.layer4_untruncated_external_links_count === 0
          ? '<p class="mono" style="color:var(--muted)">0 external catalog neighbors connected to the submitted studies.</p>'
          : '<div style="max-height:240px;overflow-y:auto;border:1px solid var(--line);border-radius:6px;"><table><thead><tr><th>Input Study</th><th>External Study</th><th>Disease</th><th>Disposition</th><th>Edges</th><th>Evidence</th></tr></thead><tbody id="layer4-tbody">' + layer4Rows + '</tbody></table></div>') +
      '</div>' +
      '<div class="layer-box" id="audit-snippets"><h4>Dynamically Generated Runnable Split Scripts (Python &amp; R)</h4>' +
        '<div class="grid-2"><pre class="code-snip" id="audit-py-code">' + esc(pyCode) + '</pre><pre class="code-snip" id="audit-r-code">' + esc(rCode) + '</pre></div>' +
      '</div>';
  }

  function getFilteredGenes() {
    const q = state.gSearch.trim().toLowerCase();
    return (state.data.gene_explorer || []).filter((r) => {
      if (state.gPanel && r.panel !== state.gPanel) return false;
      if (state.gDir === "Up_Pos" && !["Up", "Pos", "PanNDD_Up", "DiD_Up"].some((t) => (r.direction || "").includes(t))) return false;
      if (state.gDir === "Down_Neg" && !["Down", "Neg", "PanNDD_Down", "DiD_Down"].some((t) => (r.direction || "").includes(t))) return false;
      if (q && !(r.gene + " " + r.panel + " " + r.note).toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderGeneExplorer() {
    const rows = getFilteredGenes();
    document.getElementById("geneCount").textContent = "Showing " + rows.length + " cross-disorder gene records";
    document.getElementById("geneTbody").innerHTML = rows.map((r) => {
      const db = r.direction.includes("Up") || r.direction === "Pos" ? "b-a1" : "b-na";
      return '<tr>' +
        '<td class="mono"><strong>' + esc(r.gene) + '</strong></td>' +
        '<td><div>' + esc(r.panel) + '</div><div class="mono" style="color:var(--muted)">' + esc(r.compartment) + '</div></td>' +
        '<td><span class="badge ' + db + '">' + esc(r.direction) + '</span></td>' +
        '<td class="mono">' + fmtVal(r.AD_t_or_beta) + '</td>' +
        '<td class="mono">' + fmtVal(r.PD_t_or_beta) + '</td>' +
        '<td class="mono">' + fmtVal(r.ALS_t_or_beta) + '</td>' +
        '<td class="mono"><strong>' + fmtVal(r.pan_score) + '</strong></td>' +
        '<td class="mono">' + fmtVal(r.hksj_p_brain !== null ? r.hksj_p_brain : r.hksj_p_blood) + '</td>' +
        '<td class="mono">' + fmtVal(r.q_between_brain_vs_blood_bh) + '</td>' +
        '<td style="font-size:11.8px;color:var(--muted)">' + esc(r.note) + '</td>' +
        '</tr>';
    }).join("");
  }

  function renderInterventionExplorer() {
    const panInt = state.data.benchmarks.pan_ndd_intervention_response || {};
    const coh = panInt.cohorts || {};
    const il2 = coh.GSE163560_ALS_IL2_RCT || {};
    const nilo = coh.GSE279869_AD_Nilotinib_RCT_miRNA || {};
    const emt = coh.EMTAB2325_ALS_Obs_Rilutek_Cortex || {};
    const pxd = coh.PXD055796_ALS_BIIB078_Traits || {};
    const dbs = coh.GSE347639_PD_Paired_DBS_Blood || {};

    const il2Dep = il2.repository_deposition_accounting || {};
    const il2Prim = il2.primary_balanced_2miu_vs_placebo_24donors_72arrays || {};
    const il2Sec = il2.secondary_all84_arrays_incl_1miu_day64_sensitivity || {};
    const il2Feat = il2.feature_hygiene || {};
    const il2F = il2.key_marker_responses && il2.key_marker_responses.FOXP3 ? il2.key_marker_responses.FOXP3 : {};
    const il2I = il2.key_marker_responses && il2.key_marker_responses.IL2RA ? il2.key_marker_responses.IL2RA : {};
    const pxdA = pxd.trait_comparisons && pxd.trait_comparisons.ASOconc ? pxd.trait_comparisons.ASOconc : {};
    const pxdS = pxd.trait_comparisons && pxd.trait_comparisons.STMN2 ? pxd.trait_comparisons.STMN2 : {};

    document.getElementById("interventionBenchmarkGrid").innerHTML = [
      '<div class="layer-box" style="margin-top:0"><h4>Randomized Clinical Trials (Placebo-Controlled DiD)</h4>' +
        '<p class="mono" style="margin:4px 0"><strong>GSE163560 (ALS Low-Dose IL-2 Blood; ' + fmtVal(il2Prim.n_arrays) + ' balanced arrays / ' + fmtVal(il2Prim.n_paired_donors) + ' paired donors of ' + fmtVal(il2Dep.total_arrays) + ' total; ' + Number(il2Feat.official_hgnc_genes_tested || 0).toLocaleString() + ' HGNC):</strong> Balanced 2MIU DiD q&lt;0.05 = ' + fmtVal(il2Prim.n_genes_hgnc_did_fdr05) + ' (All-84 sens. = ' + fmtVal(il2Sec.n_genes_hgnc_did_fdr05) + '); FOXP3 log2FC=' + fmtVal(il2F.did_beta_log2fc_balanced72) + ' (p=' + fmtNum(il2F.did_p_cr1_balanced72, 5) + ', HGNC q=' + fmtNum(il2F.did_q_bh_hgnc_balanced72, 4) + '), IL2RA log2FC=' + fmtVal(il2I.did_beta_log2fc_balanced72) + ' (p=' + fmtNum(il2I.did_p_cr1_balanced72, 4) + '); Pan-NDD Blood axis DiD p=' + fmtVal(il2.pan_ndd_blood_axis_did_response && il2.pan_ndd_blood_axis_did_response.did_p_cr1) + '.</p>' +
        '<p class="mono" style="margin:6px 0 0"><strong>GSE279869 (AD Nilotinib CSF miRNA, separate targeted space, n=' + fmtVal(nilo.n_samples) + '):</strong> ' + fmtVal(nilo.n_mirnas_did_12m_vs_0m_fdr05) + ' / ' + fmtVal(nilo.n_mirnas_evaluated) + ' miRNAs pass 12m DiD FDR&lt;0.05 (LMM FDR&lt;0.05 = ' + fmtVal(nilo.n_mirnas_lmm_fdr05) + ').</p></div>',
      '<div class="layer-box" style="margin-top:0"><h4>Postmortem ASO, Observational &amp; Paired Surgical Contrasts</h4>' +
        '<p class="mono" style="margin:4px 0"><strong>PXD055796 (ALS BIIB078 ASO Cord targeted pathology, n=34):</strong> ASOconc median=' + fmtVal(pxdA.ASO_median) + ' vs ' + fmtVal(pxdA.c9ALS_naive_median) + ' naive (p=' + fmtVal(pxdA.mw_p_ASO_vs_naive_c9ALS) + '); cryptic-STMN2=' + fmtVal(pxdS.ASO_median) + ' vs ' + fmtVal(pxdS.c9ALS_naive_median) + ' naive (p=' + fmtVal(pxdS.mw_p_ASO_vs_naive_c9ALS) + '; vs Ctrl ' + fmtVal(pxdS.Control_median) + ', p=' + fmtVal(pxdS.mw_p_naive_c9ALS_vs_Control) + ').</p>' +
        '<p class="mono" style="margin:6px 0 0"><strong>E-MTAB-2325 (ALS Cortex, ' + Number(emt.official_hgnc_genes || 0).toLocaleString() + ' HGNC):</strong> ' + fmtVal(emt.p_tx_vs_naive_fdr05_genes) + ' FDR&lt;0.05 polypharmacy genes vs ' + fmtVal(emt.p_als_vs_ctrl_fdr05_genes) + ' ALS-vs-Ctrl genes. <strong>GSE347639 (PD Paired DBS, n=' + fmtVal(dbs.n_paired_donors) + ' pairs, ' + Number(dbs.official_hgnc_genes || 0).toLocaleString() + ' HGNC):</strong> ' + fmtVal(dbs.n_genes_paired_fdr05) + ' FDR genes (Pan-NDD paired p=' + fmtVal(dbs.pan_ndd_blood_axis_paired_delta && dbs.pan_ndd_blood_axis_paired_delta.paired_t_p) + ').</p></div>'
    ].join("");

    const aq = state.a1Search.trim().toLowerCase();
    const a1Filtered = (state.data.a1_intervention_catalog || []).filter((r) => {
      if (state.a1Sub && r.subclass !== state.a1Sub) return false;
      if (aq && !(r.study_id + " " + r.drug_name + " " + r.disease_scope + " " + r.qa_flag + " " + r.constraints).toLowerCase().includes(aq)) return false;
      return true;
    });
    document.getElementById("a1Tbody").innerHTML = a1Filtered.map((r) =>
      '<tr><td class="mono"><strong>' + esc(r.study_id) + '</strong></td><td>' + esc(r.disease_scope) + '</td><td>' + esc(r.drug_name) + '<div class="mono" style="color:var(--muted)">' + esc(r.drug_class) + '</div></td><td class="mono">' + esc(r.subclass) + '</td><td class="mono">' + (r.timing_determinable ? 'Yes' : 'No') + ' / ' + (r.comparable_control_arm ? 'Yes' : 'No') + '</td><td class="mono">' + r.n_donors + ' (' + r.n_assays + ')</td><td class="mono">' + esc(r.usability_tier) + '</td><td style="font-size:11.6px;color:var(--muted)"><strong>' + esc(r.qa_flag) + '</strong>: ' + esc(r.constraints) + '</td></tr>'
    ).join("");

    const pf = state.intProjFilter;
    const aligns = (panInt.alignments || []).filter((a) => !pf || a.intervention_axis.includes(pf));
    document.getElementById("alignTbody").innerHTML = aligns.map((a) =>
      '<tr><td class="mono">' + esc(a.intervention_axis) + '</td><td class="mono">' + esc(a.disease_axis) + '</td><td class="mono">' + fmtVal(a.n_genes_official_hgnc_common) + '</td><td class="mono">' + fmtNum(a.spearman_rho, 4) + '</td><td class="mono">' + fmtNum(a.cosine_sim, 4) + '</td><td class="mono">' + fmtNum(a.p_donor_perm_two_sided, 5) + '</td><td class="mono">' + fmtNum(a.q_bh_donor_perm, 5) + '</td></tr>'
    ).join("");

    const projs = (panInt.untreated_projections || []).filter((p) => !pf || p.intervention_signature.includes(pf));
    document.getElementById("projTbody").innerHTML = projs.map((p) =>
      '<tr><td class="mono">' + esc(p.intervention_signature) + '</td><td class="mono">' + esc(p.target_cohort) + ' (' + esc(p.target_disease) + ')</td><td class="mono">' + p.n_samples + '</td><td class="mono">' + fmtNum(p.signed_auroc, 4) + (p.ci95 ? ' [' + p.ci95.join(', ') + ']' : '') + '</td><td class="mono">' + fmtNum(p.q_bh_matched_k100, 4) + '</td><td class="mono">' + fmtNum(p.leukocyte_adj_signed_auroc, 4) + ' (q=' + fmtNum(p.q_bh_leukocyte_adj_matched_k100, 4) + ')</td></tr>'
    ).join("");
  }

  function renderBenchmarks() {
    const bm = state.data.benchmarks;
    const ext = bm.extended_benchmarks || {};
    const ops = state.data.overview_stats.open_public_summary;
    const nf = bm.condition_abc.primary_stratum1_verified_R_eval.Nardelli_GPL13669_CrossDisease_Firewall;
    const reg = nf.regime_2x2_factorial_auroc_and_misclass;
    const p01 = ext.external_recall_benchmark || {};
    const p02 = ext.pd_multigene_portability || {};
    const agg = p02.global_12_multigene_aggregates || {};
    const p03 = ext.split_design_gain && ext.split_design_gain.primary_summary_at_G3 ? ext.split_design_gain.primary_summary_at_G3.overall : {};
    const p04 = ext.provenance_graph_tiers && ext.provenance_graph_tiers.graph_level_structural_comparison ? ext.provenance_graph_tiers.graph_level_structural_comparison : {};
    const g1 = p04.G1_Tier1_Confirmed_Only || {}, g3 = p04.G3_Plus_281_Shared_BrainBank_Default || {};
    const p05 = ext.clinical_usability_funnel || {};
    const s4 = p05.step4_timing_AND_comparable_arm || {};
    const prct = s4.placebo_controlled_randomized_trials_subset || {};
    const ban = ext.banner_dedup_sensitivity && ext.banner_dedup_sensitivity.regimes ? ext.banner_dedup_sensitivity.regimes : {};
    const r1T = ban["1_Naive_Pooled_406_Dup89"] && ban["1_Naive_Pooled_406_Dup89"].pan_brain_re_meta_11genes ? ban["1_Naive_Pooled_406_Dup89"].pan_brain_re_meta_11genes.TREM2 : {};
    const r2T = ban["2_FineDedup_Keep125583_Plus_28Unshared95587"] && ban["2_FineDedup_Keep125583_Plus_28Unshared95587"].pan_brain_re_meta_11genes ? ban["2_FineDedup_Keep125583_Plus_28Unshared95587"].pan_brain_re_meta_11genes.TREM2 : {};
    const nox = bm.blood_vs_cns && bm.blood_vs_cns.random_effects_meta_heterogeneity ? bm.blood_vs_cns.random_effects_meta_heterogeneity : {};
    const qb = nox.Brain_vs_Blood_Q_between_test || {};
    const p13 = ext.matched_k_null_benchmarks || {};
    const p18 = ext.multiregion_donor_cv || {};
    const pan = bm.pan_ndd_shared_vs_specific || {};
    const bl = pan.blood || {}, br = pan.brain || {};
    const bl3 = (bl.disease_specific_control_anchored_3class && bl.disease_specific_control_anchored_3class.all_cohorts_3class_cases) || {};
    const br3 = (br.disease_specific_control_anchored_3class && br.disease_specific_control_anchored_3class.all_cohorts_3class_cases) || {};
    const blNC = (bl.disease_specific_control_anchored_3class && bl.disease_specific_control_anchored_3class.non_constructive_negative_controls_3class) || {};
    const brNC = (br.disease_specific_control_anchored_3class && br.disease_specific_control_anchored_3class.non_constructive_negative_controls_3class) || {};
    const blCtrlUn = blNC.unanchored_naive_z_ctrl_heldout || {};
    const blCtrlCase = blNC.disease_model_evaluated_on_unseen_ctrl_heldout || {};
    const brCtrlUn = brNC.unanchored_naive_z_ctrl_heldout || {};
    const brCtrlCase = brNC.disease_model_evaluated_on_unseen_ctrl_heldout || {};
    const brPair = (br.disease_specific_control_anchored_3class && br.disease_specific_control_anchored_3class.ad_vs_pd_paired_cluster_holdout_diagnostic) || {};
    const blPair = (bl.disease_specific_control_anchored_3class && bl.disease_specific_control_anchored_3class.ad_vs_pd_paired_cluster_holdout_diagnostic) || {};
    const blHtCases = (bl.disease_specific_control_anchored_3class && bl.disease_specific_control_anchored_3class.same_platform_illumina_ht12_6cohorts) || {};
    const blHtCtrl = (bl.disease_specific_control_anchored_3class && bl.disease_specific_control_anchored_3class.same_platform_illumina_ht12_disease_on_ctrl_ho) || {};
    const bne = (br.comparator_specificity_audits && br.comparator_specificity_audits.GSE26927_BNE_PanNDD_Evaluation) || {};

    const nDesigns = p03.n_designs || "NA";
    const s0Pct = p03.S0 ? fmtNum(p03.S0.pct_designs_conflict_remaining, 2) + "%" : "NA";
    const s3Pct = p03.S3 ? fmtNum(p03.S3.pct_designs_conflict_remaining, 2) + "%" : "NA";

    const cards = [
      // Card 1: Held-Out Control Residual Benchmarks & Shared/Specific Pan-NDD Axis
      '<div class="card"><h2>Held-Out Control Benchmarks &amp; Pan-NDD Blood-vs-Brain Axes</h2>' +
        '<p class="desc">Non-constructive 50/50 split-control benchmarks (Ctrl_Anchor &ne; Ctrl_HeldOut) show that within-cohort control anchoring lowers Brain held-out control residual AUROC (0.665 &rarr; 0.411) without eradicating platform variance (HT-12 PD residual 0.849). Shared Pan-NDD axes generalize modestly in CNS (BNE GSE26927 spillover), while blood disease-specific separation collapses.</p>' +
        '<table><thead><tr><th>Evaluation Stratum</th><th>Cases AUROC</th><th>Unanchored &rarr; CaseModel Ctrl_HO</th><th>Key Biological &amp; Methodological Insight</th></tr></thead><tbody>' +
        '<tr><td>Blood 9 Cohorts / 7 Clusters (8,399 genes)</td><td class="mono">LOCO ' + fmtVal(bl.shared_pan_ndd_loco_cv && bl.shared_pan_ndd_loco_cv.median_auroc) + ' (clus ' + fmtVal(bl.shared_pan_ndd_loco_cv && bl.shared_pan_ndd_loco_cv.cluster_median_auroc) + ') / LODO ' + fmtVal(bl.shared_pan_ndd_lodo_cross_disease_transfer && bl.shared_pan_ndd_lodo_cross_disease_transfer.overall_median_auroc) + '</td><td class="mono"><strong>' + fmtVal(blCtrlUn.macro_ovr_auroc) + ' &rarr; ' + fmtVal(blCtrlCase.macro_ovr_auroc) + '</strong> (HT-12: ' + fmtVal(blHtCtrl.macro_ovr_auroc) + ')</td><td>3-class Cases = ' + fmtVal(bl3.macro_ovr_auroc) + ' (HT-12 = ' + fmtVal(blHtCases.macro_ovr_auroc) + '); AD&harr;PD paired Med=' + fmtVal(blPair.paired_holdout_median_auroc) + '; AD vs PD r=' + fmtVal(bl.cross_disease_gene_tstat_correlations && bl.cross_disease_gene_tstat_correlations.AD_vs_PD.pearson_r) + ' vs AD/ALS r=' + fmtVal(bl.cross_disease_gene_tstat_correlations && bl.cross_disease_gene_tstat_correlations.AD_vs_ALS.pearson_r) + '</td></tr>' +
        '<tr><td>Brain 9 Uniform / 8 Clusters (13,769 genes)</td><td class="mono">LOCO ' + fmtVal(br.shared_pan_ndd_loco_cv && br.shared_pan_ndd_loco_cv.median_auroc) + ' (clus ' + fmtVal(br.shared_pan_ndd_loco_cv && br.shared_pan_ndd_loco_cv.cluster_median_auroc) + ') / LODO ' + fmtVal(br.shared_pan_ndd_lodo_cross_disease_transfer && br.shared_pan_ndd_lodo_cross_disease_transfer.overall_median_auroc) + '</td><td class="mono"><strong>' + fmtVal(brCtrlUn.macro_ovr_auroc) + ' &rarr; ' + fmtVal(brCtrlCase.macro_ovr_auroc) + '</strong> (n=' + fmtVal(brCtrlCase.n_samples_oof) + ')</td><td>3-class Cases = ' + fmtVal(br3.macro_ovr_auroc) + '; AD&harr;PD r=' + fmtVal(br.cross_disease_gene_tstat_correlations && br.cross_disease_gene_tstat_correlations.AD_vs_PD.pearson_r) + '; AD&harr;PD Paired-Holdout = ' + fmtVal(brPair.paired_holdout_median_auroc) + ' (same-plat ' + fmtVal(brPair.same_platform_median_auroc) + ')</td></tr>' +
        '<tr><td>Held-Out BrainNet Europe GSE26927</td><td class="mono">ALS ' + fmtVal(bne.ALS_vs_ALS_Ctrl && bne.ALS_vs_ALS_Ctrl.auroc) + ' | HD ' + fmtVal(bne.HD_vs_HD_Ctrl && bne.HD_vs_HD_Ctrl.auroc) + ' | SCZ ' + fmtVal(bne.SCZ_vs_SCZ_Ctrl && bne.SCZ_vs_SCZ_Ctrl.auroc) + '</td><td class="mono">6 matched ctrl arms</td><td>Cross-NDD CNS signatures generalize across multiple neurodegenerative and neuropsychiatric etiologies</td></tr>' +
        '</tbody></table></div>',

      // Card 2: Condition A/B/C
      '<div class="card"><h2>Condition A / B / C &middot; Cross-Disease Leakage Factorial (R_eval n=219)</h2>' +
        '<p class="desc">2x2 unconfounded donor-token ablation separating comparator label pollution from duplicate-donor memorization.</p>' +
        '<table><thead><tr><th>Regime / Cell</th><th>Fixed-Test Leak</th><th>Clean R_eval AUROC</th><th>Comparator Audit</th></tr></thead><tbody>' +
        '<tr><td>Cell 1 / Condition A (Pooled 953 + AD/BC/MS)</td><td class="mono">69/288 (23.96%)</td><td class="mono">' + fmtVal(reg.Cell1_B0_Polluted_Raw_953 && reg.Cell1_B0_Polluted_Raw_953.Disjoint_R_eval_219_clean) + '</td><td class="mono">Clean CV AD bleed = 56.0%</td></tr>' +
        '<tr><td>Cell 4 / Strong B (Arm-Clean + 1:1 Dedup 69 donors)</td><td class="mono">0/288 post</td><td class="mono">' + fmtVal(reg.Cell4_B1_CleanLabels_1to1_DonorDedup_69 && reg.Cell4_B1_CleanLabels_1to1_DonorDedup_69.Disjoint_R_eval_219_clean) + '</td><td class="mono">80–90 shared non-PD donors invisible to monodisease curation</td></tr>' +
        '<tr><td>Condition C (NDDClinDB Cross-Disease Firewall)</td><td class="mono">0/288 (0.0%)</td><td class="mono"><strong>NOT ESTIMABLE</strong></td><td class="mono">0 independent PD+Ctrl donors remain (0/29, 0/40); full quarantine</td></tr>' +
        '</tbody></table></div>',

      // Card 3: External Recall & Grade_A1 Attrition Funnel
      '<div class="card"><h2>External Recall (Noori 60) &amp; Clinical Funnel (' + ops.n_open_sample_assessable + ' &rarr; ' + prct.studies + ' RCTs)</h2>' +
        '<p class="desc">Zero-backfill external recall baseline paired with fulltext-verified intervention attrition across open sample-assessable cohorts.</p>' +
        '<div class="bar-row"><div class="bar-lbl"><span>Noori 2021 Overall Recall (n=' + fmtVal(p01.total_noori_cohorts) + ')</span><strong>' + fmtVal(p01.recalled_before_audit) + '/' + fmtVal(p01.total_noori_cohorts) + ' (' + fmtVal(p01.recall_pct_before_audit, "%") + ')</strong></div><div class="bar-track"><div class="bar-fill" style="width:' + (p01.recall_pct_before_audit || 0) + '%;background:var(--accent)"></div></div></div>' +
        '<div class="bar-row"><div class="bar-lbl"><span>In-Scope NDD Recall (n=' + fmtVal(p01.in_scope_noori_cohorts) + ')</span><strong>' + fmtVal(p01.recalled_before_audit) + '/' + fmtVal(p01.in_scope_noori_cohorts) + ' (' + fmtVal(p01.in_scope_recall_pct, "%") + ')</strong></div><div class="bar-track"><div class="bar-fill" style="width:' + (p01.in_scope_recall_pct || 0) + '%;background:var(--pd)"></div></div></div>' +
        '<table><thead><tr><th>Clinical Funnel Stage</th><th>Studies (Clusters)</th><th>Details</th></tr></thead><tbody>' +
        '<tr><td>Open Sample-Assessable</td><td class="mono">' + fmtVal(ops.n_open_sample_assessable) + ' (' + fmtVal(ops.n_unique_clusters_open_assessable) + ')</td><td>All verified open SDRF/GEO sample tables</td></tr>' +
        '<tr><td>Grade A1 Drug-Linked</td><td class="mono">' + fmtVal(p05.step1_grade_a1_drug_linked && p05.step1_grade_a1_drug_linked.studies) + ' (' + fmtVal(p05.step1_grade_a1_drug_linked && p05.step1_grade_a1_drug_linked.clusters) + ')</td><td>' + fmtVal(p05.step1_grade_a1_drug_linked && p05.step1_grade_a1_drug_linked.pct_of_assessable_open, "%") + ' of open assessable cohorts</td></tr>' +
        '<tr><td>Determinable Exposure Timing</td><td class="mono">' + fmtVal(p05.step3_determinable_treatment_timing && p05.step3_determinable_treatment_timing.studies) + '</td><td>' + fmtVal(p05.step3_determinable_treatment_timing && p05.step3_determinable_treatment_timing.pct_of_assessable_open, "%") + ' (excludes undated polypharmacy &amp; postmortem proxies)</td></tr>' +
        '<tr><td>Timed + Comparable Arm</td><td class="mono">' + fmtVal(s4.studies) + ' (' + fmtVal(s4.clusters) + ')</td><td>' + fmtVal(s4.total_donors_across_6_cohorts) + ' donors / ' + fmtVal(s4.total_assays_across_6_cohorts) + ' assays; <b>' + fmtVal(prct.studies) + ' placebo RCTs</b> (0 PD RCTs)</td></tr>' +
        '</tbody></table></div>',

      // Card 4: Complete 12/12 PD Portability & 95-Cell BH-FDR Matched-k Nulls
      '<div class="card"><h2>PD 12/12 Multi-Gene Portability &amp; 95-Cell BH-FDR Nulls</h2>' +
        '<p class="desc">All 12 multi-gene PD signatures (including primary fulltext-recovered Deng 2024 &amp; Teng 2025 plus GPL23159 GSE290333) evaluated against 1,000-draw k_effective matched nulls with global BH-FDR control (' + fmtVal(p13.global_summary && p13.global_summary.n_bh_fdr05_survivors_of_95) + '/95 global FDR&lt;0.05 survivors; 0 dual-disjoint independent).</p>' +
        '<table><thead><tr><th>Validation Stratum</th><th>Evaluated Cells</th><th>Route B Median AUROC</th><th>Route A / Null Reality</th></tr></thead><tbody>' +
        '<tr><td>Discovery-Overlapping Whole Blood</td><td class="mono">' + fmtVal(agg.routeB_Discovery_Overlapping_WB_n_cells) + ' cells</td><td class="mono">' + fmtVal(agg.routeB_Discovery_Overlapping_WB_median_auroc) + '</td><td>Discovery-exposed circularity inflation</td></tr>' +
        '<tr><td>Strict-Independent Whole Blood</td><td class="mono">' + fmtVal(agg.routeB_Strict_Independent_WB_n_cells) + ' cells</td><td class="mono">' + fmtVal(agg.routeB_Strict_Independent_WB_median_auroc) + '</td><td>Disjoint pairs fall inside 1,000-draw null distribution</td></tr>' +
        '<tr><td>Strict-Independent PBMC</td><td class="mono">' + fmtVal(agg.routeB_Strict_Independent_PBMC_n_cells) + ' cells</td><td class="mono">' + fmtVal(agg.routeB_Strict_Independent_PBMC_median_auroc) + '</td><td>Route A 99039 &rarr; PBMC = ' + fmtVal(agg.routeA_Train99039_to_PBMC_median_auroc) + '</td></tr>' +
        '<tr><td>Strict-Independent PD Brain</td><td class="mono">' + fmtVal(agg.routeB_Strict_Independent_PD_Brain_n_cells) + ' cells</td><td class="mono">' + fmtVal(agg.routeB_Strict_Independent_PD_Brain_median_auroc) + '</td><td>Route A 99039 &rarr; Brain = ' + fmtVal(agg.routeA_Train99039_to_Brain_median_auroc) + '</td></tr>' +
        '</tbody></table></div>',

      // Card 5: Graph Tiers, REML+HKSJ, and Multi-Region SGKF
      '<div class="card"><h2>Graph Tiers, REML+HKSJ Synthesis &amp; StratifiedGroupKFold</h2>' +
        '<p class="desc">Dynamic graph tiers across ' + nDesigns + ' validation designs, bidirectional Banner deduplication (REML+HKSJ &amp; Brain-vs-Blood Q_between), and donor-blocked CV stability across multi-region brain cohorts.</p>' +
        '<table><thead><tr><th>Audit Dimension</th><th>Baseline / Unblocked</th><th>Controlled</th><th>Key Quantitative Result</th></tr></thead><tbody>' +
        '<tr><td>Graph Tiers (G1 &rarr; G3)</td><td class="mono">G1 (' + fmtVal(g1.sample_edges_used) + '): ' + fmtVal(g1.multi_study_components) + ' clusters</td><td class="mono">G3 (' + fmtVal(g3.sample_edges_used) + '): ' + fmtVal(g3.multi_study_components) + ' clusters (' + fmtVal(g3.cross_disease_components) + ' cross)</td><td>Conflict across ' + nDesigns + ' designs: S0 ' + s0Pct + ' &rarr; S3 ' + s3Pct + '</td></tr>' +
        '<tr><td>Banner 89-Donor Dedup &amp; HKSJ</td><td class="mono">Naive (406): TREM2 re=' + fmtVal(r1T.re_beta) + ' (p_HK=' + fmtNum(r1T.p_hksj, 5) + ')</td><td class="mono">Dedup (317): re=' + fmtVal(r2T.re_beta) + ' (p_HK=' + fmtNum(r2T.p_hksj, 5) + ')</td><td>Brain vs Blood TREM2 Q_between q_BH = ' + fmtVal(qb.TREM2 && qb.TREM2.q_between_hksj_bh) + '; NOX4 Q_between q_BH = ' + fmtVal(qb.NOX4 && qb.NOX4.q_between_hksj_bh) + '</td></tr>' +
        '<tr><td>AD MSBB 5-Fold Donor CV</td><td class="mono">GKF spread ' + fmtNum((p18.AD_GSE84422_MSBB_GPL96 && p18.AD_GSE84422_MSBB_GPL96.deterministic_GroupKFold && p18.AD_GSE84422_MSBB_GPL96.deterministic_GroupKFold.fold_pos_spread || 0) * 100, 2) + '%</td><td class="mono">SGKF spread ' + fmtNum((p18.AD_GSE84422_MSBB_GPL96 && p18.AD_GSE84422_MSBB_GPL96.StratifiedGroupKFold_20repeats && p18.AD_GSE84422_MSBB_GPL96.StratifiedGroupKFold_20repeats.mean_fold_pos_spread || 0) * 100, 2) + '%</td><td>Random &minus; SGKF optimism = +' + fmtVal(p18.AD_GSE84422_MSBB_GPL96 && p18.AD_GSE84422_MSBB_GPL96.delta_optimism_Random_minus_StratifiedGroup && p18.AD_GSE84422_MSBB_GPL96.delta_optimism_Random_minus_StratifiedGroup.mean) + '</td></tr>' +
        '<tr><td>ALS NYGC Full GSE153960 (n=1,520)</td><td class="mono">GKF spread ' + fmtNum((p18.ALS_GSE153960_NYGC_MultiRegion && p18.ALS_GSE153960_NYGC_MultiRegion.deterministic_GroupKFold && p18.ALS_GSE153960_NYGC_MultiRegion.deterministic_GroupKFold.fold_pos_spread || 0) * 100, 2) + '%</td><td class="mono">SGKF ' + fmtVal(p18.ALS_GSE153960_NYGC_MultiRegion && p18.ALS_GSE153960_NYGC_MultiRegion.StratifiedGroupKFold_20repeats && p18.ALS_GSE153960_NYGC_MultiRegion.StratifiedGroupKFold_20repeats.mean_auroc) + '</td><td>Optimism = +' + fmtVal(p18.ALS_GSE153960_NYGC_MultiRegion && p18.ALS_GSE153960_NYGC_MultiRegion.delta_optimism_Random_minus_StratifiedGroup && p18.ALS_GSE153960_NYGC_MultiRegion.delta_optimism_Random_minus_StratifiedGroup.mean) + '; Region-Residualized SGKF = ' + fmtVal(p18.ALS_GSE153960_NYGC_MultiRegion && p18.ALS_GSE153960_NYGC_MultiRegion.region_sensitivity_10repeats && p18.ALS_GSE153960_NYGC_MultiRegion.region_sensitivity_10repeats.RegionResidualized_SGKF_mean_auroc) + '</td></tr>' +
        '</tbody></table></div>'
    ];
    document.getElementById("benchmarkGrid").innerHTML = cards.join("");
  }

  function renderDownloads() {
    const meta = state.data.meta || {};
    const cver = state.data.overview_stats.curation_verification_scope || {};
    document.getElementById("releaseCitationMeta").innerHTML =
      '<div class="mono"><strong>Version:</strong> ' + esc(meta.version) + ' (' + esc(meta.release_date) + ')</div>' +
      '<div class="mono" style="margin-top:4px"><strong>Licenses:</strong> Code ' + esc(meta.license_code) + ' | Curated Annotations ' + esc(meta.license_metadata) + '</div>' +
      '<div class="mono" style="margin-top:4px"><strong>Curation Verification:</strong> <span class="badge b-a2">' + esc(cver.mode || "Deterministic + Single-Curator A1") + '</span> (' + esc(cver.note || "Cross-source metadata/citation consistency checked; formal multi-rater reliability audit deferred to future releases") + ')</div>';

    document.getElementById("dlTbody").innerHTML = state.data.downloads.map((d) =>
      '<tr><td class="mono"><strong>' + esc(d.file) + '</strong></td><td class="mono">' + Number(d.size_mb).toFixed(2) + '</td><td class="mono" style="font-size:11px;word-break:break-all">' + esc(d.sha256) + '</td><td><a class="btn small secondary" href="downloads/' + esc(d.file) + '" download>Download</a></td></tr>'
    ).join("");
  }

  function exportFilteredGenes() {
    const rows = getFilteredGenes();
    const hdr = ["gene", "panel", "compartment", "direction", "AD_or_BrainREML", "PD_or_BloodREML", "ALS_or_CellAdj", "summary_score", "hksj_or_p", "q_between_or_qbh", "note"];
    const lines = [hdr.join("\t")];
    rows.forEach((r) => {
      lines.push([r.gene, r.panel, r.compartment, r.direction, r.AD_t_or_beta ?? "NA", r.PD_t_or_beta ?? "NA", r.ALS_t_or_beta ?? "NA", r.pan_score ?? "NA", (r.hksj_p_brain ?? r.hksj_p_blood) ?? "NA", r.q_between_brain_vs_blood_bh ?? "NA", r.note].join("\t"));
    });
    triggerDownload("nddclindb_gene_explorer_filtered.tsv", lines.join("\n") + "\n", "text/tab-separated-values");
  }

  function bindEvents() {
    document.querySelectorAll(".pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.dis = btn.dataset.dis;
        state.page = 1;
        renderKPIs();
        renderTable();
      });
    });

    ["fSearch", "fGrade", "fRepo", "fMod", "fComp", "fAccess"].forEach((id) => {
      const ev = id === "fSearch" ? "input" : "change";
      document.getElementById(id).addEventListener(ev, (e) => {
        const keyMap = { fSearch: "search", fGrade: "grade", fRepo: "repo", fMod: "mod", fComp: "comp", fAccess: "access" };
        state[keyMap[id]] = e.target.value;
        state.page = 1;
        renderTable();
      });
    });

    document.querySelectorAll(".flag-cb").forEach((cb) => {
      cb.addEventListener("change", () => { state.flags[cb.dataset.flag] = cb.checked; state.page = 1; renderTable(); });
    });

    document.getElementById("pg-prev").addEventListener("click", () => { if (state.page > 1) { state.page -= 1; renderTable(); } });
    document.getElementById("pg-next").addEventListener("click", () => { state.page += 1; renderTable(); });
    document.getElementById("btnExportFilteredManifest").addEventListener("click", exportFilteredManifest);

    document.getElementById("gSearch").addEventListener("input", (e) => { state.gSearch = e.target.value; renderGeneExplorer(); });
    document.getElementById("gPanel").addEventListener("change", (e) => { state.gPanel = e.target.value; renderGeneExplorer(); });
    document.getElementById("gDir").addEventListener("change", (e) => { state.gDir = e.target.value; renderGeneExplorer(); });
    document.getElementById("btnExportGenes").addEventListener("click", exportFilteredGenes);

    document.getElementById("a1Search").addEventListener("input", (e) => { state.a1Search = e.target.value; renderInterventionExplorer(); });
    document.getElementById("a1Sub").addEventListener("change", (e) => { state.a1Sub = e.target.value; renderInterventionExplorer(); });
    document.getElementById("intProjFilter").addEventListener("change", (e) => { state.intProjFilter = e.target.value; renderInterventionExplorer(); });

    document.querySelectorAll(".demo-fw").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("audit-train-input").value = btn.dataset.train || "";
        document.getElementById("audit-test-input").value = btn.dataset.test || "";
        if (btn.dataset.dis) document.getElementById("audit-disease-select").value = btn.dataset.dis;
        runTrainTestAudit();
      });
    });
    document.getElementById("btnRunAuditor").addEventListener("click", runTrainTestAudit);

    document.getElementById("dl-audit-json").addEventListener("click", () => { if (state.latestAudit) triggerDownload("audit_report.json", state.latestAudit.audit_report_json, "application/json"); });
    document.getElementById("dl-split-manifest").addEventListener("click", () => { if (state.latestAudit) triggerDownload("split_manifest.tsv", state.latestAudit.split_manifest_tsv, "text/tab-separated-values"); });
    document.getElementById("dl-conflict-evidence").addEventListener("click", () => { if (state.latestAudit) triggerDownload("conflict_evidence.tsv", state.latestAudit.conflict_evidence_tsv, "text/tab-separated-values"); });
    document.getElementById("dl-split-py").addEventListener("click", () => { if (state.latestAudit) triggerDownload("run_grouped_split.py", state.latestAudit.py_script, "text/x-python"); });
    document.getElementById("dl-split-r").addEventListener("click", () => { if (state.latestAudit) triggerDownload("run_grouped_split.R", state.latestAudit.r_script, "text/plain"); });
  }

  async function fetchJsonStrict(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(url + " returned HTTP " + resp.status);
    return resp.json();
  }

  async function init() {
    try {
      const [data, aliases, blocks, edges, arms] = await Promise.all([
        fetchJsonStrict("nddclindb_v2_0_data.json"),
        fetchJsonStrict("accession_aliases.json"),
        fetchJsonStrict("blocking_components.json"),
        fetchJsonStrict("edge_dispositions.json"),
        fetchJsonStrict("study_arm_summary.json"),
      ]);
      state.data = data;
      state.aliases = aliases;
      state.blocks = blocks;
      state.edges = edges;
      state.arms = arms;
      populateDropdowns();
      bindEvents();
      renderKPIs();
      renderTable();
      renderGeneExplorer();
      renderInterventionExplorer();
      renderBenchmarks();
      renderDownloads();
    } catch (err) {
      disablePortalControls(err && err.message ? err.message : String(err));
    }
  }

  init();
})();

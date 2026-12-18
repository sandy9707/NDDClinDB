# Static NDDClinDB Donor-Blocked Split Template (R / groupdata2)
# Requires R >= 4.2 with readr and groupdata2.
# Target disease: PD | Audit verdict: BLOCKED
library(readr)
library(groupdata2)

train_studies <- c("GSE29654", "GSE29676")
test_studies <- c("GSE62283")

manifest_path <- if (file.exists('downloads/modeling_blocking_manifest.tsv')) {
  'downloads/modeling_blocking_manifest.tsv'
} else if (file.exists('modeling_blocking_manifest.tsv')) {
  'modeling_blocking_manifest.tsv'
} else {
  'split_manifest.tsv'
}
df <- read_tsv(manifest_path, show_col_types = FALSE)
id_col <- if ('study_id' %in% names(df)) 'study_id' else 'canonical_study_id'
df_sub <- df[df[[id_col]] %in% c(train_studies, test_studies), , drop = FALSE]
if ('entity_level' %in% names(df_sub) && sum(df_sub$entity_level == 'Sample', na.rm = TRUE) >= 10L) {
  df_sub <- df_sub[df_sub$entity_level == 'Sample', , drop = FALSE]
}
grp_col <- if ('recommended_group_id' %in% names(df_sub)) 'recommended_group_id' else 'recommended_cluster'
df_sub <- df_sub[!is.na(df_sub[[grp_col]]) & nzchar(as.character(df_sub[[grp_col]])), , drop = FALSE]
df_sub$donor_block_id <- as.factor(df_sub[[grp_col]])
n_groups <- length(unique(df_sub$donor_block_id))
if (n_groups < 2L) {
  cat(sprintf('NDDClinDB R split check: %d blocking cluster (<2); keep cohorts together in a single holdout partition.\n', n_groups))
} else {
  k_folds <- min(5L, n_groups)
  if ('diagnosis' %in% names(df_sub)) {
    folded <- fold(df_sub, k = k_folds, cat_col = 'diagnosis', id_col = 'donor_block_id')
    print(table(folded$.folds, folded$diagnosis))
  } else {
    folded <- fold(df_sub, k = k_folds, id_col = 'donor_block_id')
    print(table(folded$.folds))
  }
  stopifnot(length(unique(folded$.folds)) >= 2L)
  fold_groups <- split(as.character(folded$donor_block_id), folded$.folds)
  for (i in seq_along(fold_groups)) {
    for (j in seq_along(fold_groups)) {
      if (i < j && length(intersect(fold_groups[[i]], fold_groups[[j]])) > 0L) {
        stop('Group leakage detected across blocked folds!')
      }
    }
  }
  cat(sprintf('NDDClinDB R groupdata2 split check OK | k_folds=%d | groups=%d | rows=%d | zero group leakage verified\n', k_folds, n_groups, nrow(folded)))
}

`golden-user` and `kb` (link-metadata part): blocked until the original 101-item November 30 priced BOQ workbook is restored locally. Set `USER_BOQ` to that exact workbook; do not commit it or substitute an export.

Without the workbook (and `USER_BOQ` unset) both gates report an explicit `SKIP` (exit 77, counted separately by `gates.sh` as `skipped=`, never as PASS); the `kb` audit part still runs. Setting `USER_BOQ` to a missing path still fails, so an intended run cannot silently skip.
